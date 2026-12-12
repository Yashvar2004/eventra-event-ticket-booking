
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  CalendarDays,
  Clock3,
  MapPin,
  Search,
  Ticket,
  LogOut,
  Sparkles,
  SlidersHorizontal,
  BookmarkCheck,
} from 'lucide-react';

type EventItem = {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPrice: number;
  seatsAvailable: number;
};

type Booking = {
  id: number;
  eventId: number;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: 'confirmed' | 'cancelled';
};

const API =
  import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api';

const art = [
  'from-violet-600/70 via-fuchsia-500/30 to-orange-400/50',
  'from-cyan-500/60 via-blue-600/30 to-violet-500/50',
  'from-rose-500/60 via-orange-400/30 to-amber-300/40',
  'from-emerald-500/50 via-teal-500/30 to-cyan-400/40',
];

export default function App() {
  const [token, setToken] = useState(
    localStorage.getItem('token') ?? '',
  );

  const [user, setUser] = useState(
    localStorage.getItem('user') ?? '',
  );

  const [role, setRole] = useState(
    localStorage.getItem('role') ?? 'user',
  );

  const [draft, setDraft] = useState({
    code: '',
    name: '',
    venue: '',
    category: 'concert',
    startsAt: '',
    ticketPrice: '',
    seatsAvailable: '',
  });

  const [events, setEvents] = useState<EventItem[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');

  const [tab, setTab] = useState<'discover' | 'bookings'>(
    'discover',
  );

  const [authMode, setAuthMode] = useState<'login' | 'register'>(
    'login',
  );

  const [authOpen, setAuthOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const headers = useMemo(
    () => ({
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    }),
    [token],
  );

  // Common API request helper
  async function request(path: string, init: RequestInit = {}) {
    const response = await fetch(`${API}${path}`, {
      ...init,
      headers: {
        ...headers,
        ...init.headers,
      },
    });

    const body =
      response.status === 204 ? null : await response.json();

    if (!response.ok) {
      throw new Error(body?.error ?? 'Something went wrong');
    }

    return body;
  }

  // Load public events for everyone.
  // Load personal bookings only for authenticated users.
  async function refresh() {
    try {
      const eventData = await request('/events');
      setEvents(eventData);
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : 'Unable to load events',
      );
    }

    if (!token) {
      setBookings([]);
      return;
    }

    try {
      const bookingData = await request('/bookings/me');
      setBookings(bookingData);
    } catch (error) {
      setBookings([]);

      setNotice(
        error instanceof Error
          ? error.message
          : 'Unable to load bookings',
      );
    }
  }

  // Refresh whenever the authentication token changes.
  useEffect(() => {
    void refresh();
  }, [token]);

  // Client-side event filters.
  const filtered = events.filter(
    (event) =>
      (category === 'all' || event.category === category) &&
      `${event.name} ${event.venue} ${event.category}`
        .toLowerCase()
        .includes(query.toLowerCase()) &&
      (!dateFrom ||
        event.startsAt >= new Date(dateFrom).toISOString()) &&
      (!dateTo ||
        event.startsAt <=
          new Date(dateTo + 'T23:59:59').toISOString()) &&
      (minPrice === '' ||
        event.ticketPrice >= Number(minPrice)) &&
      (maxPrice === '' ||
        event.ticketPrice <= Number(maxPrice)),
  );

  // Register or login.
  async function submitAuth(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);

    try {
      const result = await request(`/auth/${authMode}`, {
        method: 'POST',
        body: JSON.stringify(
          authMode === 'register'
            ? { name, email, password }
            : { email, password },
        ),
      });

      localStorage.setItem('token', result.token);
      localStorage.setItem('user', result.user.name);
      localStorage.setItem('role', result.user.role);

      setToken(result.token);
      setUser(result.user.name);
      setRole(result.user.role);

      setAuthOpen(false);

      setNotice(
        `Welcome${authMode === 'register' ? ' aboard' : ' back'}, ${result.user.name}!`,
      );
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : 'Authentication failed',
      );
    } finally {
      setBusy(false);
    }
  }

  // Book tickets. Login is required.
  async function book(event: EventItem) {
    if (!token) {
      setAuthMode('login');
      setAuthOpen(true);
      return;
    }

    const raw = window.prompt(
      `How many tickets for ${event.name}?`,
      '1',
    );

    if (raw === null) return;

    const tickets = Number(raw);

    try {
      await request(`/events/${event.id}/book`, {
        method: 'POST',
        body: JSON.stringify({ tickets }),
      });

      setNotice('Your tickets are confirmed. See you there!');

      await refresh();
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : 'Booking failed',
      );
    }
  }

  // Cancel a booking.
  async function cancel(id: number) {
    try {
      await request(`/bookings/${id}/cancel`, {
        method: 'POST',
      });

      setNotice('Booking cancelled and seats returned.');

      await refresh();
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : 'Cancellation failed',
      );
    }
  }

  // Admin: create an event.
  async function createEvent(e: React.FormEvent) {
    e.preventDefault();

    try {
      await request('/events', {
        method: 'POST',
        body: JSON.stringify({
          ...draft,
          startsAt: new Date(draft.startsAt).toISOString(),
          ticketPrice: Number(draft.ticketPrice),
          seatsAvailable: Number(draft.seatsAvailable),
        }),
      });

      setNotice('Event created successfully.');

      setDraft({
        code: '',
        name: '',
        venue: '',
        category: 'concert',
        startsAt: '',
        ticketPrice: '',
        seatsAvailable: '',
      });

      await refresh();
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : 'Could not create event',
      );
    }
  }

  // Admin: edit an event.
  async function editEvent(event: EventItem) {
    const name = window.prompt(
      'Update event name',
      event.name,
    );

    if (!name || name === event.name) return;

    try {
      await request(`/events/${event.id}`, {
        method: 'PUT',
        body: JSON.stringify({ name }),
      });

      setNotice('Event updated.');

      await refresh();
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : 'Could not update event',
      );
    }
  }

  // Admin: delete an event.
  async function removeEvent(id: number) {
    if (!window.confirm('Delete this event?')) return;

    try {
      await request(`/events/${id}`, {
        method: 'DELETE',
      });

      setNotice('Event deleted.');

      await refresh();
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : 'Could not delete event',
      );
    }
  }

  // Admin: add seats.
  async function addSeats(id: number) {
    const raw = window.prompt(
      'How many seats should be added?',
      '50',
    );

    if (raw === null || raw.trim() === '') return;

    const seats = Number(raw);

    if (!Number.isSafeInteger(seats) || seats < 1) {
      setNotice('Please enter a valid whole number of seats.');
      return;
    }

    try {
      await request(`/events/${id}/add-seats`, {
        method: 'POST',
        body: JSON.stringify({ seats }),
      });

      setNotice('Seats added.');

      await refresh();
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : 'Could not add seats',
      );
    }
  }

  // Logout.
  function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('role');

    setToken('');
    setUser('');
    setRole('user');
    setBookings([]);

    setTab('discover');
    setNotice('You have been signed out.');
  }

  return (
    <div className="min-h-screen bg-ink text-white">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-ink/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
          <button
            onClick={() => setTab('discover')}
            className="flex items-center gap-2 text-xl font-black tracking-tight"
          >
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-violet-400 to-fuchsia-500 shadow-glow">
              <Ticket size={19} />
            </span>
            eventra
            <span className="text-violet-300">.</span>
          </button>

          <nav className="hidden items-center gap-8 text-sm text-slate-400 md:flex">
            <button
              onClick={() => setTab('discover')}
              className={
                tab === 'discover'
                  ? 'text-white'
                  : 'hover:text-white'
              }
            >
              Discover
            </button>

            <button
              onClick={() => setTab('bookings')}
              className={
                tab === 'bookings'
                  ? 'text-white'
                  : 'hover:text-white'
              }
            >
              My bookings
            </button>
          </nav>

          <div className="flex items-center gap-3">
            {token ? (
              <>
                <span className="hidden text-sm text-slate-300 sm:block">
                  Hi, {user}
                </span>

                <button
                  onClick={logout}
                  className="rounded-full border border-white/10 p-2 text-slate-300 hover:bg-white/10"
                  title="Sign out"
                >
                  <LogOut size={17} />
                </button>
              </>
            ) : (
              <button
                onClick={() => {
                  setAuthMode('login');
                  setAuthOpen(true);
                }}
                className="rounded-full bg-white px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-violet-100"
              >
                Sign in
                <ArrowUpRight
                  className="ml-1 inline"
                  size={15}
                />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 pb-20">
        <section className="relative overflow-hidden py-16 md:py-24">
          <div className="pointer-events-none absolute -right-20 -top-28 h-96 w-96 rounded-full bg-violet-600/20 blur-[100px]" />

          <div className="pointer-events-none absolute bottom-0 left-1/3 h-56 w-56 rounded-full bg-fuchsia-500/10 blur-[90px]" />

          <div className="relative max-w-3xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-violet-300/20 bg-violet-300/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-violet-200">
              <Sparkles size={14} />
              YOUR NEXT GREAT MEMORY STARTS HERE
            </div>

            <h1 className="text-5xl font-black leading-[1.04] tracking-tight sm:text-7xl">
              Find your next
              <br />
              <span className="bg-gradient-to-r from-violet-300 via-fuchsia-300 to-orange-200 bg-clip-text text-transparent">
                live moment.
              </span>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-7 text-slate-400 md:text-lg">
              From front-row energy to ideas that move you.
              Discover experiences worth showing up for.
            </p>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <div className="flex flex-1 items-center gap-3 rounded-2xl border border-white/10 bg-panel px-4 py-4">
                <Search className="text-slate-500" size={19} />

                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search events, venues, experiences..."
                  className="w-full bg-transparent text-sm outline-none placeholder:text-slate-500"
                />
              </div>

              <button
                onClick={() =>
                  document
                    .getElementById('events')
                    ?.scrollIntoView({ behavior: 'smooth' })
                }
                className="rounded-2xl bg-violet-400 px-7 py-4 text-sm font-extrabold text-slate-950 transition hover:bg-violet-300"
              >
                Explore events
                <ArrowUpRight
                  className="ml-2 inline"
                  size={17}
                />
              </button>
            </div>
          </div>
        </section>

        {notice && (
          <div className="mb-5 flex items-center justify-between rounded-xl border border-violet-300/20 bg-violet-300/10 px-4 py-3 text-sm text-violet-100">
            {notice}

            <button
              onClick={() => setNotice('')}
              className="ml-3 text-violet-300"
            >
              ✕
            </button>
          </div>
        )}

        <section id="events" className="scroll-mt-24">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[.25em] text-violet-300">
                THE LINEUP
              </p>

              <h2 className="text-3xl font-extrabold tracking-tight">
                {tab === 'discover'
                  ? 'Upcoming events'
                  : 'Your bookings'}

                <span className="ml-2 text-violet-300">.</span>
              </h2>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-panel p-1">
              <button
                onClick={() => setTab('discover')}
                className={`rounded-lg px-4 py-2 text-xs font-bold ${
                  tab === 'discover'
                    ? 'bg-white text-slate-950'
                    : 'text-slate-400'
                }`}
              >
                Discover
              </button>

              <button
                onClick={() => setTab('bookings')}
                className={`rounded-lg px-4 py-2 text-xs font-bold ${
                  tab === 'bookings'
                    ? 'bg-white text-slate-950'
                    : 'text-slate-400'
                }`}
              >
                My bookings
              </button>
            </div>
          </div>

          {tab === 'discover' ? (
            <>
              <div className="mb-7 flex flex-wrap items-center gap-2">
                <SlidersHorizontal
                  size={16}
                  className="mr-1 text-slate-500"
                />

                {[
                  'all',
                  'concert',
                  'conference',
                  'sports',
                  'theatre',
                ].map((c) => (
                  <button
                    key={c}
                    onClick={() => setCategory(c)}
                    className={`rounded-full border px-4 py-2 text-xs font-semibold capitalize transition ${
                      category === c
                        ? 'border-violet-300 bg-violet-300 text-slate-950'
                        : 'border-white/10 text-slate-400 hover:border-white/30 hover:text-white'
                    }`}
                  >
                    {c}
                  </button>
                ))}

                <input
                  aria-label="From date"
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="rounded-full border border-white/10 bg-panel px-3 py-2 text-xs text-slate-300"
                />

                <input
                  aria-label="To date"
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="rounded-full border border-white/10 bg-panel px-3 py-2 text-xs text-slate-300"
                />

                <input
                  aria-label="Minimum ticket price"
                  type="number"
                  min="0"
                  placeholder="Min ₹"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  className="w-20 rounded-full border border-white/10 bg-panel px-3 py-2 text-xs"
                />

                <input
                  aria-label="Maximum ticket price"
                  type="number"
                  min="0"
                  placeholder="Max ₹"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  className="w-20 rounded-full border border-white/10 bg-panel px-3 py-2 text-xs"
                />
              </div>

              {filtered.length === 0 ? (
                <div className="rounded-3xl border border-white/10 bg-panel p-12 text-center text-slate-400">
                  <Ticket
                    className="mx-auto mb-4 text-violet-300"
                    size={30}
                  />

                  <h3 className="text-xl font-bold text-white">
                    No events available right now
                  </h3>

                  <p className="mt-2 text-sm text-slate-400">
                    Try another search or category. New experiences
                    will appear here when events are added.
                  </p>

                  {!token && (
                    <button
                      onClick={() => {
                        setAuthMode('register');
                        setAuthOpen(true);
                      }}
                      className="mt-5 rounded-full bg-violet-400 px-6 py-3 text-sm font-bold text-slate-950"
                    >
                      Create an account
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {filtered.map((event, i) => (
                    <article
                      key={event.id}
                      className="group overflow-hidden rounded-3xl border border-white/10 bg-panel transition hover:-translate-y-1 hover:border-violet-300/40"
                    >
                      <div
                        className={`relative flex h-48 items-end overflow-hidden bg-gradient-to-br ${
                          art[i % art.length]
                        } p-5`}
                      >
                        <div
                          className="absolute inset-0 opacity-30"
                          style={{
                            backgroundImage:
                              'radial-gradient(circle at 20% 20%, white 0, transparent 30%),radial-gradient(circle at 80% 70%, white 0, transparent 25%)',
                          }}
                        />

                        <span className="relative rounded-full border border-white/30 bg-black/20 px-3 py-1 text-xs font-bold capitalize backdrop-blur">
                          {event.category}
                        </span>

                        <span className="absolute right-5 top-5 rounded-full bg-black/20 px-3 py-1.5 text-xs font-semibold backdrop-blur">
                          {event.seatsAvailable} seats left
                        </span>
                      </div>

                      <div className="p-5">
                        <h3 className="text-xl font-extrabold">
                          {event.name}
                        </h3>

                        <div className="mt-4 space-y-2 text-sm text-slate-400">
                          <p className="flex items-center gap-2">
                            <MapPin
                              size={15}
                              className="text-violet-300"
                            />
                            {event.venue}
                          </p>

                          <p className="flex items-center gap-2">
                            <CalendarDays
                              size={15}
                              className="text-violet-300"
                            />
                            {new Date(
                              event.startsAt,
                            ).toLocaleDateString(undefined, {
                              dateStyle: 'medium',
                            })}
                          </p>

                          <p className="flex items-center gap-2">
                            <Clock3
                              size={15}
                              className="text-violet-300"
                            />
                            {new Date(
                              event.startsAt,
                            ).toLocaleTimeString(undefined, {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                        </div>

                        <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4">
                          <div>
                            <span className="text-xs text-slate-500">
                              Starting at
                            </span>

                            <p className="text-xl font-black">
                              ₹
                              {event.ticketPrice.toLocaleString(
                                'en-IN',
                              )}
                            </p>
                          </div>

                          <button
                            disabled={
                              event.seatsAvailable === 0 ||
                              Date.parse(event.startsAt) <= Date.now()
                            }
                            onClick={() => void book(event)}
                            className="rounded-xl bg-white px-4 py-3 text-xs font-extrabold text-slate-950 transition hover:bg-violet-200 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            {event.seatsAvailable === 0
                              ? 'Sold out'
                              : Date.parse(event.startsAt) <= Date.now()
                                ? 'Started'
                                : 'Book tickets'}

                            <ArrowUpRight
                              className="ml-1 inline"
                              size={14}
                            />
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3">
              {!token ? (
                <div className="rounded-3xl border border-white/10 bg-panel p-10 text-center text-slate-400">
                  <p>Sign in to see your bookings.</p>

                  <button
                    onClick={() => {
                      setAuthMode('login');
                      setAuthOpen(true);
                    }}
                    className="mt-5 rounded-full bg-violet-400 px-6 py-3 text-sm font-bold text-slate-950"
                  >
                    Sign in
                  </button>
                </div>
              ) : bookings.length === 0 ? (
                <div className="rounded-3xl border border-white/10 bg-panel p-12 text-center">
                  <BookmarkCheck
                    className="mx-auto mb-3 text-violet-300"
                    size={28}
                  />

                  <p className="font-bold">No bookings yet</p>

                  <p className="mt-1 text-sm text-slate-400">
                    Your next great memory is one ticket away.
                  </p>

                  <button
                    onClick={() => setTab('discover')}
                    className="mt-5 rounded-full bg-violet-400 px-6 py-3 text-sm font-bold text-slate-950"
                  >
                    Discover events
                  </button>
                </div>
              ) : (
                bookings.map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-panel p-5"
                  >
                    <div>
                      <p className="font-bold">
                        Booking #{b.id} · Event #{b.eventId}
                      </p>

                      <p className="mt-1 text-sm text-slate-400">
                        {b.tickets} ticket(s) · ₹
                        {b.totalPrice.toLocaleString('en-IN')} ·{' '}
                        {new Date(b.bookedAt).toLocaleString()}
                      </p>

                      <span
                        className={`mt-2 inline-block rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ${
                          b.status === 'confirmed'
                            ? 'bg-emerald-300/10 text-emerald-300'
                            : 'bg-slate-700 text-slate-300'
                        }`}
                      >
                        {b.status}
                      </span>
                    </div>

                    {b.status === 'confirmed' && (
                      <button
                        onClick={() => void cancel(b.id)}
                        className="rounded-xl border border-rose-300/20 px-4 py-2.5 text-xs font-bold text-rose-300 hover:bg-rose-300/10"
                      >
                        Cancel booking
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </section>

        {/* ADMIN WORKSPACE */}
        {role === 'admin' && token && (
          <section className="mt-12 rounded-3xl border border-violet-300/20 bg-violet-300/5 p-6">
            <div className="mb-5">
              <p className="text-xs font-bold uppercase tracking-[.2em] text-violet-300">
                ADMIN WORKSPACE
              </p>

              <h2 className="mt-1 text-2xl font-black">
                Manage your events
              </h2>
            </div>

            <form
              onSubmit={createEvent}
              className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
            >
              <input
                required
                placeholder="Event code"
                value={draft.code}
                onChange={(e) =>
                  setDraft({ ...draft, code: e.target.value })
                }
                className="rounded-xl border border-white/10 bg-ink px-3 py-3 text-sm"
              />

              <input
                required
                placeholder="Event name"
                value={draft.name}
                onChange={(e) =>
                  setDraft({ ...draft, name: e.target.value })
                }
                className="rounded-xl border border-white/10 bg-ink px-3 py-3 text-sm"
              />

              <input
                required
                placeholder="Venue"
                value={draft.venue}
                onChange={(e) =>
                  setDraft({ ...draft, venue: e.target.value })
                }
                className="rounded-xl border border-white/10 bg-ink px-3 py-3 text-sm"
              />

              <select
                value={draft.category}
                onChange={(e) =>
                  setDraft({ ...draft, category: e.target.value })
                }
                className="rounded-xl border border-white/10 bg-ink px-3 py-3 text-sm"
              >
                <option value="concert">Concert</option>
                <option value="conference">Conference</option>
                <option value="sports">Sports</option>
                <option value="theatre">Theatre</option>
              </select>

              <input
                required
                type="datetime-local"
                value={draft.startsAt}
                onChange={(e) =>
                  setDraft({ ...draft, startsAt: e.target.value })
                }
                className="rounded-xl border border-white/10 bg-ink px-3 py-3 text-sm"
              />

              <input
                required
                type="number"
                min="0"
                step="0.01"
                placeholder="Ticket price (₹)"
                value={draft.ticketPrice}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    ticketPrice: e.target.value,
                  })
                }
                className="rounded-xl border border-white/10 bg-ink px-3 py-3 text-sm"
              />

              <input
                required
                type="number"
                min="0"
                step="1"
                placeholder="Available seats"
                value={draft.seatsAvailable}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    seatsAvailable: e.target.value,
                  })
                }
                className="rounded-xl border border-white/10 bg-ink px-3 py-3 text-sm"
              />

              <button
                type="submit"
                className="rounded-xl bg-violet-400 px-4 py-3 text-sm font-extrabold text-slate-950"
              >
                Create event
              </button>
            </form>

            <div className="mt-6 space-y-2">
              {events.map((event) => (
                <div
                  key={event.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-ink/70 px-4 py-3"
                >
                  <span className="text-sm font-semibold">
                    {event.name}{' '}
                    <span className="text-slate-500">
                      · {event.code}
                    </span>
                  </span>

                  <div className="flex gap-2">
                    <button
                      onClick={() => void editEvent(event)}
                      className="rounded-lg border border-white/15 px-3 py-2 text-xs font-bold"
                    >
                      Edit
                    </button>

                    <button
                      onClick={() => void addSeats(event.id)}
                      className="rounded-lg border border-white/15 px-3 py-2 text-xs font-bold"
                    >
                      Add seats
                    </button>

                    <button
                      onClick={() => void removeEvent(event.id)}
                      className="rounded-lg border border-rose-300/20 px-3 py-2 text-xs font-bold text-rose-300"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <footer className="mt-24 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-7 text-xs text-slate-500">
          <span>© 2026 Eventra. Make it a moment.</span>
          <span>Built for experiences that stay with you.</span>
        </footer>
      </main>

      {/* AUTHENTICATION MODAL */}
      {authOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setAuthOpen(false)}
        >
          <form
            onSubmit={submitAuth}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-white/10 bg-panel p-7 shadow-2xl"
          >
            <div className="mb-6 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-violet-300">
                  WELCOME TO EVENTRA
                </p>

                <h2 className="mt-2 text-2xl font-black">
                  {authMode === 'login'
                    ? 'Good to see you.'
                    : 'Join the experience.'}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setAuthOpen(false)}
                className="text-slate-400"
              >
                ✕
              </button>
            </div>

            <div className="mb-5 grid grid-cols-2 rounded-xl bg-ink p-1">
              <button
                type="button"
                onClick={() => setAuthMode('login')}
                className={`rounded-lg py-2 text-sm font-bold ${
                  authMode === 'login'
                    ? 'bg-white text-slate-950'
                    : 'text-slate-400'
                }`}
              >
                Sign in
              </button>

              <button
                type="button"
                onClick={() => setAuthMode('register')}
                className={`rounded-lg py-2 text-sm font-bold ${
                  authMode === 'register'
                    ? 'bg-white text-slate-950'
                    : 'text-slate-400'
                }`}
              >
                Create account
              </button>
            </div>

            {authMode === 'register' && (
              <label className="mb-4 block text-xs font-semibold text-slate-300">
                Full name

                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-white/10 bg-ink px-4 py-3 text-sm outline-none focus:border-violet-300"
                  placeholder="Your name"
                />
              </label>
            )}

            <label className="mb-4 block text-xs font-semibold text-slate-300">
              Email address

              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-2 w-full rounded-xl border border-white/10 bg-ink px-4 py-3 text-sm outline-none focus:border-violet-300"
                placeholder="you@example.com"
              />
            </label>

            <label className="mb-6 block text-xs font-semibold text-slate-300">
              Password

              <input
                required
                minLength={8}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-2 w-full rounded-xl border border-white/10 bg-ink px-4 py-3 text-sm outline-none focus:border-violet-300"
                placeholder="At least 8 characters"
              />
            </label>

            <button
              disabled={busy}
              className="w-full rounded-xl bg-violet-400 py-3.5 text-sm font-extrabold text-slate-950 hover:bg-violet-300 disabled:opacity-50"
            >
              {busy
                ? 'Please wait...'
                : authMode === 'login'
                  ? 'Sign in'
                  : 'Create account'}

              <ArrowUpRight
                className="ml-1 inline"
                size={16}
              />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
