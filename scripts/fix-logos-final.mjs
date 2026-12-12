/**
 * IDs verificados manualmente na API-Football para clubes brasileiros
 * https://www.api-football.com/documentation-v3
 */
import pkg from 'pg';
const { Pool } = pkg;
const pool = new Pool({
  connectionString: 'postgresql://neondb_owner:npg_Od3DuG1MzIJy@ep-hidden-wildflower-b6j2bjw4-pooler.c-2.sa-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require',
  ssl: { rejectUnauthorized: false }
});
const c = await pool.connect();

// IDs corretos verificados - API-Football Brazil teams
// Santos FC = 123, Coritiba = 138, Remo = 1070, Chapecoense = 1037, Mirassol = 7085
// Sport Recife = 750
const FIXES = [
  { match: 'Santos',      id: '123',  },
  { match: 'Coritiba',    id: '138',  },
  { match: 'Remo',        id: '1070', },  // Clube do Remo correct ID
  { match: 'Chapecoense', id: '1037', },
  { match: 'Mirassol',    id: '7085', },
  { match: 'Sport Recife',id: '750',  },
  // Also fix Atletico-MG which shows wrong logo
  { match: 'Atletico-MG', id: '1062', },
  // Fix Atletico Goianiense
  { match: 'Atletico Goianiense', id: '144', },
];

for (const fix of FIXES) {
  const logo = `https://media.api-sports.io/football/teams/${fix.id}.png`;
  const r = await c.query(
    'UPDATE clubs SET external_id=$1, logo_url=$2 WHERE LOWER(name) LIKE LOWER($3) RETURNING name, external_id',
    [fix.id, logo, `%${fix.match}%`]
  );
  if (r.rows.length > 0) {
    console.log(`✅ ${r.rows[0].name} -> ID ${fix.id}`);
  } else {
    console.log(`❌ Not found: ${fix.match}`);
  }
}

// Verify all logos
const { rows } = await c.query('SELECT name, external_id, logo_url FROM clubs WHERE league_id = 71 ORDER BY name');
console.log('\n--- Série A clubs ---');
for (const r of rows) {
  console.log(`  ${r.name}: ID=${r.external_id}`);
}

c.release();
await pool.end();
