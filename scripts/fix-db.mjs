import pkg from 'pg';
const { Pool } = pkg;

const p = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});
const c = await p.connect();

// 1. Update Santos logo
const r1 = await c.query(
  "UPDATE clubs SET logo_url='/images/clubs/santos.png' WHERE LOWER(name) LIKE '%santos%' RETURNING id,name,logo_url"
);
console.log('Santos logo updated:', JSON.stringify(r1.rows));

// 2. Query positions
const r2 = await c.query(
  "SELECT position, COUNT(*) as cnt FROM players WHERE is_demo=false GROUP BY position ORDER BY cnt DESC"
);
console.log('Positions:', JSON.stringify(r2.rows));

c.release();
await p.end();
