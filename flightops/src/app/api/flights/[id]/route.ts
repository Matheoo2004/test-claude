import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser } from '@/lib/auth';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const id = parseInt(params.id);
  const flight = await prisma.flight.findUnique({
    where: { id },
    include: {
      route: true,
      aircraft: true,
      bookings: { orderBy: [{ class: 'asc' }, { seatNumber: 'asc' }] },
    },
  });

  if (!flight) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const activeBookings = flight.bookings.filter((b) => b.status === 'CONFIRMED' || b.status === 'CHECKED_IN').length;
  const occupancyPct = flight.aircraft.totalSeats > 0 ? (activeBookings / flight.aircraft.totalSeats) * 100 : 0;

  return NextResponse.json({
    flight: {
      ...flight,
      bookedSeats: activeBookings,
      availableSeats: Math.max(0, flight.aircraft.totalSeats - activeBookings),
      occupancyPct,
    },
  });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!['ADMIN', 'AGENT'].includes(user.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const id = parseInt(params.id);
  const body = await req.json();

  const validStatuses = ['SCHEDULED', 'BOARDING', 'DEPARTED', 'LANDED', 'CANCELLED', 'DELAYED'];
  if (body.status && !validStatuses.includes(body.status)) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
  }

  const flight = await prisma.flight.update({
    where: { id },
    data: {
      ...(body.status ? { status: body.status } : {}),
      ...(body.gate ? { gate: body.gate } : {}),
      ...(body.terminal ? { terminal: body.terminal } : {}),
    },
    include: { route: true, aircraft: true },
  });

  return NextResponse.json({ flight });
}
