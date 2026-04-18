'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import type { Flight, Route, Aircraft } from '@/types';

const STATUSES = ['', 'SCHEDULED', 'BOARDING', 'DEPARTED', 'LANDED', 'CANCELLED', 'DELAYED'];

export default function FlightsPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [addOpen, setAddOpen] = useState(false);

  const params = new URLSearchParams();
  if (statusFilter) params.set('status', statusFilter);
  if (dateFrom) params.set('dateFrom', dateFrom);
  if (dateTo) params.set('dateTo', dateTo);

  const { data, isLoading } = useQuery<{ flights: Flight[] }>({
    queryKey: ['flights', statusFilter, dateFrom, dateTo],
    queryFn: () => fetch(`/api/flights?${params}`).then((r) => r.json()),
  });

  const { data: routesData } = useQuery<{ routes: Route[] }>({
    queryKey: ['routes'],
    queryFn: () => fetch('/api/routes').then((r) => r.json()),
  });

  const { data: fleetData } = useQuery<{ aircraft: Aircraft[] }>({
    queryKey: ['fleet'],
    queryFn: () => fetch('/api/fleet').then((r) => r.json()),
  });

  const flights = data?.flights || [];

  return (
    <div className="space-y-5 max-w-[1400px] mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Flights</h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-0.5">{flights.length} flights found</p>
        </div>
        <button
          onClick={() => setAddOpen(true)}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors flex items-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Add Flight
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-gray-900 rounded-xl p-4 border border-gray-200 dark:border-gray-800 flex flex-wrap gap-3">
        <div>
          <label className="text-xs text-gray-500 dark:text-gray-400 mb-1 block">Status</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 dark:text-white"
          >
            {STATUSES.map((s) => <option key={s} value={s}>{s || 'All Statuses'}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs text-gray-500 dark:text-gray-400 mb-1 block">From</label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 dark:text-white"
          />
        </div>
        <div>
          <label className="text-xs text-gray-500 dark:text-gray-400 mb-1 block">To</label>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 dark:text-white"
          />
        </div>
        {(statusFilter || dateFrom || dateTo) && (
          <div className="flex items-end">
            <button
              onClick={() => { setStatusFilter(''); setDateFrom(''); setDateTo(''); }}
              className="px-3 py-1.5 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white border border-gray-300 dark:border-gray-600 rounded-lg"
            >
              Clear
            </button>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
        {isLoading ? (
          <div className="p-5"><TableSkeleton /></div>
        ) : flights.length === 0 ? (
          <EmptyState message="No flights found" description="Try adjusting your filters" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-800/50">
                <tr>
                  {['Flight #', 'Route', 'Departure', 'Arrival', 'Aircraft', 'Booked', 'Available', 'Occ %', 'Status'].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {flights.map((f) => (
                  <tr
                    key={f.id}
                    className="hover:bg-blue-50 dark:hover:bg-blue-900/10 cursor-pointer"
                    onClick={() => router.push(`/flights/${f.id}`)}
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-blue-600 dark:text-blue-400">{f.flightNumber}</td>
                    <td className="px-4 py-3 text-gray-900 dark:text-white whitespace-nowrap">
                      <span className="font-medium">{f.route.departureAirport}</span>
                      <span className="text-gray-400 mx-1">→</span>
                      <span className="font-medium">{f.route.arrivalAirport}</span>
                      <p className="text-xs text-gray-400">{f.route.departureCity} → {f.route.arrivalCity}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-700 dark:text-gray-300 whitespace-nowrap">
                      {new Date(f.departureTime).toLocaleDateString('en', { month: 'short', day: 'numeric' })}
                      <p className="text-xs text-gray-400">{new Date(f.departureTime).toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' })}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-700 dark:text-gray-300 whitespace-nowrap">
                      {new Date(f.arrivalTime).toLocaleDateString('en', { month: 'short', day: 'numeric' })}
                      <p className="text-xs text-gray-400">{new Date(f.arrivalTime).toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' })}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-400 whitespace-nowrap">{f.aircraft.model}</td>
                    <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{f.bookedSeats} / {f.aircraft.totalSeats}</td>
                    <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{f.availableSeats}</td>
                    <td className="px-4 py-3">
                      <span className={`font-semibold ${(f.occupancyPct || 0) >= 98 ? 'text-red-600' : (f.occupancyPct || 0) >= 85 ? 'text-amber-600' : 'text-green-600'}`}>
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

      {/* Add Flight Modal */}
      <AddFlightModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        routes={routesData?.routes || []}
        aircraft={fleetData?.aircraft || []}
        onSuccess={() => {
          qc.invalidateQueries({ queryKey: ['flights'] });
          setAddOpen(false);
          toast.success('Flight added successfully');
        }}
      />
    </div>
  );
}

function AddFlightModal({ open, onClose, routes, aircraft, onSuccess }: {
  open: boolean;
  onClose: () => void;
  routes: Route[];
  aircraft: Aircraft[];
  onSuccess: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    flightNumber: '',
    routeId: '',
    aircraftId: '',
    departureTime: '',
    arrivalTime: '',
    status: 'SCHEDULED',
    gate: '',
    terminal: '',
  });

  function set(k: string, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/flights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      onSuccess();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to add flight');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Add New Flight" size="lg">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 block">Flight Number</label>
            <input
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 dark:text-white text-sm"
              placeholder="FO101"
              value={form.flightNumber}
              onChange={(e) => set('flightNumber', e.target.value.toUpperCase())}
              required
            />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 block">Status</label>
            <select
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 dark:text-white text-sm"
              value={form.status}
              onChange={(e) => set('status', e.target.value)}
            >
              {['SCHEDULED', 'BOARDING', 'DELAYED', 'CANCELLED'].map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 block">Route</label>
            <select
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 dark:text-white text-sm"
              value={form.routeId}
              onChange={(e) => set('routeId', e.target.value)}
              required
            >
              <option value="">Select route</option>
              {routes.map((r) => (
                <option key={r.id} value={r.id}>{r.departureAirport} → {r.arrivalAirport} ({r.departureCity} → {r.arrivalCity})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 block">Aircraft</label>
            <select
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 dark:text-white text-sm"
              value={form.aircraftId}
              onChange={(e) => set('aircraftId', e.target.value)}
              required
            >
              <option value="">Select aircraft</option>
              {aircraft.map((a) => (
                <option key={a.id} value={a.id}>{a.registration} — {a.model} ({a.totalSeats} seats)</option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 block">Departure</label>
            <input
              type="datetime-local"
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 dark:text-white text-sm"
              value={form.departureTime}
              onChange={(e) => set('departureTime', e.target.value)}
              required
            />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 block">Arrival</label>
            <input
              type="datetime-local"
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 dark:text-white text-sm"
              value={form.arrivalTime}
              onChange={(e) => set('arrivalTime', e.target.value)}
              required
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 block">Gate</label>
            <input
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 dark:text-white text-sm"
              placeholder="A12"
              value={form.gate}
              onChange={(e) => set('gate', e.target.value)}
            />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 block">Terminal</label>
            <input
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 dark:text-white text-sm"
              placeholder="T2"
              value={form.terminal}
              onChange={(e) => set('terminal', e.target.value)}
            />
          </div>
        </div>
        <div className="flex gap-3 pt-2">
          <button type="button" onClick={onClose} className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg text-sm hover:bg-gray-50 dark:hover:bg-gray-800">
            Cancel
          </button>
          <button type="submit" disabled={loading} className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium disabled:opacity-50">
            {loading ? 'Adding...' : 'Add Flight'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
