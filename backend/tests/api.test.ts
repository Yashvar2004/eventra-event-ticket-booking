
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createTestDatabase } from '../src/database.js';
import { createApp } from '../src/app.js';
import { EventService } from '../src/services/event.service.js';
import type { AppDatabase } from '../src/database.js';

let db: AppDatabase;
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  db = createTestDatabase();
  app = createApp(db);
});

afterEach(() => db.close());

describe('authentication API', () => {
  it('registers a user and returns a bearer token', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Avery',
        email: 'avery@example.com',
        password: 'correct-horse',
      });

    expect(response.status).toBe(201);
    expect(response.body.token).toEqual(expect.any(String));
    expect(response.body.user).toMatchObject({
      name: 'Avery',
      email: 'avery@example.com',
      role: 'user',
    });
    expect(response.body.user.password_hash).toBeUndefined();
  });

  it('rejects duplicate email addresses', async () => {
    const payload = {
      name: 'Avery',
      email: 'avery@example.com',
      password: 'correct-horse',
    };

    await request(app).post('/api/auth/register').send(payload);

    const response = await request(app)
      .post('/api/auth/register')
      .send(payload);

    expect(response.status).toBe(409);
  });

  it('rejects incorrect credentials', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Avery',
      email: 'avery@example.com',
      password: 'correct-horse',
    });

    const response = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'avery@example.com',
        password: 'wrong-password',
      });

    expect(response.status).toBe(400);
  });
});

describe('public event discovery API', () => {
  it('allows visitors to browse upcoming events without authentication', async () => {
    const events = new EventService(db);

    events.create({
      code: 'PUBLIC-001',
      name: 'Public Tech Conference',
      venue: 'Delhi Convention Centre',
      category: 'conference',
      startsAt: new Date(Date.now() + 86_400_000).toISOString(),
      ticketPrice: 500,
      seatsAvailable: 100,
    });

    const response = await request(app).get('/api/events');

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0].name).toBe('Public Tech Conference');
  });

  it('still requires authentication to access personal bookings', async () => {
    const response = await request(app).get('/api/bookings/me');

    expect(response.status).toBe(401);
  });
});
