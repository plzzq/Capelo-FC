/**
 * Standings reais do Brasileirão 2025
 * Fonte: tabelas enviadas pelo usuário
 */
import pkg from 'pg';
const { Pool } = pkg;

const pool = new Pool({
  connectionString: 'postgresql://neondb_owner:npg_Od3DuG1MzIJy@ep-hidden-wildflower-b6j2bjw4-pooler.c-2.sa-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require',
  ssl: { rejectUnauthorized: false }
});
const c = await pool.connect();

// Serie A 2025 — dados reais da tabela
// Rebaixados: Botafogo(17), Internacional(18), Remo(19), Chapecoense(20)
const SERIE_A = [
  { ext: '127',  w: 24, d: 10, l:  4, gf: 76, gc: 33 }, // Flamengo     82pts
  { ext: '121',  w: 21, d: 12, l:  5, gf: 65, gc: 30 }, // Palmeiras    75pts
  { ext: '135',  w: 22, d:  6, l: 10, gf: 63, gc: 52 }, // Cruzeiro     72pts
  { ext: '124',  w: 18, d:  9, l: 11, gf: 58, gc: 45 }, // Fluminense   63pts
  { ext: '118',  w: 16, d: 12, l: 10, gf: 54, gc: 48 }, // Bahia        60pts
  { ext: '134',  w: 16, d: 10, l: 12, gf: 57, gc: 51 }, // Athletico-PR 58pts
  { ext: '123',  w: 15, d: 11, l: 12, gf: 58, gc: 53 }, // Santos       56pts
  { ext: '794',  w: 15, d:  8, l: 15, gf: 48, gc: 43 }, // Bragantino   53pts
  { ext: '133',  w: 15, d:  8, l: 15, gf: 52, gc: 52 }, // Vasco        53pts
  { ext: '1062', w: 14, d: 10, l: 14, gf: 46, gc: 45 }, // Atlético-MG  52pts
  { ext: '126',  w: 13, d: 10, l: 15, gf: 44, gc: 43 }, // São Paulo    49pts
  { ext: '131',  w: 12, d: 11, l: 15, gf: 47, gc: 44 }, // Corinthians  47pts
  { ext: '138',  w: 12, d: 11, l: 15, gf: 44, gc: 55 }, // Coritiba     47pts
  { ext: '136',  w: 12, d:  8, l: 18, gf: 44, gc: 60 }, // EC Vitória   44pts
  { ext: '7085', w: 11, d: 11, l: 16, gf: 42, gc: 50 }, // Mirassol     44pts
  { ext: '130',  w: 11, d: 11, l: 16, gf: 42, gc: 50 }, // Grêmio       44pts
  { ext: '120',  w: 11, d: 10, l: 17, gf: 48, gc: 64 }, // Botafogo     43pts (rebaixado)
  { ext: '119',  w: 10, d: 11, l: 17, gf: 44, gc: 52 }, // Internacional 41pts (rebaixado)
  { ext: '1053', w:  7, d: 11, l: 20, gf: 42, gc: 67 }, // Remo         32pts (rebaixado)
  { ext: '1037', w:  5, d: 10, l: 23, gf: 37, gc: 74 }, // Chapecoense  25pts (rebaixado)
];

