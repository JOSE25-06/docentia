import 'dotenv/config';
import { db } from '../db';
import { sql } from 'drizzle-orm';

async function main() {
  try {
    await db.execute(sql`ALTER TABLE question_usage_logs ADD COLUMN IF NOT EXISTS credits integer NOT NULL DEFAULT 1;`);
    await db.execute(sql`ALTER TABLE question_usage_logs ADD COLUMN IF NOT EXISTS action_type text DEFAULT 'chat';`);
    console.log('SUCCESS: Table question_usage_logs updated with credits and action_type columns');
  } catch (err: any) {
    console.error('Migration note:', err.message);
  }
  process.exit(0);
}

main();
