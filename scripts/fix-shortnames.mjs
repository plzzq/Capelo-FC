import postgres from 'postgres';
const sql = postgres(process.env.DATABASE_URL);
const fixes = [
  { extId: '1062', short: 'CAM' },
  { extId: '794',  short: 'RBB' },
  { extId: '134',  short: 'CAP' },
  { extId: '133',  short: 'VAS' },
  { extId: '154',  short: 'FOR' },
];
for (const { extId, short } of fixes) {
  const res = await sql`UPDATE clubs SET short_name = ${short} WHERE external_id = ${extId} RETURNING name, short_name`;
  if (res.length) console.log('Updated:', res[0].name, '->', short);
  else console.log('Not found: external_id', extId);
}
await sql.end();
