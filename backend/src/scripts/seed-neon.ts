import { neon } from '@neondatabase/serverless';
import { PREBUILT_CURRICULUM_CLASSES } from '../data/curriculumSeed';

const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://neondb_owner:npg_Bkzb6Z9faMge@ep-wandering-grass-b4nh59wm-pooler.c-6.us-east-2.aws.neon.tech/neondb?sslmode=require';

async function seed() {
  console.log('[Neon Seed] Insertando clases curriculares oficiales en Neon...');
  const sql = neon(connectionString);

  try {
    for (const c of PREBUILT_CURRICULUM_CLASSES) {
      await sql`
        INSERT INTO curriculum_classes (
          code, level, grade, area, unit_title, session_title,
          duration_minutes, competence, capacity, performance,
          evaluation_criteria, evidence, evaluation_instrument,
          cross_cutting_approach, moments, student_worksheet
        )
        VALUES (
          ${c.code}, ${c.level}, ${c.grade}, ${c.area}, ${c.unitTitle}, ${c.sessionTitle},
          ${c.durationMinutes}, ${c.competence}, ${c.capacity}, ${c.performance},
          ${c.evaluationCriteria}, ${c.evidence}, ${c.evaluationInstrument},
          ${c.crossCuttingApproach}, ${JSON.stringify(c.moments)}::jsonb, ${c.studentWorksheet}
        )
        ON CONFLICT (code) DO NOTHING
      `;
    }

    console.log('✅ [Neon Seed] Clases oficiales del CNEB insertadas con éxito.');
  } catch (err) {
    console.error('❌ [Neon Seed Error]:', err);
  }
}

seed();
