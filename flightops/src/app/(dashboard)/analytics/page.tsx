'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell,
} from 'recharts';
import { Skeleton } from '@/components/ui/Skeleton';

const DAYS_OPTIONS = [7, 14, 30, 90];
const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOUR_LABELS = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}:00`);

function heatColor(val: number): string {
  if (val === 0) return '#f3f4f6';
  if (val < 60) return '#dbeafe';
  if (val < 75) return '#93c5fd';
  if (val < 85) return '#3b82f6';
  if (val < 95) return '#1d4ed8';
  return '#1e3a8a';
}

export default function AnalyticsPage() {
  const [days, setDays] = useState(7);

  const { data, isLoading } = useQuery({
    queryKey: ['analytics', days],
    queryFn: () => fetch(`/api/analytics?days=${days}`).then((r) => r.json()),
  });

  const { dailyOccupancy = [], routeOccupancy = [], heatmapData = [], dailyBookings = [], topRoutes = [] } = data || {};

  // Build heatmap grid: day x hour
  const heatGrid: number[][] = Array.from({ length: 7 }, () => new Array(24).fill(0));
  for (const cell of heatmapData) {
    if (heatGrid[cell.day]) heatGrid[cell.day][cell.hour] = cell.occupancy;
  }

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Analytics</h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-0.5">Flight operations performance</p>
        </div>
        <div className="flex gap-2">
          {DAYS_OPTIONS.map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={`px-3 py-1.5 text-sm rounded-lg border transition-colors ${
                days === d
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800'
              }`}
            >
              {d}d
            </button>
          ))}
        </div>
      </div>

      {/* Daily bookings */}
      <div className="bg-white dark:bg-gray-900 rounded-xl p-5 border border-gray-200 dark:border-gray-800">
        <h2 className="font-semibold text-gray-900 dark:text-white mb-4">Daily Bookings Volume</h2>
        {isLoading ? <Skeleton className="h-56" /> : (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={dailyBookings} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-gray-200 dark:stroke-gray-700" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(d) => new Date(d + 'T00:00:00').toLocaleDateString('en', { month: 'short', day: 'numeric' })} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip labelFormatter={(d) => new Date(d + 'T00:00:00').toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' })} />
              <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} name="Bookings" />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Occupancy trend */}
      <div className="bg-white dark:bg-gray-900 rounded-xl p-5 border border-gray-200 dark:border-gray-800">
        <h2 className="font-semibold text-gray-900 dark:text-white mb-4">Occupancy Trend</h2>
        {isLoading ? <Skeleton className="h-56" /> : (
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={dailyOccupancy} margin={{ top: 0, right: 20, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-gray-200 dark:stroke-gray-700" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(d) => new Date(d + 'T00:00:00').toLocaleDateString('en', { month: 'short', day: 'numeric' })} />
              <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v) => [`${v}%`, 'Avg Occupancy']} />
              <Line type="monotone" dataKey="avgOccupancy" stroke="#3b82f6" strokeWidth={2} dot={{ fill: '#3b82f6', r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Route occupancy bar chart */}
        <div className="bg-white dark:bg-gray-900 rounded-xl p-5 border border-gray-200 dark:border-gray-800">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-4">Occupancy by Route (Top 10)</h2>
          {isLoading ? <Skeleton className="h-72" /> : (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={routeOccupancy} layout="vertical" margin={{ top: 0, right: 30, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-gray-200 dark:stroke-gray-700" />
                <XAxis type="number" domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="route" tick={{ fontSize: 10 }} width={90} />
                <Tooltip formatter={(v) => [`${v}%`, 'Occupancy']} />
                <Bar dataKey="occupancy" radius={[0, 4, 4, 0]}>
                  {routeOccupancy.map((entry: { occupancy: number }, i: number) => (
                    <Cell
                      key={i}
                      fill={entry.occupancy >= 90 ? '#ef4444' : entry.occupancy >= 75 ? '#f59e0b' : '#22c55e'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Top routes */}
        <div className="bg-white dark:bg-gray-900 rounded-xl p-5 border border-gray-200 dark:border-gray-800">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-4">Top 5 Routes by Occupancy</h2>
          {isLoading ? <Skeleton className="h-72" /> : topRoutes.length === 0 ? (
            <p className="text-gray-500 text-sm text-center py-16">No data available</p>
          ) : (
            <div className="space-y-4">
              {topRoutes.map((r: { route: string; occupancy: number; flights: number }, i: number) => (
                <div key={r.route}>
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-3">
                      <span className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 text-xs font-bold flex items-center justify-center">
                        {i + 1}
                      </span>
                      <div>
                        <p className="text-sm font-medium text-gray-900 dark:text-white">{r.route}</p>
                        <p className="text-xs text-gray-500">{r.flights} flights</p>
                      </div>
                    </div>
                    <span className={`text-sm font-bold ${r.occupancy >= 90 ? 'text-red-600' : r.occupancy >= 75 ? 'text-amber-600' : 'text-green-600'}`}>
                      {r.occupancy}%
                    </span>
                  </div>
                  <div className="w-full bg-gray-100 dark:bg-gray-800 rounded-full h-2">
                    <div
                      className={`h-2 rounded-full ${r.occupancy >= 90 ? 'bg-red-500' : r.occupancy >= 75 ? 'bg-amber-500' : 'bg-green-500'}`}
                      style={{ width: `${r.occupancy}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Heatmap: day × hour */}
      <div className="bg-white dark:bg-gray-900 rounded-xl p-5 border border-gray-200 dark:border-gray-800">
        <h2 className="font-semibold text-gray-900 dark:text-white mb-2">Busiest Times Heatmap</h2>
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">Average occupancy rate by day of week × hour of departure</p>
        {isLoading ? <Skeleton className="h-48" /> : (
          <div className="overflow-x-auto">
            <div className="min-w-max">
              {/* Hour labels */}
              <div className="flex gap-0.5 ml-12 mb-1">
                {Array.from({ length: 24 }).map((_, h) => (
                  <div key={h} className="w-8 text-center text-[9px] text-gray-400" style={{ minWidth: '2rem' }}>
                    {h % 3 === 0 ? `${String(h).padStart(2, '0')}h` : ''}
                  </div>
                ))}
              </div>
              {DAY_LABELS.map((day, d) => (
                <div key={day} className="flex items-center gap-0.5 mb-0.5">
                  <div className="w-12 text-xs text-gray-500 dark:text-gray-400 text-right pr-2 flex-shrink-0">{day}</div>
                  {heatGrid[d].map((val, h) => (
                    <div
                      key={h}
                      title={`${day} ${HOUR_LABELS[h]}: ${val}%`}
                      className="w-8 h-7 rounded-sm flex items-center justify-center text-[8px] font-medium transition-colors cursor-default"
                      style={{ minWidth: '2rem', background: heatColor(val), color: val >= 75 ? '#fff' : '#6b7280' }}
                    >
                      {val > 0 ? val : ''}
                    </div>
                  ))}
                </div>
              ))}
              {/* Legend */}
              <div className="flex items-center gap-1 mt-3 ml-12">
                <span className="text-xs text-gray-400 mr-1">Low</span>
                {[0, 20, 40, 60, 75, 85, 95].map((v) => (
                  <div key={v} className="w-8 h-4 rounded-sm" style={{ background: heatColor(v) }} />
                ))}
                <span className="text-xs text-gray-400 ml-1">High</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
