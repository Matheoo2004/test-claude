import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser } from '@/lib/auth';

export async function GET() {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const start = new Date(); start.setHours(0, 0, 0, 0);
  const end = new Date(); end.setHours(23, 59, 59, 999);

  const flights = await prisma.flight.findMany({
    where: { departureTime: { gte: start, lte: end } },
    include: {
      aircraft: true,
      bookings: { select: { status: true } },
    },
  });

  const totalFlightsToday = flights.length;
  let totalSeats = 0;
  let totalBooked = 0;
  let delayedOrCancelled = 0;

  for (const f of flights) {
    const active = f.bookings.filter((b) => b.status === 'CONFIRMED' || b.status === 'CHECKED_IN').length;
    totalSeats += f.aircraft.totalSeats;
    totalBooked += active;
    if (f.status === 'DELAYED' || f.status === 'CANCELLED') delayedOrCancelled++;
  }

  const avgOccupancyRate = totalSeats > 0 ? Math.round((totalBooked / totalSeats) * 100) : 0;
  const availableSeatsToday = Math.max(0, totalSeats - totalBooked);

  return NextResponse.json({ totalFlightsToday, avgOccupancyRate, availableSeatsToday, delayedOrCancelled });
}
