import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const flightId = searchParams.get('flightId');
  if (!flightId) return NextResponse.json({ error: 'flightId required' }, { status: 400 });

  const bookings = await prisma.booking.findMany({
    where: { flightId: parseInt(flightId) },
    include: { flight: { include: { route: true } } },
    orderBy: [{ class: 'asc' }, { seatNumber: 'asc' }],
  });

  const headers = ['Booking Ref', 'Passenger Name', 'Seat', 'Class', 'Status', 'Checked In At'];
  const rows = bookings.map((b) => [
    b.bookingRef,
    b.passengerName,
    b.seatNumber,
    b.class,
    b.status,
    b.checkedInAt ? new Date(b.checkedInAt).toISOString() : '',
  ]);

  const csv = [headers, ...rows].map((row) => row.map((cell) => `"${cell}"`).join(',')).join('\n');

  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv',
      'Content-Disposition': `attachment; filename="flight-${flightId}-passengers.csv"`,
    },
  });
}
