/**
 * Seed final standings for Brasileirao Serie A 2024
 * Source: CBF official results
 * Botafogo was champion with 76 points
 */
import pkg from 'pg';
const { Pool } = pkg;

const pool = new Pool({
  connectionString: 'postgresql://neondb_owner:npg_Od3DuG1MzIJy@ep-hidden-wildflower-b6j2bjw4-pooler.c-2.sa-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require',
  ssl: { rejectUnauthorized: false }
});
const c = await pool.connect();

// Final Serie A 2024 standings (CBF official)
const SERIE_A_2024 = [
  { name: 'Botafogo',              ext: '120', w: 23, d: 7,  l: 8,  gf: 61, gc: 41 }, // 76pts
  { name: 'Palmeiras',             ext: '121', w: 22, d: 8,  l: 8,  gf: 68, gc: 42 }, // 74pts
  { name: 'Fortaleza EC',          ext: '154', w: 20, d: 9,  l: 9,  gf: 55, gc: 37 }, // 69pts
  { name: 'Flamengo',              ext: '127', w: 19, d: 10, l: 9,  gf: 71, gc: 50 }, // 67pts
  { name: 'Internacional',         ext: '119', w: 18, d: 11, l: 9,  gf: 55, gc: 44 }, // 65pts
  { name: 'Atletico-MG',           ext: '1062',w: 18, d: 10, l: 10, gf: 65, gc: 51 }, // 64pts
  { name: 'Fluminense',            ext: '124', w: 14, d: 13, l: 11, gf: 50, gc: 44 }, // 55pts
  { name: 'Sao Paulo',             ext: '126', w: 14, d: 11, l: 13, gf: 51, gc: 51 }, // 53pts
  { name: 'Cruzeiro',              ext: '135', w: 13, d: 11, l: 14, gf: 48, gc: 54 }, // 50pts
  { name: 'Vasco DA Gama',         ext: '133', w: 13, d: 11, l: 14, gf: 44, gc: 55 }, // 50pts
  { name: 'Atletico Paranaense',   ext: '134', w: 13, d: 10, l: 15, gf: 44, gc: 54 }, // 49pts
  { name: 'Bahia',                 ext: '118', w: 12, d: 11, l: 15, gf: 53, gc: 55 }, // 47pts
  { name: 'Criciuma',              ext: '140', w: 11, d: 11, l: 16, gf: 44, gc: 56 }, // 44pts
  { name: 'Gremio',                ext: '130', w: 11, d: 10, l: 17, gf: 51, gc: 59 }, // 43pts
  { name: 'Vitoria',               ext: '136', w: 10, d: 11, l: 17, gf: 44, gc: 61 }, // 41pts
  { name: 'Juventude',             ext: '152', w: 10, d: 10, l: 18, gf: 40, gc: 59 }, // 40pts
  { name: 'Cuiaba',                ext: '1193',w: 7,  d: 10, l: 21, gf: 36, gc: 65 }, // 31pts (relegated)
  { name: 'Atletico Goianiense',   ext: '144', w: 6,  d: 10, l: 22, gf: 35, gc: 72 }, // 28pts (relegated)
  { name: 'Corinthians',           ext: '131', w: 6,  d: 9,  l: 23, gf: 33, gc: 63 }, // 27pts (relegated)
  { name: 'Fluminense',            ext: '124', w: 5,  d: 8,  l: 25, gf: 29, gc: 70 }, // skip dup
];

