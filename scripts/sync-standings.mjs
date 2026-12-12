/**
 * Syncs standings from API-Football for Serie A (71) and Serie B (72)
 * Season 2024 (latest available)
 */
import pkg from 'pg';
const { Pool } = pkg;

const API_KEY = '7796a8258a3e114d1538d2ac6107c445';
const SEASON = 2024;

const pool = new Pool({
  connectionString: 'postgresql://neondb_owner:npg_Od3DuG1MzIJy@ep-hidden-wildflower-b6j2bjw4-pooler.c-2.sa-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require',
  ssl: { rejectUnauthorized: false }
});
const c = await pool.connect();

async function fetchStandings(leagueId) {
  const resp = await fetch(`https://v3.football.api-sports.io/standings?league=${leagueId}&season=${SEASON}`, {
    headers: { 'x-apisports-key': API_KEY }
  });
  const data = await resp.json();
  return data.response?.[0]?.league?.standings?.[0] ?? [];
}

// Fetch Serie A standings
console.log('Fetching Serie A standings...');
const serieA = await fetchStandings(71);
console.log(`Got ${serieA.length} teams`);

// Update clubs in DB
let updated = 0;
for (const entry of serieA) {
  const team = entry.team;
  const all = entry.all;
  
  // Try to find club by external_id
  const { rows } = await c.query(
    'SELECT id FROM clubs WHERE external_id = $1 LIMIT 1',
    [String(team.id)]
  );
  
  if (rows.length > 0) {
    await c.query(`
      UPDATE clubs SET 
        wins = $1, draws = $2, losses = $3,
        goals_for = $4, goals_against = $5
      WHERE id = $6
    `, [all.win, all.draw, all.lose, all.goals.for, all.goals.against, rows[0].id]);
    console.log(`✅ ${team.name}: P=${entry.points} V=${all.win} E=${all.draw} D=${all.lose}`);
    updated++;
  } else {
    // Try by name
    const name = team.name.toLowerCase().replace(/[^a-z]/g, '');
    const { rows: byName } = await c.query(
      `SELECT id FROM clubs WHERE LOWER(REGEXP_REPLACE(name, '[^a-zA-Z]', '', 'g')) = $1 LIMIT 1`,
      [name]
    );
    if (byName.length > 0) {
      await c.query(`
        UPDATE clubs SET 
          external_id = $1, logo_url = $2,
          wins = $3, draws = $4, losses = $5,
          goals_for = $6, goals_against = $7
        WHERE id = $8
      `, [String(team.id), team.logo, all.win, all.draw, all.lose, all.goals.for, all.goals.against, byName[0].id]);
      console.log(`✅ ${team.name} (by name): P=${entry.points}`);
      updated++;
    } else {
      // Insert new club
      await c.query(`
        INSERT INTO clubs (name, short_name, external_id, logo_url, wins, draws, losses, goals_for, goals_against, is_demo, city, stadium, primary_color, secondary_color)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, false, 'Brasil', 'Estádio', '#00e676', '#ffffff')
        ON CONFLICT (name) DO UPDATE SET
          external_id = EXCLUDED.external_id,
          logo_url = EXCLUDED.logo_url,
          wins = EXCLUDED.wins, draws = EXCLUDED.draws, losses = EXCLUDED.losses,
          goals_for = EXCLUDED.goals_for, goals_against = EXCLUDED.goals_against
      `, [team.name, team.name.substring(0,5).toUpperCase(), String(team.id), team.logo, all.win, all.draw, all.lose, all.goals.for, all.goals.against]);
      console.log(`➕ Inserted: ${team.name}`);
      updated++;
    }
  }
}

console.log(`\nSerie A: ${updated} clubs updated`);

// Fetch Serie B
console.log('\nFetching Serie B standings...');
await new Promise(r => setTimeout(r, 2000)); // rate limit
const serieB = await fetchStandings(72);
console.log(`Got ${serieB.length} teams`);

// Add serie_b field to clubs table if not exists
await c.query(`ALTER TABLE clubs ADD COLUMN IF NOT EXISTS league_id integer DEFAULT 71`).catch(() => {});

// Mark Serie A clubs
await c.query(`UPDATE clubs SET league_id = 71 WHERE is_demo = false`).catch(() => {});

let insertedB = 0;
for (const entry of serieB) {
  const team = entry.team;
  const all = entry.all;
  
  const { rows } = await c.query(
    'SELECT id FROM clubs WHERE external_id = $1 LIMIT 1',
    [String(team.id)]
  );
  
  if (rows.length === 0) {
    try {
      await c.query(`
        INSERT INTO clubs (name, short_name, external_id, logo_url, wins, draws, losses, goals_for, goals_against, is_demo, league_id, city, stadium, primary_color, secondary_color)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, false, 72, 'Brasil', 'Estádio', '#1e40af', '#ffffff')
        ON CONFLICT (name) DO UPDATE SET
          external_id = EXCLUDED.external_id, logo_url = EXCLUDED.logo_url,
          wins = EXCLUDED.wins, draws = EXCLUDED.draws, losses = EXCLUDED.losses,
          goals_for = EXCLUDED.goals_for, goals_against = EXCLUDED.goals_against,
          league_id = 72
      `, [team.name, team.name.substring(0,5).toUpperCase(), String(team.id), team.logo, all.win, all.draw, all.lose, all.goals.for, all.goals.against]);
      console.log(`✅ Serie B: ${team.name}`);
      insertedB++;
    } catch(e) {
      console.log(`⚠️  ${team.name}: ${e.message.substring(0,50)}`);
    }
  } else {
    await c.query('UPDATE clubs SET league_id = 72, wins=$1, draws=$2, losses=$3, goals_for=$4, goals_against=$5 WHERE id=$6',
      [all.win, all.draw, all.lose, all.goals.for, all.goals.against, rows[0].id]);
    console.log(`✅ Serie B update: ${team.name}`);
    insertedB++;
  }
}

console.log(`\nSerie B: ${insertedB} clubs processed`);
console.log('\n✅ Done!');

c.release();
await pool.end();
