'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { StatusBadge, BookingStatusBadge } from '@/components/ui/StatusBadge';
import { Skeleton } from '@/components/ui/Skeleton';
import { OccupancyGauge } from '@/components/charts/OccupancyGauge';
import { Modal } from '@/components/ui/Modal';
import { formatDuration } from '@/lib/utils';
import type { Flight, Booking } from '@/types';

interface FlightWithBookings extends Flight {
  bookings: Booking[];
}

const SEAT_COLORS: Record<string, string> = {
  available: 'bg-gray-100 dark:bg-gray-700 border-gray-300 dark:border-gray-600',
  CONFIRMED: 'bg-blue-400 border-blue-500 text-white',
  CHECKED_IN: 'bg-green-500 border-green-600 text-white',
  NO_SHOW: 'bg-red-400 border-red-500 text-white',
  CANCELLED: 'bg-gray-200 dark:bg-gray-800 border-gray-300 text-gray-400',
};

const VALID_TRANSITIONS: Record<string, string[]> = {
  SCHEDULED: ['BOARDING', 'DELAYED', 'CANCELLED'],
  BOARDING: ['DEPARTED', 'DELAYED', 'CANCELLED'],
  DEPARTED: ['LANDED'],
  DELAYED: ['SCHEDULED', 'BOARDING', 'CANCELLED'],
  LANDED: [],
  CANCELLED: [],
};

