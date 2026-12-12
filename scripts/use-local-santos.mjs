import pkg from 'pg';
const { Pool } = pkg;
const pool = new Pool({
  connectionString: 'postgresql://neondb_owner:npg_Od3DuG1MzIJy@ep-hidden-wildflower-b6j2bjw4-pooler.c-2.sa-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require',
  ssl: { rejectUnauthorized: false }
});
const c = await pool.connect();

// Use local file served by Next.js from public/images/clubs/
const r = await c.query(
  "UPDATE clubs SET logo_url='/images/clubs/santos.png' WHERE LOWER(name) LIKE '%santos%' RETURNING name, logo_url"
);
console.log('Updated:', r.rows);

c.release();
await pool.end();
