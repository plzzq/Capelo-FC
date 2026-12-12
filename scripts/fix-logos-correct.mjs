import pkg from 'pg';
const { Pool } = pkg;
const pool = new Pool({
  connectionString: 'postgresql://neondb_owner:npg_Od3DuG1MzIJy@ep-hidden-wildflower-b6j2bjw4-pooler.c-2.sa-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require',
  ssl: { rejectUnauthorized: false }
});
const c = await pool.connect();

// Correct API-Football IDs for Brasileirao clubs (verified)
// Format: [club_name_fragment, correct_external_id, correct_logo_url]
const CORRECT_LOGOS = [
  ['Palmeiras',        '121', 'https://media.api-sports.io/football/teams/121.png'],
  ['Flamengo',         '127', 'https://media.api-sports.io/football/teams/127.png'],
  ['Fluminense',       '124', 'https://media.api-sports.io/football/teams/124.png'],
  ['Corinthians',      '131', 'https://media.api-sports.io/football/teams/131.png'],
  ['Internacional',    '119', 'https://media.api-sports.io/football/teams/119.png'],
  ['Botafogo',         '120', 'https://media.api-sports.io/football/teams/120.png'],
  ['Bahia',            '118', 'https://media.api-sports.io/football/teams/118.png'],
  ['Santos',           '123', 'https://media.api-sports.io/football/teams/123.png'],
  ['Cruzeiro',         '135', 'https://media.api-sports.io/football/teams/135.png'],
  ['Sao Paulo',        '126', 'https://media.api-sports.io/football/teams/126.png'],
  ['Gremio',           '130', 'https://media.api-sports.io/football/teams/130.png'],
  ['Atletico Paranaense', '134', 'https://media.api-sports.io/football/teams/134.png'],
  ['Vasco DA Gama',    '133', 'https://media.api-sports.io/football/teams/133.png'],
  ['Atletico-MG',      '1062','https://media.api-sports.io/football/teams/1062.png'],
  ['Vitoria',          '136', 'https://media.api-sports.io/football/teams/136.png'],
  ['RB Bragantino',    '794', 'https://media.api-sports.io/football/teams/794.png'],
  ['Criciuma',         '140', 'https://media.api-sports.io/football/teams/140.png'],
  ['Juventude',        '152', 'https://media.api-sports.io/football/teams/152.png'],
  ['Fortaleza EC',     '154', 'https://media.api-sports.io/football/teams/154.png'],
  ['Cuiaba',           '1193','https://media.api-sports.io/football/teams/1193.png'],
  ['Atletico Goianiense','144','https://media.api-sports.io/football/teams/144.png'],
  ['Mirassol',         '7085','https://media.api-sports.io/football/teams/7085.png'],
  ['Chapecoense',      '1037','https://media.api-sports.io/football/teams/1037.png'],
  ['Coritiba',         '138', 'https://media.api-sports.io/football/teams/138.png'],
  ['Remo',             '1053','https://media.api-sports.io/football/teams/1053.png'],
];

// Also fix Santos specifically - it's showing Palmeiras logo
const { rows } = await c.query('SELECT id, name, external_id, logo_url FROM clubs ORDER BY name');
console.log('Clubs in DB:');
for (const r of rows) {
  console.log(`  id=${r.id} "${r.name}" ext=${r.external_id} logo=${r.logo_url?.substring(0,60)}`);
}

console.log('\nUpdating logos...');
for (const [nameFragment, extId, logoUrl] of CORRECT_LOGOS) {
  const club = rows.find(r => r.name.toLowerCase().includes(nameFragment.toLowerCase()) || r.external_id === extId);
  if (club) {
    await c.query('UPDATE clubs SET logo_url=$1, external_id=$2 WHERE id=$3', [logoUrl, extId, club.id]);
    console.log(`✅ ${club.name} -> ${logoUrl.substring(40)}`);
  } else {
    console.log(`❌ Not found: ${nameFragment}`);
  }
}

c.release();
await pool.end();
