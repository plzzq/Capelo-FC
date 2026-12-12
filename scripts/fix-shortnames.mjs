import pkg from 'pg';
const { Pool } = pkg;

const pool = new Pool({
  connectionString: 'postgresql://neondb_owner:npg_Od3DuG1MzIJy@ep-hidden-wildflower-b6j2bjw4-pooler.c-2.sa-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require',
  ssl: { rejectUnauthorized: false }
});

const c = await pool.connect();

const fixes = [
  { ext: '1062', shortName: 'CAM' },  // Atletico-MG
  { ext: '794',  shortName: 'RBB' },  // RB Bragantino
  { ext: '134',  shortName: 'CAP' },  // Atletico Paranaense
  { ext: '133',  shortName: 'VAS' },  // Vasco DA Gama
  { ext: '154',  shortName: 'FOR' },  // Fortaleza EC
  { ext: '121',  shortName: 'PAL' },  // Palmeiras
  { ext: '127',  shortName: 'FLA' },  // Flamengo
  { ext: '124',  shortName: 'FLU' },  // Fluminense
  { ext: '131',  shortName: 'COR' },  // Corinthians
  { ext: '119',  shortName: 'INT' },  // Internacional
  { ext: '120',  shortName: 'BOT' },  // Botafogo
  { ext: '118',  shortName: 'BAH' },  // Bahia
  { ext: '123',  shortName: 'SAN' },  // Santos
  { ext: '135',  shortName: 'CRU' },  // Cruzeiro
  { ext: '126',  shortName: 'SAO' },  // Sao Paulo
  { ext: '130',  shortName: 'GRE' },  // Gremio
  { ext: '133',  shortName: 'VAS' },  // Vasco
  { ext: '136',  shortName: 'VIT' },  // Vitoria
  { ext: '140',  shortName: 'CRI' },  // Criciuma
  { ext: '152',  shortName: 'JUV' },  // Juventude
  { ext: '144',  shortName: 'ACG' },  // Atletico Goianiense
  { ext: '1193', shortName: 'CUI' },  // Cuiaba
  { ext: '7085', shortName: 'MIR' },  // Mirassol
  { ext: '1037', shortName: 'CHA' },  // Chapecoense
  { ext: '138',  shortName: 'CFC' },  // Coritiba
];

for (const fix of fixes) {
  const r = await c.query(
    'UPDATE clubs SET short_name=$1 WHERE external_id=$2 RETURNING name, short_name',
    [fix.shortName, fix.ext]
  );
  if (r.rows.length > 0) {
    console.log(`✅ ${r.rows[0].name} → ${fix.shortName}`);
  }
}

console.log('\nDone!');
c.release();
await pool.end();
