/**
 * Fix logos using Wikipedia CDN — verified visually
 */
import pkg from 'pg';
const { Pool } = pkg;
const pool = new Pool({
  connectionString: 'postgresql://neondb_owner:npg_Od3DuG1MzIJy@ep-hidden-wildflower-b6j2bjw4-pooler.c-2.sa-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require',
  ssl: { rejectUnauthorized: false }
});
const c = await pool.connect();

const LOGOS = [
  // Confirmed wrong — fix with Wikipedia URLs
  {
    name: 'Santos',
    logo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/15/Santos_FC_logo.svg/200px-Santos_FC_logo.svg.png'
  },
  {
    name: 'Coritiba',
    logo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/80/Coritiba_Foot_Ball_Club_logo.svg/200px-Coritiba_Foot_Ball_Club_logo.svg.png'
  },
  {
    name: 'Remo',
    logo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5e/Clube_do_Remo.svg/200px-Clube_do_Remo.svg.png'
  },
  {
    name: 'Chapecoense',
    logo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/98/Chapecoense_logo_2023.svg/200px-Chapecoense_logo_2023.svg.png'
  },
  {
    name: 'Mirassol',
    logo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4a/Mirassol_FC.svg/200px-Mirassol_FC.svg.png'
  },
  // Also fix Sport Recife
  {
    name: 'Sport Recife',
    logo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/13/Sport_Club_do_Recife_logo.svg/200px-Sport_Club_do_Recife_logo.svg.png'
  },
];

for (const club of LOGOS) {
  const r = await c.query(
    `UPDATE clubs SET logo_url=$1 WHERE LOWER(name) LIKE LOWER($2) RETURNING name`,
    [club.logo, `%${club.name}%`]
  );
  if (r.rows.length > 0) {
    console.log(`✅ ${r.rows[0].name}`);
  } else {
    console.log(`❌ Not found: ${club.name}`);
  }
}

console.log('\nDone!');
c.release();
await pool.end();
