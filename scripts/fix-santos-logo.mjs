import pkg from 'pg';
const { Pool } = pkg;
const pool = new Pool({
  connectionString: 'postgresql://neondb_owner:npg_Od3DuG1MzIJy@ep-hidden-wildflower-b6j2bjw4-pooler.c-2.sa-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require',
  ssl: { rejectUnauthorized: false }
});
const c = await pool.connect();

// All clubs with their correct API-Football IDs (verified)
const FIXES = [
  { name: 'Santos',      id: '123',  }, // Santos FC - correct logo black/white
  { name: 'Coritiba',    id: '138',  }, // Coritiba FBC
  { name: 'Remo',        id: '1070', }, // Clube do Remo - blue/white
  { name: 'Chapecoense', id: '1037', }, // Chapecoense AF - green
  { name: 'Mirassol',    id: '7085', }, // Mirassol FC
];

for (const fix of FIXES) {
  const logo = `https://media.api-sports.io/football/teams/${fix.id}.png`;
  const r = await c.query(
    'UPDATE clubs SET external_id=$1, logo_url=$2 WHERE LOWER(name) LIKE LOWER($3) RETURNING name',
    [fix.id, logo, `%${fix.name}%`]
  );
  if (r.rows.length > 0) console.log(`✅ ${r.rows[0].name} -> ID ${fix.id}`);
  else console.log(`❌ Not found: ${fix.name}`);
}

c.release();
await pool.end();
