import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser } from '@/lib/auth';

export async function GET() {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const aircraft = await prisma.aircraft.findMany({
    include: {
      flights: {
        include: {
          route: true,
          bookings: { select: { status: true } },
        },
        orderBy: { departureTime: 'asc' },
      },
    },
  });

  const result = aircraft.map((ac) => {
    const activeFlights = ac.flights.filter((f) => ['SCHEDULED', 'BOARDING', 'DELAYED'].includes(f.status));
    let totalSeats = 0;
    let totalBooked = 0;
    for (const f of ac.flights) {
      const active = f.bookings.filter((b) => b.status === 'CONFIRMED' || b.status === 'CHECKED_IN').length;
      totalSeats += ac.totalSeats;
      totalBooked += active;
    }
    const utilization = totalSeats > 0 ? Math.round((totalBooked / totalSeats) * 100) : 0;
    return {
      ...ac,
      flights: ac.flights.map((f) => ({
        ...f,
        bookings: undefined,
        bookedSeats: f.bookings.filter((b) => b.status === 'CONFIRMED' || b.status === 'CHECKED_IN').length,
      })),
      activeFlightsCount: activeFlights.length,
      totalFlightsCount: ac.flights.length,
      utilization,
    };
  });

  return NextResponse.json({ aircraft: result });
}
