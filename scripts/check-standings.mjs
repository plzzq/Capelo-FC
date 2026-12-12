import pkg from 'pg';
const { Pool } = pkg;
const pool = new Pool({
  connectionString: 'postgresql://neondb_owner:npg_Od3DuG1MzIJy@ep-hidden-wildflower-b6j2bjw4-pooler.c-2.sa-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require',
  ssl: { rejectUnauthorized: false }
});
const c = await pool.connect();
const { rows } = await c.query(`
  SELECT name, wins, draws, losses, goals_for, goals_against,
    (wins*3 + draws) as points,
    (goals_for - goals_against) as gd
  FROM clubs 
  WHERE is_demo = false
  ORDER BY points DESC, gd DESC
  LIMIT 20
`);
for (const r of rows) {
  console.log(`${r.name}: P=${r.wins*3+r.draws} V=${r.wins} E=${r.draws} D=${r.losses} GF=${r.goals_for} GC=${r.goals_against}`);
}
c.release();
await pool.end();
