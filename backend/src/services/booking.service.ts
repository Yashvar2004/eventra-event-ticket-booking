
import type { AppDatabase } from '../database.js';

export interface BookingRecord {
  id: number;
  userId: number;
  eventId: number;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: 'confirmed' | 'cancelled';
}

export class BookingService {
  constructor(private readonly db: AppDatabase) {}

  book(userId: number, eventId: number, tickets: number): BookingRecord {
    if (!Number.isSafeInteger(tickets) || tickets < 1) {
      throw new Error('Ticket count must be a whole number of at least 1.');
    }

    return this.db.transaction(() => {
      const e = this.db
        .prepare('SELECT * FROM events WHERE id = ?')
        .get(eventId) as
        | {
            id: number;
            starts_at: string;
            ticket_price: number;
            seats_available: number;
          }
        | undefined;

      if (!e) throw new Error('Event not found.');

      if (Date.parse(e.starts_at) <= Date.now()) {
        throw new Error('This event has already started or is in the past.');
      }

      if (tickets > e.seats_available) {
        throw new Error('Requested tickets exceed available seats.');
      }

      if (!this.db.prepare('SELECT id FROM users WHERE id = ?').get(userId)) {
        throw new Error('User not found.');
      }

      const bookedAt = new Date().toISOString();
      const total = Number((e.ticket_price * tickets).toFixed(2));

      const result = this.db
        .prepare(
          "INSERT INTO bookings(user_id, event_id, tickets, total_price, booked_at, status) VALUES(?, ?, ?, ?, ?, 'confirmed')"
        )
        .run(userId, eventId, tickets, total, bookedAt);

      const changed = this.db
        .prepare(
          'UPDATE events SET seats_available = seats_available - ? WHERE id = ? AND seats_available >= ?'
        )
        .run(tickets, eventId, tickets);

      if (changed.changes !== 1) {
        throw new Error('Requested tickets exceed available seats.');
      }

      return this.getById(Number(result.lastInsertRowid));
    })();
  }

  cancel(userId: number, bookingId: number): BookingRecord {
    return this.db.transaction(() => {
      const b = this.getById(bookingId);

      if (b.userId !== userId) {
        throw new Error('You are not authorized to cancel this booking.');
      }

      if (b.status === 'cancelled') {
        throw new Error('This booking is already cancelled.');
      }

      const e = this.db
        .prepare('SELECT starts_at FROM events WHERE id = ?')
        .get(b.eventId) as { starts_at: string };

      if (Date.parse(e.starts_at) <= Date.now()) {
        throw new Error(
          'A booking cannot be cancelled after the event has started.'
        );
      }

      const changed = this.db
        .prepare(
          "UPDATE bookings SET status = 'cancelled' WHERE id = ? AND status = 'confirmed'"
        )
        .run(bookingId);

      if (changed.changes !== 1) {
        throw new Error('This booking is already cancelled.');
      }

      this.db
        .prepare('UPDATE events SET seats_available = seats_available + ? WHERE id = ?')
        .run(b.tickets, b.eventId);

      return this.getById(bookingId);
    })();
  }

  listForUser(userId: number): BookingRecord[] {
    return (
      this.db
        .prepare('SELECT * FROM bookings WHERE user_id = ? ORDER BY booked_at DESC')
        .all(userId) as Record<string, unknown>[]
    ).map((r) => this.map(r));
  }

  getById(id: number): BookingRecord {
    const r = this.db
      .prepare('SELECT * FROM bookings WHERE id = ?')
      .get(id) as Record<string, unknown> | undefined;

    if (!r) throw new Error('Booking not found.');

    return this.map(r);
  }

  private map(r: Record<string, unknown>): BookingRecord {
    return {
      id: Number(r.id),
      userId: Number(r.user_id),
      eventId: Number(r.event_id),
      tickets: Number(r.tickets),
      totalPrice: Number(r.total_price),
      bookedAt: String(r.booked_at),
      status: r.status as 'confirmed' | 'cancelled',
    };
  }
}