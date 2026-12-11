import "dotenv/config";
import { seedDatabase } from "../lib/seed";
import { pool } from "./index";

async function main() {
  try {
    await seedDatabase(true);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("[seed] Fatal error:", err);
  process.exit(1);
});
