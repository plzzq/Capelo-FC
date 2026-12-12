import pkg from 'pg';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const { Pool } = pkg;
const __dirname = dirname(fileURLToPath(import.meta.url));
const pool = new Pool({
  connectionString: 'postgresql://neondb_owner:npg_Od3DuG1MzIJy@ep-hidden-wildflower-b6j2bjw4-pooler.c-2.sa-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require',
  ssl: { rejectUnauthorized: false }
});
const c = await pool.connect();

// Load manifest
const manifest = JSON.parse(readFileSync(join(__dirname, '../public/manifest-clubes.json'), 'utf-8'));
const manifestMap = new Map(manifest.map(m => [m.external_id, m.logo_url]));

// Get all clubs without logo
const { rows } = await c.query('SELECT id, name, external_id, logo_url FROM clubs ORDER BY name');

for (const club of rows) {
  if (!club.logo_url && club.external_id) {
    const logo = manifestMap.get(club.external_id);
    if (logo) {
      await c.query('UPDATE clubs SET logo_url=$1 WHERE id=$2', [logo, club.id]);
      console.log(`✅ ${club.name}: ${logo}`);
    }
  } else if (!club.logo_url) {
    console.log(`❌ No logo for: ${club.name} (no external_id)`);
  }
}

// Final check
const { rows: final } = await c.query('SELECT name, logo_url IS NOT NULL as has_logo FROM clubs ORDER BY name');
console.log('\n--- Final status ---');
for (const r of final) console.log(`${r.has_logo ? '✅' : '❌'} ${r.name}`);

c.release();
await pool.end();
