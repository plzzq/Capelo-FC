import pkg from 'pg';
const { Pool } = pkg;
const pool = new Pool({
  connectionString: 'postgresql://neondb_owner:npg_Od3DuG1MzIJy@ep-hidden-wildflower-b6j2bjw4-pooler.c-2.sa-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require',
  ssl: { rejectUnauthorized: false }
});
const c = await pool.connect();

const LOCAL_LOGOS = [
  { match: 'Santos',      file: '/images/clubs/Santos.png' },
  { match: 'Coritiba',    file: '/images/clubs/Coritiba.png' },
  { match: 'Remo',        file: '/images/clubs/Remo.png' },
  { match: 'Chapecoense', file: '/images/clubs/Chapecoense.png' },
  { match: 'Mirassol',    file: '/images/clubs/Mirassol.png' },
];

for (const club of LOCAL_LOGOS) {
  const r = await c.query(
    'UPDATE clubs SET logo_url=$1 WHERE LOWER(name) LIKE LOWER($2) RETURNING name',
    [club.file, `%${club.match}%`]
  );
  if (r.rows.length > 0) console.log(`✅ ${r.rows[0].name} -> ${club.file}`);
  else console.log(`❌ Not found: ${club.match}`);
}

c.release();
await pool.end();
