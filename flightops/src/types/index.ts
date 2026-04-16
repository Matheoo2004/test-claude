export type FlightStatus = 'SCHEDULED' | 'BOARDING' | 'DEPARTED' | 'LANDED' | 'CANCELLED' | 'DELAYED';
export type BookingStatus = 'CONFIRMED' | 'CHECKED_IN' | 'NO_SHOW' | 'CANCELLED';
export type SeatClass = 'ECONOMY' | 'BUSINESS' | 'FIRST';
export type UserRole = 'ADMIN' | 'AGENT' | 'VIEWER';

export interface Airline {
  id: number;
  name: string;
  iataCode: string;
  logo?: string;
}

export interface Aircraft {
  id: number;
  registration: string;
  model: string;
  totalSeats: number;
  firstClassSeats: number;
  businessSeats: number;
  economySeats: number;
}

export interface Route {
  id: number;
  departureAirport: string;
  arrivalAirport: string;
  departureCity: string;
  arrivalCity: string;
  distanceKm: number;
  avgDurationMins: number;
}

export interface Flight {
  id: number;
  flightNumber: string;
  routeId: number;
  aircraftId: number;
  departureTime: string;
  arrivalTime: string;
  status: FlightStatus;
  gate?: string;
  terminal?: string;
  route: Route;
  aircraft: Aircraft;
  _count?: { bookings: number };
  bookedSeats?: number;
  availableSeats?: number;
  occupancyPct?: number;
}

export interface Booking {
  id: number;
  flightId: number;
  passengerName: string;
  seatNumber: string;
  class: SeatClass;
  status: BookingStatus;
  bookingRef: string;
  checkedInAt?: string;
  flight?: Flight;
}

export interface User {
  id: number;
  email: string;
  name: string;
  role: UserRole;
  active: boolean;
  lastLoginAt?: string;
  createdAt: string;
}

export interface KPIData {
  totalFlightsToday: number;
  avgOccupancyRate: number;
  availableSeatsToday: number;
  delayedOrCancelled: number;
}

export interface DailyOccupancy {
  date: string;
  avgOccupancy: number;
  totalFlights: number;
}
