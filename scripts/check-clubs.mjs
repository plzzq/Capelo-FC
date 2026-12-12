import pkg from 'pg';
const { Pool } = pkg;
const pool = new Pool({
  connectionString: 'postgresql://neondb_owner:npg_Od3DuG1MzIJy@ep-hidden-wildflower-b6j2bjw4-pooler.c-2.sa-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require',
  ssl: { rejectUnauthorized: false }
});
const c = await pool.connect();
const r = await c.query('SELECT name, short_name, logo_url, is_demo, external_id FROM clubs ORDER BY name');
for (const row of r.rows) {
  const hasLogo = row.logo_url ? '✅' : '❌';
  console.log(`${hasLogo} ${row.name} (${row.short_name}) demo=${row.is_demo} ext=${row.external_id}`);
}
c.release();
await pool.end();
