import pkg from 'pg';
const { Pool } = pkg;
const pool = new Pool({
  connectionString: 'postgresql://neondb_owner:npg_Od3DuG1MzIJy@ep-hidden-wildflower-b6j2bjw4-pooler.c-2.sa-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require',
  ssl: { rejectUnauthorized: false }
});
const c = await pool.connect();

// Check position distribution
const { rows } = await c.query(`
  SELECT position, COUNT(*) as total 
  FROM players WHERE is_demo=false 
  GROUP BY position ORDER BY total DESC
`);
console.log('Position distribution:');
for (const r of rows) console.log(`  ${r.position}: ${r.total}`);

// Check how many ZAG per club (should be ~4-6 per club if LAT included)
const { rows: perClub } = await c.query(`
  SELECT c.name, p.position, COUNT(*) as total
  FROM players p JOIN clubs c ON p.club_id = c.id
  WHERE p.is_demo=false AND c.league_id=71
  GROUP BY c.name, p.position
  ORDER BY c.name, p.position
  LIMIT 40
`);
console.log('\nSample per club:');
for (const r of perClub) console.log(`  ${r.name}: ${r.position}=${r.total}`);

c.release();
await pool.end();
