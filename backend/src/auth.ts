import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { AppDatabase } from './database.js';

const secret = process.env.JWT_SECRET ?? 'development-only-change-this-secret';
if (process.env.NODE_ENV === 'production' && secret === 'development-only-change-this-secret') {
  throw new Error('JWT_SECRET must be configured in production.');
}
export interface AuthUser { id:number; name:string; email:string; role:'user'|'admin' }
export class AuthService {
  constructor(private readonly db:AppDatabase){}
  async register(name:string,email:string,password:string):Promise<{user:AuthUser;token:string}>{
    if(!name.trim()||!/^\S+@\S+\.\S+$/.test(email))throw new Error('A valid name and email are required.');
    if(password.length<8)throw new Error('Password must be at least 8 characters long.');
    const hash=await bcrypt.hash(password,12);
    try{const result=this.db.prepare('INSERT INTO users(name,email,password_hash) VALUES(?,?,?)').run(name.trim(),email.trim().toLowerCase(),hash);return this.issue(Number(result.lastInsertRowid));}
    catch(error){if(error instanceof Error&&/UNIQUE constraint failed: users.email/i.test(error.message))throw new Error('An account with this email already exists.');throw error;}
  }
  async login(email:string,password:string):Promise<{user:AuthUser;token:string}>{
    const row=this.db.prepare('SELECT id,password_hash FROM users WHERE email=? COLLATE NOCASE').get(email) as {id:number;password_hash:string}|undefined;
    if(!row||!(await bcrypt.compare(password,row.password_hash)))throw new Error('Invalid email or password.');return this.issue(row.id);
  }
  verify(token:string):AuthUser{
    const payload=jwt.verify(token,secret) as AuthUser;
    const user=this.db.prepare('SELECT id,name,email,role FROM users WHERE id=?').get(payload.id) as AuthUser|undefined;
    if(!user)throw new Error('User account no longer exists.');return user;
  }
  private issue(id:number):{user:AuthUser;token:string}{
    const user=this.db.prepare('SELECT id,name,email,role FROM users WHERE id=?').get(id) as AuthUser;
    return {user,token:jwt.sign(user,secret,{expiresIn:'12h'})};
  }
}