// Serie B 2025 — dados reais
// Promovidos: Novorizontino(1), Juventude(2), Vila Nova(3), Fortaleza(4)
const SERIE_B = [
  { name: 'Novorizontino', ext: '10044', w: 21, d: 10, l:  7, gf: 67, gc: 32, logo: 'https://media.api-sports.io/football/teams/10044.png' },
  { name: 'Juventude',     ext: '152',   w: 20, d: 11, l:  7, gf: 51, gc: 26, logo: 'https://media.api-sports.io/football/teams/152.png' },
  { name: 'Vila Nova',     ext: '1068',  w: 19, d:  9, l: 10, gf: 53, gc: 39, logo: 'https://media.api-sports.io/football/teams/1068.png' },
  { name: 'Fortaleza',     ext: '154',   w: 17, d: 14, l:  7, gf: 45, gc: 33, logo: 'https://media.api-sports.io/football/teams/154.png' },
  { name: 'Criciúma',      ext: '140',   w: 18, d:  8, l: 12, gf: 38, gc: 32, logo: 'https://media.api-sports.io/football/teams/140.png' },
  { name: 'Atlético-GO',   ext: '144',   w: 16, d: 13, l:  9, gf: 46, gc: 35, logo: 'https://media.api-sports.io/football/teams/144.png' },
  { name: 'CRB',           ext: '1065',  w: 17, d:  8, l: 13, gf: 58, gc: 52, logo: 'https://media.api-sports.io/football/teams/1065.png' },
  { name: 'Goiás',         ext: '143',   w: 17, d:  7, l: 14, gf: 39, gc: 44, logo: 'https://media.api-sports.io/football/teams/143.png' },
  { name: 'Sport Recife',  ext: '750',   w: 15, d: 13, l: 10, gf: 53, gc: 42, logo: 'https://media.api-sports.io/football/teams/750.png' },
  { name: 'Operário',      ext: '1073',  w: 16, d:  9, l: 13, gf: 51, gc: 50, logo: 'https://media.api-sports.io/football/teams/1073.png' },
  { name: 'São Bernardo',  ext: '10046', w: 14, d: 11, l: 13, gf: 54, gc: 44, logo: 'https://media.api-sports.io/football/teams/10046.png' },
  { name: 'Botafogo-SP',   ext: '10043', w: 14, d:  9, l: 15, gf: 45, gc: 41, logo: 'https://media.api-sports.io/football/teams/10043.png' },
  { name: 'Athletic',      ext: '10047', w: 11, d: 15, l: 12, gf: 46, gc: 46, logo: 'https://media.api-sports.io/football/teams/10047.png' },
  { name: 'Cuiabá',        ext: '1193',  w: 11, d: 14, l: 13, gf: 34, gc: 33, logo: 'https://media.api-sports.io/football/teams/1193.png' },
  { name: 'Náutico',       ext: '1067',  w: 12, d: 10, l: 16, gf: 41, gc: 51, logo: 'https://media.api-sports.io/football/teams/1067.png' },
  { name: 'Ceará SC',      ext: '141',   w: 11, d: 11, l: 16, gf: 39, gc: 48, logo: 'https://media.api-sports.io/football/teams/141.png' },
  { name: 'Avaí',          ext: '1064',  w: 12, d:  7, l: 19, gf: 37, gc: 47, logo: 'https://media.api-sports.io/football/teams/1064.png' },
  { name: 'Londrina',      ext: '1070',  w:  9, d:  8, l: 21, gf: 47, gc: 59, logo: 'https://media.api-sports.io/football/teams/1070.png' },
  { name: 'América-MG',    ext: '142',   w:  8, d:  5, l: 25, gf: 27, gc: 57, logo: 'https://media.api-sports.io/football/teams/142.png' },
  { name: 'Ponte Preta',   ext: '1066',  w:  3, d:  6, l: 29, gf: 21, gc: 81, logo: 'https://media.api-sports.io/football/teams/1066.png' },
];

// Add league_id column if not exists
await c.query('ALTER TABLE clubs ADD COLUMN IF NOT EXISTS league_id integer DEFAULT 71').catch(() => {});

// Update Serie A
console.log('Updating Serie A...');
for (const t of SERIE_A) {
  const { rows } = await c.query('SELECT id, name FROM clubs WHERE external_id=$1 LIMIT 1', [t.ext]);
  if (rows.length > 0) {
    await c.query('UPDATE clubs SET wins=$1, draws=$2, losses=$3, goals_for=$4, goals_against=$5, league_id=71 WHERE id=$6',
      [t.w, t.d, t.l, t.gf, t.gc, rows[0].id]);
    const pts = t.w * 3 + t.d;
    console.log(`✅ ${rows[0].name}: ${pts}pts`);
  } else {
    console.log(`❌ Not found ext=${t.ext}`);
  }
}

// Update/insert Serie B
console.log('\nUpdating Serie B...');
for (const t of SERIE_B) {
  const { rows } = await c.query('SELECT id FROM clubs WHERE external_id=$1 LIMIT 1', [t.ext]);
  if (rows.length > 0) {
    await c.query('UPDATE clubs SET wins=$1, draws=$2, losses=$3, goals_for=$4, goals_against=$5, league_id=72, logo_url=$6 WHERE id=$7',
      [t.w, t.d, t.l, t.gf, t.gc, t.logo, rows[0].id]);
    console.log(`✅ ${t.name}`);
  } else {
    try {
      await c.query(`INSERT INTO clubs (name, short_name, external_id, logo_url, wins, draws, losses, goals_for, goals_against, is_demo, league_id, city, stadium, primary_color, secondary_color)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,false,72,'Brasil','Estádio','#1e40af','#ffffff')
        ON CONFLICT (name) DO UPDATE SET external_id=$3, logo_url=$4, wins=$5, draws=$6, losses=$7, goals_for=$8, goals_against=$9, league_id=72`,
        [t.name, t.name.substring(0,5).toUpperCase(), t.ext, t.logo, t.w, t.d, t.l, t.gf, t.gc]);
      console.log(`➕ ${t.name}`);
    } catch(e) { console.log(`⚠️  ${t.name}: ${e.message.substring(0,50)}`); }
  }
}

console.log('\n✅ Done!');
c.release();
await pool.end();
