import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const STATUSES = ['SCHEDULED', 'BOARDING', 'DEPARTED', 'LANDED', 'CANCELLED', 'DELAYED'];
const BOOKING_STATUSES = ['CONFIRMED', 'CHECKED_IN', 'NO_SHOW', 'CANCELLED'];
const CLASSES = ['ECONOMY', 'BUSINESS', 'FIRST'];

function randomBetween(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomItem<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function generateBookingRef(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let ref = '';
  for (let i = 0; i < 6; i++) ref += chars[Math.floor(Math.random() * chars.length)];
  return ref;
}

function generateSeatNumber(seatClass: string, usedSeats: Set<string>, aircraft: { firstClassSeats: number; businessSeats: number; economySeats: number }): string {
  const rows: Record<string, number[]> = {
    FIRST: Array.from({ length: Math.ceil(aircraft.firstClassSeats / 4) }, (_, i) => i + 1),
    BUSINESS: Array.from({ length: Math.ceil(aircraft.businessSeats / 6) }, (_, i) => i + aircraft.firstClassSeats / 4 + 1),
    ECONOMY: Array.from({ length: Math.ceil(aircraft.economySeats / 6) }, (_, i) => i + Math.ceil(aircraft.firstClassSeats / 4) + Math.ceil(aircraft.businessSeats / 6) + 1),
  };
  const cols = seatClass === 'FIRST' ? ['A', 'C', 'D', 'F'] : ['A', 'B', 'C', 'D', 'E', 'F'];
  let seat = '';
  let attempts = 0;
  do {
    const row = randomItem(rows[seatClass] || rows['ECONOMY']);
    const col = randomItem(cols);
    seat = `${row}${col}`;
    attempts++;
  } while (usedSeats.has(seat) && attempts < 200);
  usedSeats.add(seat);
  return seat;
}

const firstNames = ['James', 'Emma', 'Oliver', 'Sophia', 'William', 'Isabella', 'Benjamin', 'Mia', 'Elijah', 'Charlotte',
  'Lucas', 'Amelia', 'Mason', 'Harper', 'Logan', 'Evelyn', 'Alexander', 'Abigail', 'Ethan', 'Emily',
  'Daniel', 'Elizabeth', 'Michael', 'Mila', 'Matthew', 'Ella', 'Jackson', 'Avery', 'Sebastian', 'Sofia',
  'Aiden', 'Camila', 'Henry', 'Aria', 'Joseph', 'Scarlett', 'Samuel', 'Victoria', 'David', 'Luna',
  'Yuki', 'Ahmed', 'Li', 'Mohammed', 'Anna', 'Chen', 'Fatima', 'Raj', 'Priya', 'Marco'];

const lastNames = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez',
  'Hernandez', 'Lopez', 'Gonzalez', 'Wilson', 'Anderson', 'Thomas', 'Taylor', 'Moore', 'Jackson', 'Martin',
  'Lee', 'Perez', 'Thompson', 'White', 'Harris', 'Sanchez', 'Clark', 'Ramirez', 'Lewis', 'Robinson',
  'Walker', 'Young', 'Allen', 'King', 'Wright', 'Scott', 'Torres', 'Nguyen', 'Hill', 'Flores',
  'Tanaka', 'Muller', 'Dubois', 'Ferrari', 'Ivanov', 'Zhang', 'Kumar', 'Patel', 'Nakamura', 'Hassan'];

