
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestDatabase } from '../src/database.js';
import { EventService } from '../src/services/event.service.js';

let db: ReturnType<typeof createTestDatabase>;
let events: EventService;

const futureDate = new Date(Date.now() + 86_400_000).toISOString();

function createSampleEvent(code = 'EVT-001') {
  return events.create({
    code,
    name: 'Tech Conference',
    venue: 'Delhi Convention Centre',
    category: 'conference',
    startsAt: futureDate,
    ticketPrice: 500,
    seatsAvailable: 100,
  });
}

beforeEach(() => {
  db = createTestDatabase();
  events = new EventService(db);
});

afterEach(() => {
  db.close();
});

describe('event service', () => {
  it('creates an event and returns its details', () => {
    const id = createSampleEvent();

    expect(events.getById(id)).toMatchObject({
      id,
      code: 'EVT-001',
      name: 'Tech Conference',
      venue: 'Delhi Convention Centre',
      category: 'conference',
      ticketPrice: 500,
      seatsAvailable: 100,
    });
  });

  it('updates an event without changing unspecified fields', () => {
    const id = createSampleEvent();

    const updated = events.update(id, {
      name: 'Updated Tech Conference',
    });

    expect(updated.name).toBe('Updated Tech Conference');
    expect(updated.code).toBe('EVT-001');
    expect(updated.venue).toBe('Delhi Convention Centre');
    expect(updated.ticketPrice).toBe(500);
  });

  it('searches events by name', () => {
    createSampleEvent();

    const result = events.search({ q: 'Tech Conference' });

    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('Tech Conference');
  });

  it('searches events by venue', () => {
    createSampleEvent();

    const result = events.search({ q: 'Delhi Convention' });

    expect(result).toHaveLength(1);
    expect(result[0].venue).toBe('Delhi Convention Centre');
  });

  it('filters events by category', () => {
    createSampleEvent();

    const result = events.search({ category: 'conference' });

    expect(result).toHaveLength(1);
    expect(result[0].category).toBe('conference');
  });

  it('returns an empty result when no event matches', () => {
    createSampleEvent();

    expect(events.search({ q: 'Nonexistent Event' })).toHaveLength(0);
  });
});
