/**
 * Importa clubes e jogadores diretamente no banco Neon
 * sem passar pelo Vercel (evita timeout de 10s)
 */
import pkg from 'pg';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const { Pool } = pkg;
const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

const pool = new Pool({
  connectionString: 'postgresql://neondb_owner:npg_Od3DuG1MzIJy@ep-hidden-wildflower-b6j2bjw4-pooler.c-2.sa-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require',
  ssl: { rejectUnauthorized: false }
});

const clubes = JSON.parse(readFileSync(join(ROOT, 'public/manifest-clubes.json'), 'utf-8'));
const jogadores = JSON.parse(readFileSync(join(ROOT, 'public/manifest-jogadores.json'), 'utf-8'));

const client = await pool.connect();

try {
  // 1. Upsert clubs
  console.log(`Importando ${clubes.length} clubes...`);
  for (const c of clubes) {
    // Generate unique short_name from external_id
    const shortName = c.external_id.toString().padStart(3, '0').substring(0, 5);
    await client.query(`
      INSERT INTO clubs (name, short_name, external_id, logo_url, is_demo, city, stadium, primary_color, secondary_color)
      VALUES ($1, $2, $3, $4, false, 'Brasil', 'Estádio', '#00e676', '#ffffff')
      ON CONFLICT (name) DO UPDATE SET
        external_id = EXCLUDED.external_id,
        logo_url = EXCLUDED.logo_url,
        is_demo = false
    `, [c.name, shortName, c.external_id, c.logo_url])
    .catch(async () => {
      // If short_name conflict, just update the existing club by name
      await client.query(`
        UPDATE clubs SET external_id = $1, logo_url = $2, is_demo = false
        WHERE name = $3
      `, [c.external_id, c.logo_url, c.name]);
    });
  }
  console.log('✅ Clubes importados!');

  // 2. Build club map
  const { rows: clubRows } = await client.query('SELECT id, external_id FROM clubs WHERE external_id IS NOT NULL');
  const clubMap = new Map(clubRows.map(r => [r.external_id, r.id]));
  console.log(`Mapa de clubes: ${clubMap.size} entradas`);

  // 3. Upsert players in batches
  console.log(`Importando ${jogadores.length} jogadores...`);
  const BATCH = 50;
  let count = 0;

  for (let i = 0; i < jogadores.length; i += BATCH) {
    const batch = jogadores.slice(i, i + BATCH);
    for (const p of batch) {
      const clubId = clubMap.get(p.team_external_id);
      if (!clubId) continue;
      const pos = { 'Goalkeeper': 'GOL', 'Defender': 'ZAG', 'Midfielder': 'MEI', 'Attacker': 'ATA' }[p.position] || 'MEI';
      // Upsert player: update if exists, insert if not
      const { rows: existing } = await client.query(
        'SELECT id FROM players WHERE external_id = $1 LIMIT 1',
        [p.external_id]
      );
      if (existing.length > 0) {
        await client.query(
          'UPDATE players SET name=$1, nickname=$2, photo_url=$3, is_demo=false, position=$4, club_id=$5 WHERE external_id=$6',
          [p.name, p.name, p.photo_url, pos, clubId, p.external_id]
        );
      } else {
        await client.query(
          'INSERT INTO players (name, nickname, position, photo_url, club_id, external_id, is_demo, shirt_number, price) VALUES ($1,$2,$3,$4,$5,$6,false,10,10)',
          [p.name, p.name, pos, p.photo_url, clubId, p.external_id]
        );
      }
      count++;
    }
    process.stdout.write(`\r  ${Math.min(i + BATCH, jogadores.length)}/${jogadores.length} jogadores...`);
  }

  console.log(`\n✅ ${count} jogadores importados!`);

} finally {
  client.release();
  await pool.end();
}
