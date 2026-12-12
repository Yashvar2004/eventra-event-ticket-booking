
import { createDatabase } from '../src/database.js';

const db = createDatabase();

function futureDate(daysFromNow: number, hour: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
}

const events = [
  {
    code: 'EVT-CON-001',
    name: 'Neon Nights Music Festival',
    venue: 'Indira Gandhi Arena, New Delhi',
    category: 'concert',
    starts_at: futureDate(10, 19),
    ticket_price: 799,
    seats_available: 500
  },
  {
    code: 'EVT-TEC-001',
    name: 'FutureTech Developer Conference',
    venue: 'Bharat Mandapam, New Delhi',
    category: 'conference',
    starts_at: futureDate(18, 10),
    ticket_price: 499,
    seats_available: 300
  },
  {
    code: 'EVT-SPT-001',
    name: 'Delhi Football Championship',
    venue: 'Jawaharlal Nehru Stadium, New Delhi',
    category: 'sports',
    starts_at: futureDate(25, 17),
    ticket_price: 599,
    seats_available: 1000
  },
  {
    code: 'EVT-THR-001',
    name: 'The Grand Theatre Experience',
    venue: 'Kamani Auditorium, New Delhi',
    category: 'theatre',
    starts_at: futureDate(32, 18),
    ticket_price: 399,
    seats_available: 200
  },
  {
    code: 'EVT-CON-002',
    name: 'Acoustic Sunset Live',
    venue: 'Garden of Five Senses, New Delhi',
    category: 'concert',
    starts_at: futureDate(40, 18),
    ticket_price: 999,
    seats_available: 400
  }
];

const insert = db.prepare(`
  INSERT OR IGNORE INTO events
  (code, name, venue, category, starts_at, ticket_price, seats_available)
  VALUES
  (@code, @name, @venue, @category, @starts_at, @ticket_price, @seats_available)
`);

const seedEvents = db.transaction(() => {
  for (const event of events) {
    insert.run(event);
  }
});

try {
  seedEvents();

  const count = db.prepare(
    'SELECT COUNT(*) AS total FROM events'
  ).get() as { total: number };

  console.log('Sample events seeded successfully.');
  console.log(`Total events in database: ${count.total}`);
} catch (error) {
  console.error('Failed to seed events:', error);
  process.exitCode = 1;
} finally {
  db.close();
}