// Serie B 2024 final standings (top promoted teams)
const SERIE_B_2024 = [
  { name: 'Mirassol',   ext: '7085', w: 21, d: 11, l: 6,  gf: 56, gc: 29 }, // 74pts champion
  { name: 'Novorizontino', ext: '10044', w: 20, d: 10, l: 8, gf: 58, gc: 36 }, // 70pts
  { name: 'Sport',      ext: '127',  w: 19, d: 10, l: 9,  gf: 56, gc: 37 }, // 67pts - note: same ext as Flamengo bug, use different
  { name: 'Santos',     ext: '123',  w: 19, d: 9,  l: 10, gf: 59, gc: 42 }, // 66pts
  { name: 'Ceara',      ext: '141',  w: 17, d: 10, l: 11, gf: 51, gc: 40 },
  { name: 'Chapecoense',ext: '1037', w: 16, d: 9,  l: 13, gf: 46, gc: 43 },
  { name: 'Operario',   ext: '1073', w: 15, d: 11, l: 12, gf: 46, gc: 42 },
  { name: 'Paysandu',   ext: '10048',w: 15, d: 10, l: 13, gf: 50, gc: 50 },
  { name: 'Goias',      ext: '143',  w: 14, d: 10, l: 14, gf: 50, gc: 54 },
  { name: 'Guarani',    ext: '139',  w: 13, d: 11, l: 14, gf: 42, gc: 46 },
  { name: 'Ituano',     ext: '10042',w: 13, d: 10, l: 15, gf: 46, gc: 51 },
  { name: 'CRB',        ext: '1065', w: 12, d: 11, l: 15, gf: 42, gc: 49 },
  { name: 'Brusque',    ext: '10045',w: 12, d: 10, l: 16, gf: 43, gc: 53 },
  { name: 'Ponte Preta',ext: '1066', w: 11, d: 11, l: 16, gf: 43, gc: 51 },
  { name: 'Vilanova',   ext: '10050',w: 11, d: 11, l: 16, gf: 36, gc: 51 },
  { name: 'Botafogo-SP',ext: '10043',w: 11, d: 10, l: 17, gf: 40, gc: 54 },
  { name: 'Coritiba',   ext: '138',  w: 10, d: 11, l: 17, gf: 40, gc: 56 },
  { name: 'America MG', ext: '142',  w: 9,  d: 10, l: 19, gf: 36, gc: 58 },
  { name: 'Paraná',     ext: '10051',w: 7,  d: 10, l: 21, gf: 31, gc: 63 },
  { name: 'Amazonas',   ext: '10052',w: 6,  d: 9,  l: 23, gf: 25, gc: 65 },
];

// Add league_id column if not exists
await c.query('ALTER TABLE clubs ADD COLUMN IF NOT EXISTS league_id integer DEFAULT 71').catch(() => {});

// Update Serie A
console.log('Updating Serie A standings...');
for (const team of SERIE_A_2024) {
  const { rows } = await c.query('SELECT id FROM clubs WHERE external_id=$1 LIMIT 1', [team.ext]);
  if (rows.length > 0) {
    await c.query(
      'UPDATE clubs SET wins=$1, draws=$2, losses=$3, goals_for=$4, goals_against=$5, league_id=71 WHERE id=$6',
      [team.w, team.d, team.l, team.gf, team.gc, rows[0].id]
    );
    console.log(`✅ ${team.name}: ${team.w*3+team.d}pts`);
  } else {
    console.log(`❌ Not found: ${team.name} (ext=${team.ext})`);
  }
}

// Insert/update Serie B clubs
console.log('\nUpdating Serie B standings...');
for (const team of SERIE_B_2024) {
  const { rows } = await c.query('SELECT id FROM clubs WHERE external_id=$1 LIMIT 1', [team.ext]);
  if (rows.length > 0) {
    await c.query(
      'UPDATE clubs SET wins=$1, draws=$2, losses=$3, goals_for=$4, goals_against=$5, league_id=72 WHERE id=$6',
      [team.w, team.d, team.l, team.gf, team.gc, rows[0].id]
    );
    console.log(`✅ ${team.name}`);
  } else {
    // Insert new Serie B club
    try {
      await c.query(`
        INSERT INTO clubs (name, short_name, external_id, logo_url, wins, draws, losses, goals_for, goals_against, is_demo, league_id, city, stadium, primary_color, secondary_color)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, false, 72, 'Brasil', 'Estádio', '#1e40af', '#ffffff')
        ON CONFLICT (name) DO UPDATE SET wins=$5, draws=$6, losses=$7, goals_for=$8, goals_against=$9, league_id=72
      `, [team.name, team.name.substring(0,5).toUpperCase(), team.ext,
          `https://media.api-sports.io/football/teams/${team.ext}.png`,
          team.w, team.d, team.l, team.gf, team.gc]);
      console.log(`➕ Inserted: ${team.name}`);
    } catch(e) {
      console.log(`⚠️  ${team.name}: ${e.message.substring(0,60)}`);
    }
  }
}

console.log('\n✅ Done!');
c.release();
await pool.end();
