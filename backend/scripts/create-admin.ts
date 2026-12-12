
import bcrypt from 'bcryptjs';
import { createDatabase } from '../src/database.js';

const name = process.env.ADMIN_NAME?.trim();
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;

if (!name || !email || !password) {
  console.error('Missing admin details.');
  console.error('Set ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD first.');
  process.exit(1);
}

if (password.length < 8) {
  console.error('Admin password must be at least 8 characters.');
  process.exit(1);
}

const db = createDatabase();

try {
  const passwordHash = await bcrypt.hash(password, 12);

  db.prepare(`
    INSERT INTO users (name, email, password_hash, role)
    VALUES (?, ?, ?, 'admin')
    ON CONFLICT(email) DO UPDATE SET
      name = excluded.name,
      password_hash = excluded.password_hash,
      role = 'admin'
  `).run(name, email, passwordHash);

  console.log(`Admin account created or updated for ${email}`);
} catch (error) {
  console.error('Failed to create admin account:', error);
  process.exitCode = 1;
} finally {
  db.close();
}
