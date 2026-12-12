
import express, {
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import cors from 'cors';
import { z } from 'zod';

import type { AppDatabase } from './database.js';
import { AuthService, type AuthUser } from './auth.js';
import { EventService } from './services/event.service.js';
import { BookingService } from './services/booking.service.js';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const eventSchema = z.object({
  code: z.string().trim().min(1),
  name: z.string().trim().min(1),
  venue: z.string().trim().min(1),
  category: z.string().trim().min(1),
  startsAt: z.string().datetime({ offset: true }),
  ticketPrice: z.number().finite().nonnegative(),
  seatsAvailable: z.number().int().nonnegative(),
});

const asyncRoute =
  (fn: (req: Request, res: Response) => unknown) =>
  (req: Request, res: Response, next: NextFunction) =>
    Promise.resolve(fn(req, res)).catch(next);

export function createApp(db: AppDatabase) {
  const app = express();

  const auth = new AuthService(db);
  const events = new EventService(db);
  const bookings = new BookingService(db);

  app.use(cors());
  app.use(express.json());

  // Authentication middleware
  const authenticate = (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const header = req.headers.authorization;

      if (!header?.startsWith('Bearer ')) {
        return res.status(401).json({
          error: 'Authentication required.',
        });
      }

      req.user = auth.verify(header.slice(7));
      next();
    } catch {
      return res.status(401).json({
        error: 'Invalid or expired token.',
      });
    }
  };

  // Admin authorization middleware
  const admin = (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    if (req.user?.role !== 'admin') {
      return res.status(403).json({
        error: 'Admin access required.',
      });
    }

    next();
  };

  // -----------------------------------------
  // AUTHENTICATION ROUTES
  // -----------------------------------------

  app.post(
    '/api/auth/register',
    asyncRoute(async (req, res) => {
      const schema = z.object({
        name: z.string().min(1),
        email: z.string().email(),
        password: z.string().min(8),
      });

      const body = schema.parse(req.body);

      const result = await auth.register(
        body.name,
        body.email,
        body.password,
      );

      res.status(201).json(result);
    }),
  );

  app.post(
    '/api/auth/login',
    asyncRoute(async (req, res) => {
      const schema = z.object({
        email: z.string().email(),
        password: z.string().min(1),
      });

      const body = schema.parse(req.body);

      const result = await auth.login(
        body.email,
        body.password,
      );

      res.json(result);
    }),
  );

  // -----------------------------------------
  // PUBLIC EVENT DISCOVERY ROUTES
  // No login required
  // -----------------------------------------

  app.get('/api/events', (_req, res) => {
    res.json(events.listUpcoming());
  });

  app.get('/api/events/search', (req, res) => {
    const result = events.search({
      q: String(req.query.q ?? '') || undefined,
      category: String(req.query.category ?? '') || undefined,
      from: String(req.query.from ?? '') || undefined,
      to: String(req.query.to ?? '') || undefined,

      minPrice:
        req.query.minPrice === undefined
          ? undefined
          : Number(req.query.minPrice),

      maxPrice:
        req.query.maxPrice === undefined
          ? undefined
          : Number(req.query.maxPrice),
    });

    res.json(result);
  });

  // -----------------------------------------
  // ADMIN EVENT MANAGEMENT ROUTES
  // Admin login required
  // -----------------------------------------

  app.post(
    '/api/events',
    authenticate,
    admin,
    asyncRoute(async (req, res) => {
      const body = eventSchema.parse(req.body);

      const eventId = events.create(body);

      res.status(201).json(events.getById(eventId));
    }),
  );

  app.put(
    '/api/events/:id',
    authenticate,
    admin,
    asyncRoute(async (req, res) => {
      const body = eventSchema.partial().parse(req.body);

      const updated = events.update(
        Number(req.params.id),
        body,
      );

      res.json(updated);
    }),
  );

  app.delete(
    '/api/events/:id',
    authenticate,
    admin,
    (req, res) => {
      events.delete(Number(req.params.id));

      res.status(204).send();
    },
  );

  app.post(
    '/api/events/:id/add-seats',
    authenticate,
    admin,
    (req, res) => {
      const body = z.object({
        seats: z.number().int().positive(),
      }).parse(req.body);

      const updated = events.addSeats(
        Number(req.params.id),
        body.seats,
      );

      res.json(updated);
    },
  );

  // -----------------------------------------
  // USER BOOKING ROUTES
  // Login required
  // -----------------------------------------

  app.post(
    '/api/events/:id/book',
    authenticate,
    asyncRoute(async (req, res) => {
      const body = z.object({
        tickets: z.number().int().min(1),
      }).parse(req.body);

      const booking = bookings.book(
        req.user!.id,
        Number(req.params.id),
        body.tickets,
      );

      res.status(201).json(booking);
    }),
  );

  app.get(
    '/api/bookings/me',
    authenticate,
    (req, res) => {
      res.json(bookings.listForUser(req.user!.id));
    },
  );

  app.post(
    '/api/bookings/:id/cancel',
    authenticate,
    (req, res) => {
      const booking = bookings.cancel(
        req.user!.id,
        Number(req.params.id),
      );

      res.json(booking);
    },
  );

  // -----------------------------------------
  // CENTRAL ERROR HANDLER
  // -----------------------------------------

  app.use((
    error: unknown,
    _req: Request,
    res: Response,
    _next: NextFunction,
  ) => {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: 'Validation failed.',
        details: error.issues,
      });
    }

    const message =
      error instanceof Error
        ? error.message
        : 'Unexpected server error.';

    const status =
      /not found/i.test(message)
        ? 404
        : /already exists|unique event code/i.test(message)
          ? 409
          : 400;

    res.status(status).json({
      error: message,
    });
  });

  return app;
}