export default function FlightDetailPage() {
  const params = useParams();
  const router = useRouter();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusOpen, setStatusOpen] = useState(false);
  const [newStatus, setNewStatus] = useState('');

  const { data, isLoading } = useQuery<{ flight: FlightWithBookings }>({
    queryKey: ['flight', params.id],
    queryFn: () => fetch(`/api/flights/${params.id}`).then((r) => r.json()),
    refetchInterval: 30_000,
  });

  const flight = data?.flight;
  const bookings = flight?.bookings || [];

  const filtered = search
    ? bookings.filter((b) =>
        b.passengerName.toLowerCase().includes(search.toLowerCase()) ||
        b.bookingRef.toLowerCase().includes(search.toLowerCase()) ||
        b.seatNumber.toLowerCase().includes(search.toLowerCase())
      )
    : bookings;

  async function changeStatus() {
    if (!newStatus || !flight) return;
    try {
      const res = await fetch(`/api/flights/${flight.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      await qc.invalidateQueries({ queryKey: ['flight', params.id] });
      toast.success(`Status updated to ${newStatus}`);
      setStatusOpen(false);
      setNewStatus('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update status');
    }
  }

  function exportCSV() {
    window.open(`/api/bookings/export?flightId=${params.id}`, '_blank');
  }

  if (isLoading) {
    return (
      <div className="space-y-5 max-w-[1200px] mx-auto">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!flight) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-500">Flight not found</p>
        <button onClick={() => router.push('/flights')} className="mt-4 text-blue-600 hover:underline text-sm">
          Back to flights
        </button>
      </div>
    );
  }

  // Build seat map
  const seatMap = new Map<string, string>();
  for (const b of bookings) {
    seatMap.set(b.seatNumber, b.status);
  }

  const firstSeats = bookings.filter((b) => b.class === 'FIRST');
  const bizSeats = bookings.filter((b) => b.class === 'BUSINESS');
  const ecoSeats = bookings.filter((b) => b.class === 'ECONOMY');

  const transitions = VALID_TRANSITIONS[flight.status] || [];

  return (
    <div className="space-y-5 max-w-[1200px] mx-auto">
      {/* Back */}
      <button onClick={() => router.push('/flights')} className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-900 dark:hover:text-white">
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        Back to Flights
      </button>

      {/* Header */}
      <div className="bg-white dark:bg-gray-900 rounded-xl p-6 border border-gray-200 dark:border-gray-800">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-3xl font-bold font-mono text-blue-600 dark:text-blue-400">{flight.flightNumber}</h1>
              <StatusBadge status={flight.status} />
            </div>
            <div className="flex items-center gap-2 text-xl text-gray-900 dark:text-white font-semibold">
              <span>{flight.route.departureCity} ({flight.route.departureAirport})</span>
              <svg className="w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
              </svg>
              <span>{flight.route.arrivalCity} ({flight.route.arrivalAirport})</span>
            </div>
            <div className="flex gap-6 mt-3 text-sm text-gray-600 dark:text-gray-400">
              <div>
                <p className="text-xs uppercase tracking-wider text-gray-400 mb-0.5">Departure</p>
                <p className="font-medium">{new Date(flight.departureTime).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' })}</p>
                {flight.terminal && <p className="text-xs text-gray-400">Terminal {flight.terminal}{flight.gate ? ` · Gate ${flight.gate}` : ''}</p>}
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-gray-400 mb-0.5">Arrival</p>
                <p className="font-medium">{new Date(flight.arrivalTime).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' })}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-gray-400 mb-0.5">Duration</p>
                <p className="font-medium">{formatDuration(flight.route.avgDurationMins)}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-gray-400 mb-0.5">Aircraft</p>
                <p className="font-medium">{flight.aircraft.model}</p>
                <p className="text-xs text-gray-400">{flight.aircraft.registration}</p>
              </div>
            </div>
          </div>

          <div className="flex gap-2 flex-wrap">
            {transitions.length > 0 && (
              <button
                onClick={() => setStatusOpen(true)}
                className="px-4 py-2 bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800 rounded-lg text-sm font-medium hover:bg-amber-100"
              >
                Change Status
              </button>
            )}
            <button
              onClick={exportCSV}
              className="px-4 py-2 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800 rounded-lg text-sm font-medium hover:bg-blue-100"
            >
              Export CSV
            </button>
          </div>
        </div>
      </div>

      {/* Stats + Gauge */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total Seats', value: flight.aircraft.totalSeats, color: 'text-gray-900 dark:text-white' },
          { label: 'Booked', value: flight.bookedSeats, color: 'text-blue-600 dark:text-blue-400' },
          { label: 'Available', value: flight.availableSeats, color: 'text-green-600 dark:text-green-400' },
          { label: 'Checked In', value: bookings.filter((b) => b.status === 'CHECKED_IN').length, color: 'text-emerald-600 dark:text-emerald-400' },
        ].map((s) => (
          <div key={s.label} className="bg-white dark:bg-gray-900 rounded-xl p-4 border border-gray-200 dark:border-gray-800 text-center">
            <p className={`text-3xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Seat map + gauge */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white dark:bg-gray-900 rounded-xl p-5 border border-gray-200 dark:border-gray-800">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-4">Seat Map</h2>
          <div className="flex gap-3 mb-4 flex-wrap text-xs">
            {[
              { label: 'Available', cls: 'bg-gray-200 dark:bg-gray-700 border border-gray-300' },
              { label: 'Confirmed', cls: 'bg-blue-400 border border-blue-500' },
              { label: 'Checked In', cls: 'bg-green-500 border border-green-600' },
              { label: 'No Show', cls: 'bg-red-400 border border-red-500' },
              { label: 'Cancelled', cls: 'bg-gray-300 dark:bg-gray-800 border border-gray-400' },
            ].map((l) => (
              <div key={l.label} className="flex items-center gap-1.5">
                <div className={`w-4 h-4 rounded-sm ${l.cls}`} />
                <span className="text-gray-600 dark:text-gray-400">{l.label}</span>
              </div>
            ))}
          </div>
          <SeatMapSection label="First Class" bookings={firstSeats} seatMap={seatMap} total={flight.aircraft.firstClassSeats} />
          <SeatMapSection label="Business Class" bookings={bizSeats} seatMap={seatMap} total={flight.aircraft.businessSeats} />
          <SeatMapSection label="Economy Class" bookings={ecoSeats} seatMap={seatMap} total={flight.aircraft.economySeats} />
        </div>

        <div className="bg-white dark:bg-gray-900 rounded-xl p-5 border border-gray-200 dark:border-gray-800">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-2">Occupancy</h2>
          <OccupancyGauge pct={flight.occupancyPct || 0} />
          <div className="mt-4 space-y-2">
            {[
              { label: 'First Class', booked: firstSeats.filter((b) => b.status !== 'CANCELLED').length, total: flight.aircraft.firstClassSeats },
              { label: 'Business', booked: bizSeats.filter((b) => b.status !== 'CANCELLED').length, total: flight.aircraft.businessSeats },
              { label: 'Economy', booked: ecoSeats.filter((b) => b.status !== 'CANCELLED').length, total: flight.aircraft.economySeats },
            ].filter((c) => c.total > 0).map((c) => (
              <div key={c.label} className="text-sm">
                <div className="flex justify-between text-gray-600 dark:text-gray-400 mb-1">
                  <span>{c.label}</span>
                  <span>{c.booked}/{c.total}</span>
                </div>
                <div className="w-full bg-gray-100 dark:bg-gray-800 rounded-full h-1.5">
                  <div
                    className="bg-blue-500 h-1.5 rounded-full"
                    style={{ width: `${c.total > 0 ? (c.booked / c.total) * 100 : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Passenger list */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800">
        <div className="p-5 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between">
          <h2 className="font-semibold text-gray-900 dark:text-white">Passenger List ({bookings.length})</h2>
          <input
            placeholder="Search name, ref, seat..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 dark:text-white w-64"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-800/50">
              <tr>
                {['Booking Ref', 'Passenger', 'Seat', 'Class', 'Status'].map((h) => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {filtered.map((b) => (
                <tr key={b.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/30">
                  <td className="px-4 py-3 font-mono text-xs font-medium text-gray-700 dark:text-gray-300">{b.bookingRef}</td>
                  <td className="px-4 py-3 text-gray-900 dark:text-white">{b.passengerName}</td>
                  <td className="px-4 py-3 font-mono text-gray-700 dark:text-gray-300">{b.seatNumber}</td>
                  <td className="px-4 py-3">
                    <span className="text-xs font-medium text-gray-600 dark:text-gray-400">{b.class}</span>
                  </td>
                  <td className="px-4 py-3"><BookingStatusBadge status={b.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Change Status Modal */}
      <Modal open={statusOpen} onClose={() => setStatusOpen(false)} title="Change Flight Status" size="sm">
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Current: <StatusBadge status={flight.status} />
          </p>
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 block">New Status</label>
            <div className="space-y-2">
              {transitions.map((s) => (
                <label key={s} className="flex items-center gap-3 p-3 border border-gray-200 dark:border-gray-700 rounded-lg cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800">
                  <input type="radio" name="status" value={s} checked={newStatus === s} onChange={() => setNewStatus(s)} />
                  <StatusBadge status={s} />
                </label>
              ))}
            </div>
          </div>
          <div className="flex gap-3">
            <button onClick={() => setStatusOpen(false)} className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm">Cancel</button>
            <button
              onClick={changeStatus}
              disabled={!newStatus}
              className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium disabled:opacity-50"
            >
              Update
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function SeatMapSection({ label, bookings, seatMap, total }: {
  label: string;
  bookings: Booking[];
  seatMap: Map<string, string>;
  total: number;
}) {
  if (total === 0) return null;

  const cols = label === 'First Class' ? ['A', 'C', 'D', 'F'] : ['A', 'B', 'C', 'D', 'E', 'F'];
  const seatsPerRow = cols.length;
  const totalRows = Math.ceil(total / seatsPerRow);

  return (
    <div className="mb-6">
      <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">{label}</p>
      <div className="space-y-1 max-h-48 overflow-y-auto">
        {Array.from({ length: Math.min(totalRows, 30) }).map((_, rowIdx) => (
          <div key={rowIdx} className="flex items-center gap-1">
            <span className="text-xs text-gray-400 w-6 text-right">{rowIdx + 1}</span>
            <div className="flex gap-0.5 ml-1">
              {cols.map((col, colIdx) => {
                const seat = `${rowIdx + 1}${col}`;
                const status = seatMap.get(seat);
                if (colIdx === 2 && label !== 'First Class') {
                  return <div key="aisle" className="w-3" />;
                }
                if (colIdx === 1 && label === 'First Class') {
                  return <div key="aisle" className="w-3" />;
                }
                return (
                  <div
                    key={col}
                    title={status ? `${seat}: ${status}` : `${seat}: Available`}
                    className={`w-5 h-5 rounded-sm border text-[8px] flex items-center justify-center cursor-default transition-colors ${
                      status ? SEAT_COLORS[status] || SEAT_COLORS.available : SEAT_COLORS.available
                    }`}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
