'use client';

import { useQuery } from '@tanstack/react-query';
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { KPISkeleton, Skeleton } from '@/components/ui/Skeleton';
import { formatPercent } from '@/lib/utils';
import type { Flight, KPIData, DailyOccupancy } from '@/types';

const STATUS_COLORS: Record<string, string> = {
  SCHEDULED: '#3b82f6',
  BOARDING: '#f59e0b',
  DEPARTED: '#8b5cf6',
  LANDED: '#22c55e',
  CANCELLED: '#ef4444',
  DELAYED: '#f97316',
};

export default function DashboardPage() {
  const { data: kpi, isLoading: kpiLoading } = useQuery<KPIData>({
    queryKey: ['kpi'],
    queryFn: () => fetch('/api/analytics/kpi').then((r) => r.json()),
    refetchInterval: 60_000,
  });

  const { data: flightsData, isLoading: flightsLoading } = useQuery<{ flights: Flight[] }>({
    queryKey: ['flights', 'today'],
    queryFn: () => fetch('/api/flights?today=true').then((r) => r.json()),
    refetchInterval: 60_000,
  });

  const { data: analyticsData, isLoading: analyticsLoading } = useQuery<{ dailyOccupancy: DailyOccupancy[] }>({
    queryKey: ['analytics', '7d'],
    queryFn: () => fetch('/api/analytics?days=7').then((r) => r.json()),
  });

  const flights = flightsData?.flights || [];

  // Pie chart data from status distribution
  const statusCounts: Record<string, number> = {};
  for (const f of flights) {
    statusCounts[f.status] = (statusCounts[f.status] || 0) + 1;
  }
  const pieData = Object.entries(statusCounts).map(([name, value]) => ({ name, value }));

  // Bar chart: occupancy per flight today
  const barData = flights.slice(0, 15).map((f) => ({
    name: f.flightNumber,
    occupancy: Math.round(f.occupancyPct || 0),
    route: `${f.route.departureAirport}→${f.route.arrivalAirport}`,
  }));

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Operations Dashboard</h1>
        <p className="text-gray-500 dark:text-gray-400 text-sm mt-0.5">FlightOps Airways — Real-time overview</p>
      </div>

      {/* KPI Cards */}
      {kpiLoading ? <KPISkeleton /> : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KPICard
            title="Flights Today"
            value={String(kpi?.totalFlightsToday ?? 0)}
            sub="scheduled departures"
            color="blue"
            icon={<PlaneIcon />}
          />
          <KPICard
            title="Avg Occupancy"
            value={formatPercent(kpi?.avgOccupancyRate ?? 0)}
            sub="across all today's flights"
            color={kpi && kpi.avgOccupancyRate >= 90 ? 'red' : 'green'}
            icon={<OccupancyIcon />}
          />
          <KPICard
            title="Available Seats"
            value={String(kpi?.availableSeatsToday ?? 0)}
            sub="seats open today"
            color="purple"
            icon={<SeatIcon />}
          />
          <KPICard
            title="Disruptions"
            value={String(kpi?.delayedOrCancelled ?? 0)}
            sub="delayed or cancelled"
            color={kpi && kpi.delayedOrCancelled > 0 ? 'amber' : 'green'}
            icon={<AlertIcon />}
          />
        </div>
      )}

      {/* Charts row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Occupancy bar chart */}
        <div className="lg:col-span-2 bg-white dark:bg-gray-900 rounded-xl p-5 border border-gray-200 dark:border-gray-800">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-4">Flight Occupancy Today</h2>
          {flightsLoading ? <Skeleton className="h-56" /> : barData.length === 0 ? (
            <p className="text-gray-500 text-sm text-center py-16">No flights today</p>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={barData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-gray-200 dark:stroke-gray-700" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => [`${v}%`, 'Occupancy']} labelFormatter={(l) => {
                  const flight = barData.find((b) => b.name === l);
                  return `${l} (${flight?.route || ''})`;
                }} />
                <Bar dataKey="occupancy" radius={[4, 4, 0, 0]}>
                  {barData.map((entry, i) => (
                    <Cell
                      key={i}
                      fill={entry.occupancy >= 98 ? '#ef4444' : entry.occupancy >= 85 ? '#f59e0b' : '#3b82f6'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Status pie chart */}
        <div className="bg-white dark:bg-gray-900 rounded-xl p-5 border border-gray-200 dark:border-gray-800">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-4">Status Distribution</h2>
          {flightsLoading ? <Skeleton className="h-56" /> : pieData.length === 0 ? (
            <p className="text-gray-500 text-sm text-center py-16">No data</p>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={160}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" outerRadius={70} dataKey="value" strokeWidth={2} stroke="#fff">
                    {pieData.map((entry, i) => (
                      <Cell key={i} fill={STATUS_COLORS[entry.name] || '#94a3b8'} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-1.5 mt-2">
                {pieData.map((entry) => (
                  <div key={entry.name} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ background: STATUS_COLORS[entry.name] }} />
                      <span className="text-gray-600 dark:text-gray-400">{entry.name}</span>
                    </div>
                    <span className="font-medium text-gray-900 dark:text-white">{entry.value}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Occupancy trend line chart */}
      <div className="bg-white dark:bg-gray-900 rounded-xl p-5 border border-gray-200 dark:border-gray-800">
        <h2 className="font-semibold text-gray-900 dark:text-white mb-4">7-Day Occupancy Trend</h2>
        {analyticsLoading ? <Skeleton className="h-56" /> : (
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={analyticsData?.dailyOccupancy || []} margin={{ top: 0, right: 20, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-gray-200 dark:stroke-gray-700" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(d) => new Date(d + 'T00:00:00').toLocaleDateString('en', { month: 'short', day: 'numeric' })} />
              <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v) => [`${v}%`, 'Avg Occupancy']} labelFormatter={(d) => new Date(d + 'T00:00:00').toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' })} />
              <Line type="monotone" dataKey="avgOccupancy" stroke="#3b82f6" strokeWidth={2} dot={{ fill: '#3b82f6', r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Today's flights table */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800">
        <div className="p-5 border-b border-gray-200 dark:border-gray-800">
          <h2 className="font-semibold text-gray-900 dark:text-white">Today's Flights</h2>
        </div>
        {flightsLoading ? (
          <div className="p-5"><Skeleton className="h-48" /></div>
        ) : flights.length === 0 ? (
          <div className="p-12 text-center text-gray-500">No flights scheduled for today</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-800/50">
                <tr>
                  {['Flight', 'Route', 'Departure', 'Aircraft', 'Booked', 'Available', 'Occ %', 'Status'].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {flights.slice(0, 10).map((f) => (
                  <tr key={f.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/30">
                    <td className="px-4 py-3 font-mono font-medium text-blue-600 dark:text-blue-400">{f.flightNumber}</td>
                    <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                      {f.route.departureAirport} → {f.route.arrivalAirport}
                    </td>
                    <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                      {new Date(f.departureTime).toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{f.aircraft.model}</td>
                    <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{f.bookedSeats}</td>
                    <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{f.availableSeats}</td>
                    <td className="px-4 py-3">
                      <span className={`font-medium ${(f.occupancyPct || 0) >= 98 ? 'text-red-600' : (f.occupancyPct || 0) >= 85 ? 'text-amber-600' : 'text-green-600'}`}>
                        {Math.round(f.occupancyPct || 0)}%
                      </span>
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={f.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function KPICard({ title, value, sub, color, icon }: {
  title: string; value: string; sub: string; color: string; icon: React.ReactNode;
}) {
  const colors: Record<string, string> = {
    blue: 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400',
    green: 'bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400',
    red: 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400',
    amber: 'bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400',
    purple: 'bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400',
  };
  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl p-5 border border-gray-200 dark:border-gray-800">
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm text-gray-500 dark:text-gray-400">{title}</p>
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${colors[color] || colors.blue}`}>
          {icon}
        </div>
      </div>
      <p className="text-3xl font-bold text-gray-900 dark:text-white">{value}</p>
      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{sub}</p>
    </div>
  );
}

function PlaneIcon() {
  return <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>;
}
function OccupancyIcon() {
  return <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>;
}
function SeatIcon() {
  return <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>;
}
function AlertIcon() {
  return <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>;
}
