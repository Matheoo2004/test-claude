import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const dateFrom = searchParams.get('dateFrom');
  const dateTo = searchParams.get('dateTo');
  const status = searchParams.get('status');
  const routeId = searchParams.get('routeId');
  const aircraftId = searchParams.get('aircraftId');
  const today = searchParams.get('today');

  const where: Record<string, unknown> = {};

  if (today === 'true') {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const end = new Date(); end.setHours(23, 59, 59, 999);
    where.departureTime = { gte: start, lte: end };
  } else if (dateFrom || dateTo) {
    where.departureTime = {
      ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
      ...(dateTo ? { lte: new Date(dateTo) } : {}),
    };
  }

  if (status) where.status = status;
  if (routeId) where.routeId = parseInt(routeId);
  if (aircraftId) where.aircraftId = parseInt(aircraftId);

  const flights = await prisma.flight.findMany({
    where,
    include: {
      route: true,
      aircraft: true,
      bookings: { select: { status: true } },
    },
    orderBy: { departureTime: 'asc' },
  });

  const result = flights.map((f) => {
    const activeBookings = f.bookings.filter((b) => b.status === 'CONFIRMED' || b.status === 'CHECKED_IN').length;
    const occupancyPct = f.aircraft.totalSeats > 0 ? (activeBookings / f.aircraft.totalSeats) * 100 : 0;
    return {
      ...f,
      bookings: undefined,
      bookedSeats: activeBookings,
      availableSeats: Math.max(0, f.aircraft.totalSeats - activeBookings),
      occupancyPct,
    };
  });

  return NextResponse.json({ flights: result });
}

export async function POST(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!['ADMIN', 'AGENT'].includes(user.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const { flightNumber, routeId, aircraftId, departureTime, arrivalTime, status, gate, terminal } = body;

    if (!flightNumber || !routeId || !aircraftId || !departureTime || !arrivalTime) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const flight = await prisma.flight.create({
      data: {
        flightNumber,
        routeId: parseInt(routeId),
        aircraftId: parseInt(aircraftId),
        departureTime: new Date(departureTime),
        arrivalTime: new Date(arrivalTime),
        status: status || 'SCHEDULED',
        gate,
        terminal,
      },
      include: { route: true, aircraft: true },
    });

    return NextResponse.json({ flight }, { status: 201 });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Error';
    if (msg.includes('Unique constraint')) {
      return NextResponse.json({ error: 'Flight number already exists' }, { status: 409 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
