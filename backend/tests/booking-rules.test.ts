import { beforeEach, describe, expect, it } from 'vitest';
import { createTestDatabase } from '../src/database.js';
import { BookingService } from '../src/services/booking.service.js';
import { EventService } from '../src/services/event.service.js';

let db: ReturnType<typeof createTestDatabase>;
let events: EventService;
let bookings: BookingService;
let eventId: number;
const futureDate = new Date(Date.now() + 86_400_000).toISOString();

beforeEach(() => {
  db = createTestDatabase();
  db.prepare("INSERT INTO users (id, name, email, password_hash, role) VALUES (7, 'Test User', 'test@example.com', 'hash', 'user')").run();
  events = new EventService(db);
  bookings = new BookingService(db);
  eventId = events.create({ code: 'EVT-001', name: 'Test Concert', venue: 'Delhi Arena', category: 'concert', startsAt: futureDate, ticketPrice: 500, seatsAvailable: 10 });
});

describe('event code uniqueness', () => {
  it('rejects duplicate event codes', () => {
    expect(() => events.create({ code: 'EVT-001', name: 'Another', venue: 'Hall', category: 'theatre', startsAt: futureDate, ticketPrice: 100, seatsAvailable: 5 })).toThrow(/event code/i);
  });
  it('allows an event to retain its own code during update', () => {
    expect(() => events.update(eventId, { code: 'EVT-001' })).not.toThrow();
  });
  it('rejects updating an event to another event\'s code', () => {
    events.create({ code: 'EVT-002', name: 'Second', venue: 'Hall', category: 'theatre', startsAt: futureDate, ticketPrice: 100, seatsAvailable: 5 });
    expect(() => events.update(eventId, { code: 'EVT-002' })).toThrow(/event code/i);
  });
});

describe('event inventory management', () => {
  it('adds a positive whole number of seats', () => {
    expect(events.addSeats(eventId, 5).seatsAvailable).toBe(15);
  });
  it.each([0, -2, 1.2])('rejects invalid seat additions: %s', (seats) => {
    expect(() => events.addSeats(eventId, seats)).toThrow(/whole number/i);
    expect(events.getById(eventId).seatsAvailable).toBe(10);
  });
});

describe('ticket booking', () => {
  it.each([0, -1, 1.5, NaN])('rejects invalid ticket count %s without changing inventory', (tickets) => {
    expect(() => bookings.book(7, eventId, tickets)).toThrow(/whole number|at least 1/i);
    expect(events.getById(eventId).seatsAvailable).toBe(10);
  });
  it('rejects a request exceeding available seats without changing inventory', () => {
    expect(() => bookings.book(7, eventId, 11)).toThrow(/available seats/i);
    expect(events.getById(eventId).seatsAvailable).toBe(10);
  });
  it('stores a confirmed booking and snapshots the ticket price', () => {
    const booking = bookings.book(7, eventId, 2);
    expect(booking).toMatchObject({ userId: 7, eventId, tickets: 2, totalPrice: 1000, status: 'confirmed' });
    expect(events.getById(eventId).seatsAvailable).toBe(8);
  });
  it('rejects booking after the event has started', () => {
    const pastId = events.create({ code: 'EVT-PAST', name: 'Past', venue: 'Hall', category: 'concert', startsAt: new Date(Date.now() - 1000).toISOString(), ticketPrice: 100, seatsAvailable: 10 });
    expect(() => bookings.book(7, pastId, 1)).toThrow(/already started|past/i);
  });
});

describe('booking cancellation', () => {
  it('allows only the booking owner to cancel', () => {
    const booking = bookings.book(7, eventId, 2);
    expect(() => bookings.cancel(8, booking.id)).toThrow(/not authorized|owner/i);
    expect(events.getById(eventId).seatsAvailable).toBe(8);
  });
  it('restores inventory and marks a booking cancelled', () => {
    const booking = bookings.book(7, eventId, 3);
    const cancelled = bookings.cancel(7, booking.id);
    expect(cancelled.status).toBe('cancelled');
    expect(events.getById(eventId).seatsAvailable).toBe(10);
  });
  it('rejects a second cancellation without restoring seats twice', () => {
    const booking = bookings.book(7, eventId, 2);
    bookings.cancel(7, booking.id);
    expect(() => bookings.cancel(7, booking.id)).toThrow(/already cancelled/i);
    expect(events.getById(eventId).seatsAvailable).toBe(10);
  });
  it('rejects cancellation after the event starts', () => {
    const booking = bookings.book(7, eventId, 1);
    db.prepare('UPDATE events SET starts_at = ? WHERE id = ?').run(new Date(Date.now() - 1000).toISOString(), eventId);
    expect(() => bookings.cancel(7, booking.id)).toThrow(/started|past/i);
  });
});
