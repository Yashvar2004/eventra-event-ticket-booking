import type { AppDatabase } from '../database.js';
export interface EventInput { code: string; name: string; venue: string; category: string; startsAt: string; ticketPrice: number; seatsAvailable: number }
export interface EventRecord extends EventInput { id: number; createdAt?: string }
export type EventPatch = Partial<EventInput>;
export class EventService {
  constructor(private readonly db: AppDatabase) {}
  create(input: EventInput): number {
    this.validate(input);
    try { return Number(this.db.prepare('INSERT INTO events (code,name,venue,category,starts_at,ticket_price,seats_available) VALUES (@code,@name,@venue,@category,@startsAt,@ticketPrice,@seatsAvailable)').run(input).lastInsertRowid); }
    catch (error) { if (error instanceof Error && /UNIQUE constraint failed: events.code/i.test(error.message)) throw new Error('Event code already exists. Please use a unique event code.'); throw error; }
  }
  update(id: number, patch: EventPatch): EventRecord {
    const next = { ...this.getById(id), ...patch }; this.validate(next);
    try { this.db.prepare('UPDATE events SET code=@code,name=@name,venue=@venue,category=@category,starts_at=@startsAt,ticket_price=@ticketPrice,seats_available=@seatsAvailable WHERE id=@id').run({ code:next.code, name:next.name, venue:next.venue, category:next.category, startsAt:next.startsAt, ticketPrice:next.ticketPrice, seatsAvailable:next.seatsAvailable, id }); }
    catch (error) { if (error instanceof Error && /UNIQUE constraint failed: events.code/i.test(error.message)) throw new Error('Event code already exists. Please use a unique event code.'); throw error; }
    return this.getById(id);
  }
  delete(id: number): void {
    this.getById(id);
    const active = this.db.prepare("SELECT COUNT(*) AS count FROM bookings WHERE event_id=? AND status='confirmed'").get(id) as { count: number };
    if (active.count) throw new Error('Cannot delete an event with confirmed bookings.');
    this.db.prepare('DELETE FROM events WHERE id=?').run(id);
  }
  getById(id: number): EventRecord {
    const row = this.db.prepare('SELECT * FROM events WHERE id=?').get(id) as Record<string, unknown> | undefined;
    if (!row) throw new Error('Event not found.'); return this.map(row);
  }
  listUpcoming(now = new Date().toISOString()): EventRecord[] {
    return (this.db.prepare('SELECT * FROM events WHERE starts_at>? ORDER BY starts_at').all(now) as Record<string, unknown>[]).map(r => this.map(r));
  }
  addSeats(id: number, seats: number): EventRecord {
    if (!Number.isSafeInteger(seats) || seats < 1) throw new Error('Seats must be a whole number of at least 1.');
    this.getById(id); this.db.prepare('UPDATE events SET seats_available=seats_available+? WHERE id=?').run(seats,id); return this.getById(id);
  }
  search(f: {q?:string;category?:string;from?:string;to?:string;minPrice?:number;maxPrice?:number}): EventRecord[] {
    const where=['starts_at>@now']; const p: Record<string,string|number>={now:new Date().toISOString()};
    if(f.q){where.push('(name LIKE @q OR venue LIKE @q OR code LIKE @q)');p.q=`%${f.q}%`;}
    if(f.category){where.push('category=@category');p.category=f.category;}
    if(f.from){where.push('starts_at>=@from');p.from=f.from;}
    if(f.to){where.push('starts_at<=@to');p.to=f.to;}
    if(f.minPrice!==undefined){where.push('ticket_price>=@minPrice');p.minPrice=f.minPrice;}
    if(f.maxPrice!==undefined){where.push('ticket_price<=@maxPrice');p.maxPrice=f.maxPrice;}
    return (this.db.prepare(`SELECT * FROM events WHERE ${where.join(' AND ')} ORDER BY starts_at`).all(p) as Record<string,unknown>[]).map(r=>this.map(r));
  }
  private validate(e: EventInput): void {
    if(!e.code?.trim()||!e.name?.trim()||!e.venue?.trim()||!e.category?.trim()) throw new Error('Event code, name, venue, and category are required.');
    if(!Number.isFinite(Date.parse(e.startsAt))) throw new Error('A valid event date and time is required.');
    if(!Number.isFinite(e.ticketPrice)||e.ticketPrice<0) throw new Error('Ticket price must be zero or greater.');
    if(!Number.isSafeInteger(e.seatsAvailable)||e.seatsAvailable<0) throw new Error('Available seats must be a whole number of zero or greater.');
  }
  private map(r:Record<string,unknown>):EventRecord{return {id:Number(r.id),code:String(r.code),name:String(r.name),venue:String(r.venue),category:String(r.category),startsAt:String(r.starts_at),ticketPrice:Number(r.ticket_price),seatsAvailable:Number(r.seats_available),createdAt:String(r.created_at)};}
}
