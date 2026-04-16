'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { useRouter } from 'next/navigation';

interface AircraftWithFlights {
  id: number;
  registration: string;
  model: string;
  totalSeats: number;
  firstClassSeats: number;
  businessSeats: number;
  economySeats: number;
  activeFlightsCount: number;
  totalFlightsCount: number;
  utilization: number;
  flights: Array<{
    id: number;
    flightNumber: string;
    departureTime: string;
    arrivalTime: string;
    status: string;
    bookedSeats: number;
    route: { departureAirport: string; arrivalAirport: string; departureCity: string; arrivalCity: string };
  }>;
}

export default function FleetPage() {
  const router = useRouter();
  const [selected, setSelected] = useState<number | null>(null);

  const { data, isLoading } = useQuery<{ aircraft: AircraftWithFlights[] }>({
    queryKey: ['fleet'],
    queryFn: () => fetch('/api/fleet').then((r) => r.json()),
  });

  const aircraft = data?.aircraft || [];
  const selectedAc = selected !== null ? aircraft.find((a) => a.id === selected) : null;

  return (
    <div className="space-y-5 max-w-[1400px] mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Fleet</h1>
        <p className="text-gray-500 dark:text-gray-400 text-sm mt-0.5">{aircraft.length} aircraft registered</p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-48" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {aircraft.map((ac) => (
            <button
              key={ac.id}
              onClick={() => setSelected(selected === ac.id ? null : ac.id)}
              className={`bg-white dark:bg-gray-900 rounded-xl p-5 border text-left transition-all ${
                selected === ac.id
                  ? 'border-blue-500 ring-2 ring-blue-500/20'
                  : 'border-gray-200 dark:border-gray-800 hover:border-blue-300'
              }`}
            >
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-bold text-gray-900 dark:text-white text-lg">{ac.model}</h3>
                  <p className="text-sm font-mono text-gray-500 dark:text-gray-400">{ac.registration}</p>
                </div>
                <div className={`px-2 py-1 rounded-full text-xs font-medium ${
                  ac.activeFlightsCount > 0 ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-gray-100 text-gray-500 dark:bg-gray-800'
                }`}>
                  {ac.activeFlightsCount > 0 ? `${ac.activeFlightsCount} active` : 'Idle'}
                </div>
              </div>

              {/* Seat breakdown */}
              <div className="grid grid-cols-3 gap-2 mb-4">
                {ac.firstClassSeats > 0 && (
                  <div className="text-center bg-amber-50 dark:bg-amber-900/10 rounded-lg p-2">
                    <p className="text-lg font-bold text-amber-700 dark:text-amber-400">{ac.firstClassSeats}</p>
                    <p className="text-[10px] text-amber-600 dark:text-amber-500">First</p>
                  </div>
                )}
                {ac.businessSeats > 0 && (
                  <div className="text-center bg-purple-50 dark:bg-purple-900/10 rounded-lg p-2">
                    <p className="text-lg font-bold text-purple-700 dark:text-purple-400">{ac.businessSeats}</p>
                    <p className="text-[10px] text-purple-600 dark:text-purple-500">Business</p>
                  </div>
                )}
                <div className="text-center bg-blue-50 dark:bg-blue-900/10 rounded-lg p-2">
                  <p className="text-lg font-bold text-blue-700 dark:text-blue-400">{ac.economySeats}</p>
                  <p className="text-[10px] text-blue-600 dark:text-blue-500">Economy</p>
                </div>
              </div>

              {/* Utilization */}
              <div className="flex items-center justify-between text-sm mb-1.5">
                <span className="text-gray-500 dark:text-gray-400">Utilization</span>
                <span className={`font-semibold ${ac.utilization >= 90 ? 'text-red-600' : ac.utilization >= 75 ? 'text-amber-600' : 'text-green-600'}`}>
                  {ac.utilization}%
                </span>
              </div>
              <div className="w-full bg-gray-100 dark:bg-gray-800 rounded-full h-2">
                <div
                  className={`h-2 rounded-full ${ac.utilization >= 90 ? 'bg-red-500' : ac.utilization >= 75 ? 'bg-amber-500' : 'bg-blue-500'}`}
                  style={{ width: `${ac.utilization}%` }}
                />
              </div>

              <p className="text-xs text-gray-400 mt-2 text-right">{ac.totalFlightsCount} total flights · {ac.totalSeats} seats</p>
            </button>
          ))}
        </div>
      )}

      {/* Selected aircraft flights */}
      {selectedAc && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800">
          <div className="p-5 border-b border-gray-200 dark:border-gray-800">
            <h2 className="font-semibold text-gray-900 dark:text-white">
              Flights assigned to {selectedAc.registration} — {selectedAc.model}
            </h2>
          </div>
          {selectedAc.flights.length === 0 ? (
            <EmptyState message="No flights assigned" description="This aircraft has no scheduled flights" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 dark:bg-gray-800/50">
                  <tr>
                    {['Flight', 'Route', 'Departure', 'Arrival', 'Booked', 'Status'].map((h) => (
                      <th key={h} className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {selectedAc.flights.map((f) => (
                    <tr
                      key={f.id}
                      className="hover:bg-blue-50 dark:hover:bg-blue-900/10 cursor-pointer"
                      onClick={() => router.push(`/flights/${f.id}`)}
                    >
                      <td className="px-4 py-3 font-mono font-semibold text-blue-600 dark:text-blue-400">{f.flightNumber}</td>
                      <td className="px-4 py-3 text-gray-900 dark:text-white">
                        {f.route.departureAirport} → {f.route.arrivalAirport}
                        <p className="text-xs text-gray-400">{f.route.departureCity} → {f.route.arrivalCity}</p>
                      </td>
                      <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                        {new Date(f.departureTime).toLocaleDateString('en', { month: 'short', day: 'numeric' })}
                        <p className="text-xs text-gray-400">{new Date(f.departureTime).toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' })}</p>
                      </td>
                      <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                        {new Date(f.arrivalTime).toLocaleDateString('en', { month: 'short', day: 'numeric' })}
                        <p className="text-xs text-gray-400">{new Date(f.arrivalTime).toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' })}</p>
                      </td>
                      <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{f.bookedSeats} / {selectedAc.totalSeats}</td>
                      <td className="px-4 py-3"><StatusBadge status={f.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