async function main() {
  console.log('🌱 Seeding database...');

  await prisma.booking.deleteMany();
  await prisma.flight.deleteMany();
  await prisma.route.deleteMany();
  await prisma.aircraft.deleteMany();
  await prisma.airline.deleteMany();
  await prisma.user.deleteMany();

  // Airline
  await prisma.airline.create({
    data: { name: 'FlightOps Airways', iataCode: 'FO', logo: '/logo.svg' },
  });

  // Aircraft
  const aircraft = await Promise.all([
    prisma.aircraft.create({
      data: { registration: 'F-WXYZ', model: 'Airbus A320', totalSeats: 174, firstClassSeats: 0, businessSeats: 24, economySeats: 150 },
    }),
    prisma.aircraft.create({
      data: { registration: 'G-ABCD', model: 'Boeing 737-800', totalSeats: 162, firstClassSeats: 0, businessSeats: 12, economySeats: 150 },
    }),
    prisma.aircraft.create({
      data: { registration: 'N-7890', model: 'Boeing 777-300', totalSeats: 396, firstClassSeats: 8, businessSeats: 52, economySeats: 336 },
    }),
    prisma.aircraft.create({
      data: { registration: 'D-EFGH', model: 'Airbus A380', totalSeats: 555, firstClassSeats: 14, businessSeats: 76, economySeats: 465 },
    }),
    prisma.aircraft.create({
      data: { registration: 'JA-2345', model: 'Boeing 787-9', totalSeats: 296, firstClassSeats: 0, businessSeats: 48, economySeats: 248 },
    }),
  ]);

  // Routes
  const routes = await Promise.all([
    prisma.route.create({ data: { departureAirport: 'CDG', arrivalAirport: 'LHR', departureCity: 'Paris', arrivalCity: 'London', distanceKm: 344, avgDurationMins: 80 } }),
    prisma.route.create({ data: { departureAirport: 'CDG', arrivalAirport: 'JFK', departureCity: 'Paris', arrivalCity: 'New York', distanceKm: 5837, avgDurationMins: 480 } }),
    prisma.route.create({ data: { departureAirport: 'LHR', arrivalAirport: 'DXB', departureCity: 'London', arrivalCity: 'Dubai', distanceKm: 5490, avgDurationMins: 420 } }),
    prisma.route.create({ data: { departureAirport: 'JFK', arrivalAirport: 'NRT', departureCity: 'New York', arrivalCity: 'Tokyo', distanceKm: 10838, avgDurationMins: 780 } }),
    prisma.route.create({ data: { departureAirport: 'LHR', arrivalAirport: 'SYD', departureCity: 'London', arrivalCity: 'Sydney', distanceKm: 16993, avgDurationMins: 1200 } }),
    prisma.route.create({ data: { departureAirport: 'DXB', arrivalAirport: 'NRT', departureCity: 'Dubai', arrivalCity: 'Tokyo', distanceKm: 7954, avgDurationMins: 570 } }),
    prisma.route.create({ data: { departureAirport: 'CDG', arrivalAirport: 'SYD', departureCity: 'Paris', arrivalCity: 'Sydney', distanceKm: 16973, avgDurationMins: 1140 } }),
    prisma.route.create({ data: { departureAirport: 'JFK', arrivalAirport: 'LHR', departureCity: 'New York', arrivalCity: 'London', distanceKm: 5570, avgDurationMins: 420 } }),
    prisma.route.create({ data: { departureAirport: 'NRT', arrivalAirport: 'SYD', departureCity: 'Tokyo', arrivalCity: 'Sydney', distanceKm: 7823, avgDurationMins: 570 } }),
    prisma.route.create({ data: { departureAirport: 'DXB', arrivalAirport: 'JFK', departureCity: 'Dubai', arrivalCity: 'New York', distanceKm: 11020, avgDurationMins: 840 } }),
    prisma.route.create({ data: { departureAirport: 'LHR', arrivalAirport: 'CDG', departureCity: 'London', arrivalCity: 'Paris', distanceKm: 344, avgDurationMins: 80 } }),
    prisma.route.create({ data: { departureAirport: 'SIN', arrivalAirport: 'NRT', departureCity: 'Singapore', arrivalCity: 'Tokyo', distanceKm: 5315, avgDurationMins: 390 } }),
  ]);

  // Users
  const passwordHash = await bcrypt.hash('admin123', 10);
  const agentHash = await bcrypt.hash('agent123', 10);
  const viewerHash = await bcrypt.hash('viewer123', 10);

  await prisma.user.createMany({
    data: [
      { email: 'admin@flightops.com', passwordHash, name: 'Admin User', role: 'ADMIN' },
      { email: 'agent@flightops.com', passwordHash: agentHash, name: 'Gate Agent', role: 'AGENT' },
      { email: 'viewer@flightops.com', passwordHash: viewerHash, name: 'Operations Viewer', role: 'VIEWER' },
      { email: 'sarah.ops@flightops.com', passwordHash: agentHash, name: 'Sarah Chen', role: 'AGENT' },
      { email: 'michael.admin@flightops.com', passwordHash, name: 'Michael Torres', role: 'ADMIN' },
    ],
  });

  // Flights: 30+ across next 7 days
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  const flightData: {
    flightNumber: string;
    routeId: number;
    aircraftId: number;
    departureTime: Date;
    arrivalTime: Date;
    status: string;
    gate: string;
    terminal: string;
  }[] = [];

  const usedFlightNumbers = new Set<string>();

  function makeFlightNumber(): string {
    let fn: string;
    do {
      fn = `FO${randomBetween(100, 999)}`;
    } while (usedFlightNumbers.has(fn));
    usedFlightNumbers.add(fn);
    return fn;
  }

  // Spread ~5 flights per day across 7 days
  for (let day = 0; day < 7; day++) {
    const flightsPerDay = day === 0 ? 8 : randomBetween(4, 6);
    for (let f = 0; f < flightsPerDay; f++) {
      const route = randomItem(routes);
      const ac = randomItem(aircraft);
      const depHour = randomBetween(5, 22);
      const depMin = randomItem([0, 15, 30, 45]);
      const departure = new Date(now);
      departure.setDate(departure.getDate() + day);
      departure.setHours(depHour, depMin, 0, 0);
      const arrival = new Date(departure.getTime() + route.avgDurationMins * 60 * 1000);

      let status: string;
      if (day === 0) {
        const hour = new Date().getHours();
        if (depHour < hour - 1) status = randomItem(['DEPARTED', 'LANDED', 'LANDED']);
        else if (depHour === hour) status = randomItem(['BOARDING', 'DELAYED', 'SCHEDULED']);
        else status = randomItem(['SCHEDULED', 'SCHEDULED', 'DELAYED', 'CANCELLED']);
      } else {
        status = randomItem(['SCHEDULED', 'SCHEDULED', 'SCHEDULED', 'DELAYED', 'CANCELLED']);
      }

      flightData.push({
        flightNumber: makeFlightNumber(),
        routeId: route.id,
        aircraftId: ac.id,
        departureTime: departure,
        arrivalTime: arrival,
        status,
        gate: `${randomItem(['A', 'B', 'C', 'D'])}${randomBetween(1, 20)}`,
        terminal: `T${randomBetween(1, 3)}`,
      });
    }
  }

  const flights = await Promise.all(flightData.map((fd) => prisma.flight.create({ data: fd })));

  // Bookings: 400+ with 70-95% occupancy
  let totalBookings = 0;
  const bookingRefs = new Set<string>();

  function uniqueRef(): string {
    let ref: string;
    do { ref = generateBookingRef(); } while (bookingRefs.has(ref));
    bookingRefs.add(ref);
    return ref;
  }

  for (const flight of flights) {
    const ac = aircraft.find((a) => a.id === flight.aircraftId)!;
    const occupancyRate = randomBetween(70, 95) / 100;
    const targetBooked = Math.floor(ac.totalSeats * occupancyRate);
    const usedSeats = new Set<string>();

    // Distribute across classes
    const firstTarget = Math.floor(ac.firstClassSeats * randomBetween(60, 100) / 100);
    const bizTarget = Math.floor(ac.businessSeats * randomBetween(65, 95) / 100);
    const ecoTarget = targetBooked - firstTarget - bizTarget;

    const bookingsForFlight: {
      flightId: number;
      passengerName: string;
      seatNumber: string;
      class: string;
      status: string;
      bookingRef: string;
      checkedInAt: Date | null;
    }[] = [];

    function addBookings(count: number, seatClass: string) {
      for (let i = 0; i < count; i++) {
        const name = `${randomItem(firstNames)} ${randomItem(lastNames)}`;
        const seat = generateSeatNumber(seatClass, usedSeats, ac);
        let bStatus: string;
        if (flight.status === 'LANDED' || flight.status === 'DEPARTED') {
          bStatus = randomItem(['CHECKED_IN', 'CHECKED_IN', 'CHECKED_IN', 'NO_SHOW', 'CANCELLED']);
        } else if (flight.status === 'BOARDING') {
          bStatus = randomItem(['CONFIRMED', 'CHECKED_IN', 'CHECKED_IN']);
        } else if (flight.status === 'CANCELLED') {
          bStatus = randomItem(['CANCELLED', 'CONFIRMED']);
        } else {
          bStatus = randomItem(['CONFIRMED', 'CONFIRMED', 'CONFIRMED', 'CANCELLED']);
        }
        const checkedInAt = bStatus === 'CHECKED_IN' ? new Date(flight.departureTime.getTime() - randomBetween(20, 120) * 60 * 1000) : null;
        bookingsForFlight.push({
          flightId: flight.id,
          passengerName: name,
          seatNumber: seat,
          class: seatClass,
          status: bStatus,
          bookingRef: uniqueRef(),
          checkedInAt,
        });
      }
    }

    if (ac.firstClassSeats > 0) addBookings(firstTarget, 'FIRST');
    if (ac.businessSeats > 0) addBookings(bizTarget, 'BUSINESS');
    addBookings(Math.max(ecoTarget, 10), 'ECONOMY');

    await prisma.booking.createMany({ data: bookingsForFlight });
    totalBookings += bookingsForFlight.length;
  }

  console.log(`✅ Seeded:`);
  console.log(`   1 airline`);
  console.log(`   ${aircraft.length} aircraft`);
  console.log(`   ${routes.length} routes`);
  console.log(`   ${flights.length} flights`);
  console.log(`   ${totalBookings} bookings`);
  console.log(`   5 users`);
  console.log(`\n🔑 Demo credentials:`);
  console.log(`   admin@flightops.com / admin123`);
  console.log(`   agent@flightops.com / agent123`);
  console.log(`   viewer@flightops.com / viewer123`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
