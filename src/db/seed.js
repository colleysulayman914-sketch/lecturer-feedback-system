/**
 * Demo data for local development and the class demo.
 * Run with `npm run db:seed` (or `npm run db:reset` to start from scratch).
 * All demo accounts share the password in SEED_PASSWORD (default: Password123!).
 */
import bcrypt from 'bcryptjs';
import { pathToFileURL } from 'node:url';
import { pool, withTransaction } from '../config/db.js';
import { initSchema } from './init.js';
import { logger } from '../utils/logger.js';

const PASSWORD = process.env.SEED_PASSWORD ?? 'Password123!';

const people = [
  { name: 'Ada Admin', email: 'admin@uni.test', role: 'admin' },
  { name: 'Dr. Grace Hopper', email: 'g.hopper@uni.test', role: 'lecturer' },
  { name: 'Prof. Alan Turing', email: 'a.turing@uni.test', role: 'lecturer' },
  { name: 'Dr. Katherine Johnson', email: 'k.johnson@uni.test', role: 'lecturer' },
  { name: 'Sam Student', email: 'sam@uni.test', role: 'student' },
  { name: 'Lina Okafor', email: 'lina@uni.test', role: 'student' },
  { name: 'Tomás Reyes', email: 'tomas@uni.test', role: 'student' },
  { name: 'Mei Chen', email: 'mei@uni.test', role: 'student' },
];

const modules = [
  { code: 'WEB201', title: 'Full-Stack Web Development', semester: 'Fall 2026', lecturer: 'g.hopper@uni.test' },
  { code: 'CS210', title: 'Data Structures & Algorithms', semester: 'Fall 2026', lecturer: 'a.turing@uni.test' },
  { code: 'CS305', title: 'Theory of Computation', semester: 'Fall 2026', lecturer: 'a.turing@uni.test' },
  { code: 'MAT220', title: 'Applied Mathematics', semester: 'Fall 2026', lecturer: 'k.johnson@uni.test' },
  { code: 'DB240', title: 'Database Systems', semester: 'Spring 2027', lecturer: 'g.hopper@uni.test' },
];

// [student email, module code, clarity, engagement, preparation, support, overall, comment]
const feedback = [
  ['lina@uni.test', 'WEB201', 5, 5, 4, 5, 5, 'Live coding sessions made Express finally click for me.'],
  ['tomas@uni.test', 'WEB201', 4, 5, 5, 4, 5, 'Great examples, though the deployment lecture went a bit fast.'],
  ['mei@uni.test', 'WEB201', 4, 4, 5, 5, 4, null],
  ['lina@uni.test', 'CS210', 3, 3, 4, 3, 3, 'Content is solid but more worked examples would help.'],
  ['tomas@uni.test', 'CS210', 4, 3, 4, 4, 4, 'Office hours were really useful.'],
  ['mei@uni.test', 'CS305', 5, 4, 5, 4, 5, 'Challenging but very well explained.'],
  ['tomas@uni.test', 'MAT220', 5, 5, 5, 5, 5, 'Best lecturer this semester!'],
  ['mei@uni.test', 'MAT220', 4, 5, 4, 5, 5, 'Always happy to answer questions after class.'],
];

const seed = async () => {
  await initSchema({ reset: true });
  const passwordHash = await bcrypt.hash(PASSWORD, 10);

  await withTransaction(async (db) => {
    const userIds = {};
    for (const p of people) {
      const { rows } = await db.query(
        'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id',
        [p.name, p.email, passwordHash, p.role],
      );
      userIds[p.email] = rows[0].id;
    }

    const moduleIds = {};
    for (const m of modules) {
      const { rows } = await db.query(
        'INSERT INTO modules (code, title, semester, lecturer_id) VALUES ($1, $2, $3, $4) RETURNING id',
        [m.code, m.title, m.semester, userIds[m.lecturer]],
      );
      moduleIds[m.code] = rows[0].id;
    }

    for (const [student, code, ...scores] of feedback) {
      const comment = scores.pop();
      await db.query(
        `INSERT INTO feedback (module_id, student_id, clarity, engagement, preparation, support, overall, comment)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [moduleIds[code], userIds[student], ...scores, comment],
      );
    }
  });

  logger.info(`Seeded ${people.length} users, ${modules.length} modules, ${feedback.length} feedback entries.`);
  logger.info(`Log in as admin@uni.test, g.hopper@uni.test or sam@uni.test with password "${PASSWORD}".`);
};

export { seed as seedDemo };

// Run directly: `npm run db:seed` (wipes and reloads everything)
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  seed()
    .catch((err) => {
      logger.error(err);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
