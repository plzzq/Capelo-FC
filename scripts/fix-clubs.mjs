import pkg from 'pg';
const { Pool } = pkg;
const pool = new Pool({
  connectionString: 'postgresql://neondb_owner:npg_Od3DuG1MzIJy@ep-hidden-wildflower-b6j2bjw4-pooler.c-2.sa-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require',
  ssl: { rejectUnauthorized: false }
});
const c = await pool.connect();

// Normalize name for comparison
const norm = s => s.toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]/g, '');

// Map demo names to real club IDs
const DEMO_TO_REAL = {
  'athleticopr': 82,   // Atletico Paranaense
  'atleticomg':  105,  // Atletico-MG
  'chapecoense': null, // no real equivalent
  'coritiba':    null,
  'gremio':      79,   // Gremio
  'mirassol':    null,
  'redbullbragantino': 104, // RB Bragantino
  'remo':        null,
  'santos':      null,
  'saopaulo':    77,   // Sao Paulo
  'vasco':       81,   // Vasco DA Gama
  'vitoria':     84,   // Vitoria
};

const { rows } = await c.query('SELECT id, name, is_demo, external_id FROM clubs ORDER BY name');
const demoClubs = rows.filter(r => r.is_demo);

let deleted = 0;
for (const demo of demoClubs) {
  const key = norm(demo.name);
  const realId = DEMO_TO_REAL[key];
  
  if (realId) {
    // Move players to real club
    const moved = await c.query('UPDATE players SET club_id=$1 WHERE club_id=$2', [realId, demo.id]);
    // Move matches
    await c.query('UPDATE matches SET home_club_id=$1 WHERE home_club_id=$2', [realId, demo.id]);
    await c.query('UPDATE matches SET away_club_id=$1 WHERE away_club_id=$2', [realId, demo.id]);
    // Delete demo club
    await c.query('DELETE FROM clubs WHERE id=$1', [demo.id]);
    console.log(`✅ Merged "${demo.name}" -> real id=${realId} (moved ${moved.rowCount} players)`);
    deleted++;
  } else {
    console.log(`⚠️  Kept demo club "${demo.name}" (no real equivalent)`);
  }
}

console.log(`\nDone! Merged ${deleted} demo clubs into real clubs.`);

c.release();
await pool.end();
