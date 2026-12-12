import pkg from 'pg';
const { Client } = pkg;

const CONNECTION = 'postgresql://neondb_owner:npg_Od3DuG1MzIJy@ep-hidden-wildflower-b6j2bjw4-pooler.c-2.sa-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require';

const client = new Client({ connectionString: CONNECTION });

async function main() {
  await client.connect();
  console.log('Connected to Neon DB');

  // Task 1a: Convert LAT → ZAG
  const latResult = await client.query(
    "UPDATE players SET position = 'ZAG' WHERE position = 'LAT' RETURNING id, name, position"
  );
  console.log(`Updated ${latResult.rowCount} LAT players to ZAG`);

  // Task 3: Update Santos logo to local path
  const santosResult = await client.query(
    "UPDATE clubs SET logo_url = '/images/clubs/santos.png' WHERE LOWER(name) LIKE '%santos%' RETURNING id, name, logo_url"
  );
  console.log(`Updated Santos logo for ${santosResult.rowCount} club(s):`);
  for (const row of santosResult.rows) {
    console.log(`  - [${row.id}] ${row.name} → ${row.logo_url}`);
  }

  await client.end();
  console.log('Done.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
