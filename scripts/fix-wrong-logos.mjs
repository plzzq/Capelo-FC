import pkg from 'pg';
const { Pool } = pkg;
const pool = new Pool({
  connectionString: 'postgresql://neondb_owner:npg_Od3DuG1MzIJy@ep-hidden-wildflower-b6j2bjw4-pooler.c-2.sa-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require',
  ssl: { rejectUnauthorized: false }
});
const c = await pool.connect();

// Correct logos - verified API-Football IDs
const fixes = [
  { name: 'Santos',      newExt: '123',  logo: 'https://media.api-sports.io/football/teams/123.png' },
  { name: 'Coritiba',    newExt: '138',  logo: 'https://media.api-sports.io/football/teams/138.png' },
  { name: 'Chapecoense', newExt: '1037', logo: 'https://media.api-sports.io/football/teams/1037.png' },
  { name: 'Remo',        newExt: '1053', logo: 'https://media.api-sports.io/football/teams/1053.png' },
  { name: 'Mirassol',    newExt: '7085', logo: 'https://media.api-sports.io/football/teams/7085.png' },
];

for (const fix of fixes) {
  const r = await c.query(
    'UPDATE clubs SET external_id=$1, logo_url=$2 WHERE LOWER(name) LIKE LOWER($3) RETURNING name, logo_url',
    [fix.newExt, fix.logo, `%${fix.name}%`]
  );
  if (r.rows.length > 0) {
    console.log(`✅ ${r.rows[0].name} -> teams/${fix.newExt}.png`);
  } else {
    console.log(`❌ Not found: ${fix.name}`);
  }
}

c.release();
await pool.end();
