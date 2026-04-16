import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const days = parseInt(searchParams.get('days') || '7');
  const dateFrom = searchParams.get('dateFrom');
  const dateTo = searchParams.get('dateTo');

  const endDate = dateTo ? new Date(dateTo) : new Date();
  endDate.setHours(23, 59, 59, 999);
  const startDate = dateFrom ? new Date(dateFrom) : new Date(endDate.getTime() - days * 24 * 60 * 60 * 1000);
  startDate.setHours(0, 0, 0, 0);

  // Daily occupancy trend
  const flights = await prisma.flight.findMany({
    where: { departureTime: { gte: startDate, lte: endDate } },
    include: {
      aircraft: true,
      route: true,
      bookings: { select: { status: true, createdAt: true } },
    },
    orderBy: { departureTime: 'asc' },
  });

  // Group by date
  const byDate = new Map<string, { totalSeats: number; bookedSeats: number; count: number }>();
  for (const f of flights) {
    const dateKey = f.departureTime.toISOString().split('T')[0];
    const active = f.bookings.filter((b) => b.status === 'CONFIRMED' || b.status === 'CHECKED_IN').length;
    const existing = byDate.get(dateKey) || { totalSeats: 0, bookedSeats: 0, count: 0 };
    byDate.set(dateKey, {
      totalSeats: existing.totalSeats + f.aircraft.totalSeats,
      bookedSeats: existing.bookedSeats + active,
      count: existing.count + 1,
    });
  }

  const dailyOccupancy = Array.from(byDate.entries()).map(([date, d]) => ({
    date,
    avgOccupancy: d.totalSeats > 0 ? Math.round((d.bookedSeats / d.totalSeats) * 100) : 0,
    totalFlights: d.count,
  }));

  // Occupancy by route
  const byRoute = new Map<string, { routeLabel: string; totalSeats: number; bookedSeats: number; count: number }>();
  for (const f of flights) {
    const key = `${f.route?.departureAirport}-${f.route?.arrivalAirport}`;
    if (!key) continue;
    const existing = byRoute.get(key) || { routeLabel: key, totalSeats: 0, bookedSeats: 0, count: 0 };
    const active = f.bookings.filter((b) => b.status === 'CONFIRMED' || b.status === 'CHECKED_IN').length;
    byRoute.set(key, {
      routeLabel: `${f.route?.departureAirport} → ${f.route?.arrivalAirport}`,
      totalSeats: existing.totalSeats + f.aircraft.totalSeats,
      bookedSeats: existing.bookedSeats + active,
      count: existing.count + 1,
    });
  }

  const routeOccupancy = Array.from(byRoute.entries())
    .map(([, d]) => ({
      route: d.routeLabel,
      occupancy: d.totalSeats > 0 ? Math.round((d.bookedSeats / d.totalSeats) * 100) : 0,
      flights: d.count,
    }))
    .sort((a, b) => b.occupancy - a.occupancy)
    .slice(0, 10);

  // Heatmap: day × hour
  const heatmap: Record<number, Record<number, { total: number; booked: number }>> = {};
  for (let d = 0; d < 7; d++) {
    heatmap[d] = {};
    for (let h = 0; h < 24; h++) heatmap[d][h] = { total: 0, booked: 0 };
  }
  for (const f of flights) {
    const dow = f.departureTime.getDay();
    const hour = f.departureTime.getHours();
    const active = f.bookings.filter((b) => b.status === 'CONFIRMED' || b.status === 'CHECKED_IN').length;
    heatmap[dow][hour].total += f.aircraft.totalSeats;
    heatmap[dow][hour].booked += active;
  }

  const heatmapData = Object.entries(heatmap).flatMap(([day, hours]) =>
    Object.entries(hours).map(([hour, d]) => ({
      day: parseInt(day),
      hour: parseInt(hour),
      occupancy: d.total > 0 ? Math.round((d.booked / d.total) * 100) : 0,
    }))
  );

  // Daily bookings volume
  const allBookings = flights.flatMap((f) => f.bookings.map((b) => b.createdAt));
  const bookingsByDate = new Map<string, number>();
  for (const ts of allBookings) {
    const key = ts.toISOString().split('T')[0];
    bookingsByDate.set(key, (bookingsByDate.get(key) || 0) + 1);
  }
  const dailyBookings = Array.from(bookingsByDate.entries())
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => a.date.localeCompare(b.date));

  // Top routes
  const topRoutes = routeOccupancy.slice(0, 5).map((r) => ({ ...r, label: r.route }));

  return NextResponse.json({ dailyOccupancy, routeOccupancy, heatmapData, dailyBookings, topRoutes });
}
