// Integration tests against a real Postgres test database (TEST_DATABASE_URL).
// Run with `npm test` after `docker compose up -d`.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import bcrypt from 'bcryptjs';

process.env.NODE_ENV = 'test';

// Dynamic imports so NODE_ENV is set before config is read.
const { createApp } = await import('../src/app.js');
const { pool } = await import('../src/config/db.js');
const { initSchema } = await import('../src/db/init.js');

const app = createApp();
const PASSWORD = 'Password123!';
const tokens = {};
const ids = {};

const auth = (who) => ({ Authorization: `Bearer ${tokens[who]}` });

const makeUser = async (name, email, role) => {
  const hash = await bcrypt.hash(PASSWORD, 4);
  const { rows } = await pool.query(
    'INSERT INTO users (name, email, password_hash, role) VALUES ($1,$2,$3,$4) RETURNING id',
    [name, email, hash, role],
  );
  return rows[0].id;
};

const login = async (email) => {
  const res = await request(app).post('/api/auth/login').send({ email, password: PASSWORD });
  assert.equal(res.status, 200);
  return res.body.token;
};

before(async () => {
  await initSchema({ reset: true });
  ids.admin = await makeUser('Admin', 'admin@test.io', 'admin');
  ids.lecturer = await makeUser('Lecturer One', 'lect1@test.io', 'lecturer');
  ids.otherLecturer = await makeUser('Lecturer Two', 'lect2@test.io', 'lecturer');
  tokens.admin = await login('admin@test.io');
  tokens.lecturer = await login('lect1@test.io');
  tokens.otherLecturer = await login('lect2@test.io');
});

after(() => pool.end());

describe('auth', () => {
  test('student can register and gets a token', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Stu Dent', email: 'Stu@Test.io', password: PASSWORD });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.role, 'student');
    assert.equal(res.body.user.email, 'stu@test.io', 'email is normalised');
    assert.equal(res.body.user.password_hash, undefined);
    tokens.student = res.body.token;
    ids.student = res.body.user.id;
  });

  test('register ignores a requested role', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Sneaky', email: 'sneaky@test.io', password: PASSWORD, role: 'admin' });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.role, 'student');
    tokens.student2 = res.body.token;
  });

  test('duplicate email is rejected', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Again', email: 'stu@test.io', password: PASSWORD });
    assert.equal(res.status, 409);
  });

  test('short password is rejected', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Short', email: 'short@test.io', password: '123' });
    assert.equal(res.status, 400);
  });

  test('wrong password gives 401', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'stu@test.io', password: 'wrong-password' });
    assert.equal(res.status, 401);
  });

  test('passwords are stored hashed', async () => {
    const { rows } = await pool.query('SELECT password_hash FROM users WHERE email = $1', ['stu@test.io']);
    assert.notEqual(rows[0].password_hash, PASSWORD);
    assert.match(rows[0].password_hash, /^\$2[aby]\$/);
  });

  test('protected routes need a token', async () => {
    const res = await request(app).get('/api/modules');
    assert.equal(res.status, 401);
  });

  test('/me returns the current user', async () => {
    const res = await request(app).get('/api/auth/me').set(auth('student'));
    assert.equal(res.status, 200);
    assert.equal(res.body.user.email, 'stu@test.io');
  });
});

describe('modules (admin CRUD)', () => {
  test('admin creates a module', async () => {
    const res = await request(app)
      .post('/api/modules')
      .set(auth('admin'))
      .send({ code: 'web201', title: 'Web Dev', semester: 'Fall', lecturerId: ids.lecturer });
    assert.equal(res.status, 201);
    assert.equal(res.body.module.code, 'WEB201');
    assert.equal(res.body.module.lecturer_name, 'Lecturer One');
    ids.module = res.body.module.id;
  });

  test('students cannot create modules', async () => {
    const res = await request(app)
      .post('/api/modules')
      .set(auth('student'))
      .send({ code: 'X1', title: 'Nope' });
    assert.equal(res.status, 403);
  });

  test('assigning a non-lecturer is rejected', async () => {
    const res = await request(app)
      .post('/api/modules')
      .set(auth('admin'))
      .send({ code: 'BAD1', title: 'Bad', lecturerId: ids.student });
    assert.equal(res.status, 400);
  });

  test('admin updates a module', async () => {
    const res = await request(app)
      .put(`/api/modules/${ids.module}`)
      .set(auth('admin'))
      .send({ title: 'Full-Stack Web Dev' });
    assert.equal(res.status, 200);
    assert.equal(res.body.module.title, 'Full-Stack Web Dev');
    assert.equal(res.body.module.lecturer_id, ids.lecturer, 'lecturer unchanged');
  });

  test('student module list shows feedback status', async () => {
    const res = await request(app).get('/api/modules').set(auth('student'));
    assert.equal(res.status, 200);
    assert.equal(res.body.modules.length, 1);
    assert.equal(res.body.modules[0].feedback_id, null);
  });
});

describe('feedback', () => {
  const scores = { clarity: 5, engagement: 4, preparation: 5, support: 4, overall: 5 };

  test('student submits feedback', async () => {
    const res = await request(app)
      .post('/api/feedback')
      .set(auth('student'))
      .send({ moduleId: ids.module, ...scores, comment: '<script>alert(1)</script> Great!' });
    assert.equal(res.status, 201);
    assert.equal(res.body.feedback.student_id, undefined, 'student id is not echoed');
    ids.feedback = res.body.feedback.id;
  });

  test('second student submits feedback', async () => {
    const res = await request(app)
      .post('/api/feedback')
      .set(auth('student2'))
      .send({ moduleId: ids.module, clarity: 3, engagement: 3, preparation: 3, support: 3, overall: 3 });
    assert.equal(res.status, 201);
    ids.feedback2 = res.body.feedback.id;
  });

  test('cannot submit twice for the same module', async () => {
    const res = await request(app)
      .post('/api/feedback')
      .set(auth('student'))
      .send({ moduleId: ids.module, ...scores });
    assert.equal(res.status, 409);
  });

  test('scores must be 1-5', async () => {
    const res = await request(app)
      .post('/api/feedback')
      .set(auth('student'))
      .send({ moduleId: ids.module, ...scores, overall: 9 });
    assert.equal(res.status, 400);
  });

  test('lecturers cannot submit feedback', async () => {
    const res = await request(app)
      .post('/api/feedback')
      .set(auth('lecturer'))
      .send({ moduleId: ids.module, ...scores });
    assert.equal(res.status, 403);
  });

  test('student edits own feedback', async () => {
    const res = await request(app)
      .put(`/api/feedback/${ids.feedback}`)
      .set(auth('student'))
      .send({ overall: 4 });
    assert.equal(res.status, 200);
    assert.equal(res.body.feedback.overall, 4);
    assert.equal(res.body.feedback.clarity, 5, 'other scores unchanged');
  });

  test("student cannot edit someone else's feedback", async () => {
    const res = await request(app)
      .put(`/api/feedback/${ids.feedback2}`)
      .set(auth('student'))
      .send({ overall: 1 });
    assert.equal(res.status, 403);
  });

  test('student lists their own feedback', async () => {
    const res = await request(app).get('/api/feedback/mine').set(auth('student'));
    assert.equal(res.status, 200);
    assert.equal(res.body.feedback.length, 1);
    assert.equal(res.body.feedback[0].module_code, 'WEB201');
  });

  test('closed modules reject new feedback', async () => {
    const created = await request(app)
      .post('/api/modules')
      .set(auth('admin'))
      .send({ code: 'OLD100', title: 'Closed', lecturerId: ids.lecturer, isOpen: false });
    const res = await request(app)
      .post('/api/feedback')
      .set(auth('student'))
      .send({ moduleId: created.body.module.id, ...scores });
    assert.equal(res.status, 400);
  });
});

describe('reports (anonymous)', () => {
  test('lecturer sees averages for own modules', async () => {
    const res = await request(app).get('/api/reports/summary').set(auth('lecturer'));
    assert.equal(res.status, 200);
    const web = res.body.modules.find((m) => m.code === 'WEB201');
    assert.equal(web.responses, 2);
    assert.equal(web.overall, 3.5);
    assert.equal(res.body.totals.responses, 2);
  });

  test('module detail has comments but no student identity', async () => {
    const res = await request(app).get(`/api/reports/modules/${ids.module}`).set(auth('lecturer'));
    assert.equal(res.status, 200);
    assert.equal(res.body.comments.length, 1);
    const body = JSON.stringify(res.body);
    assert.ok(!body.includes('stu@test.io'));
    assert.ok(!body.includes('Stu Dent'));
    assert.ok(!('student_id' in res.body.comments[0]));
    assert.deepEqual(
      res.body.distribution.map((d) => d.count),
      [0, 0, 1, 1, 0],
    );
  });

  test("lecturer cannot view another lecturer's module", async () => {
    const res = await request(app).get(`/api/reports/modules/${ids.module}`).set(auth('otherLecturer'));
    assert.equal(res.status, 403);
  });

  test('students cannot see reports', async () => {
    const res = await request(app).get('/api/reports/summary').set(auth('student'));
    assert.equal(res.status, 403);
  });
});

describe('users (admin) and cleanup', () => {
  test('admin creates a lecturer account', async () => {
    const res = await request(app)
      .post('/api/users')
      .set(auth('admin'))
      .send({ name: 'New Lect', email: 'new@test.io', password: PASSWORD, role: 'lecturer' });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.role, 'lecturer');
    ids.newLecturer = res.body.user.id;
  });

  test('admin lists lecturers', async () => {
    const res = await request(app).get('/api/users?role=lecturer').set(auth('admin'));
    assert.equal(res.status, 200);
    assert.equal(res.body.users.length, 3);
  });

  test('non-admins cannot list users', async () => {
    const res = await request(app).get('/api/users').set(auth('lecturer'));
    assert.equal(res.status, 403);
  });

  test('admin cannot edit their own account', async () => {
    for (const body of [{ name: 'Renamed' }, { role: 'student' }, { password: 'NewPassword456!' }]) {
      const res = await request(app).put(`/api/users/${ids.admin}`).set(auth('admin')).send(body);
      assert.equal(res.status, 400, JSON.stringify(body));
      assert.equal(res.body.error, 'You cannot edit your own account');
    }
    const me = await request(app).get('/api/auth/me').set(auth('admin'));
    assert.equal(me.body.user.name, 'Admin', 'nothing changed');
    assert.equal(me.body.user.role, 'admin');
  });

  test('admin can still edit other accounts', async () => {
    const res = await request(app).put(`/api/users/${ids.newLecturer}`).set(auth('admin')).send({ name: 'Renamed Lecturer' });
    assert.equal(res.status, 200);
    assert.equal(res.body.user.name, 'Renamed Lecturer');
  });

  test('admin cannot delete themselves', async () => {
    const res = await request(app).delete(`/api/users/${ids.admin}`).set(auth('admin'));
    assert.equal(res.status, 400);
  });

  test('student deletes own feedback', async () => {
    const res = await request(app).delete(`/api/feedback/${ids.feedback}`).set(auth('student'));
    assert.equal(res.status, 204);
  });

  test('admin deletes a module (feedback cascades)', async () => {
    const res = await request(app).delete(`/api/modules/${ids.module}`).set(auth('admin'));
    assert.equal(res.status, 204);
    const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM feedback WHERE module_id = $1', [ids.module]);
    assert.equal(rows[0].n, 0);
  });

  test('unknown API routes give JSON 404', async () => {
    const res = await request(app).get('/api/nope');
    assert.equal(res.status, 404);
    assert.ok(res.body.error);
  });
});

describe('pagination (10 per page by default)', () => {
  const page = (path, who = 'admin') => request(app).get(path).set(auth(who));

  before(async () => {
    // A lecturer with 12 modules, and 12 students who each comment on the first one.
    ids.pagerLecturer = await makeUser('Pager Lecturer', 'pager@test.io', 'lecturer');
    tokens.pagerLecturer = await login('pager@test.io');
    ids.pagerModules = [];
    for (let i = 1; i <= 12; i += 1) {
      const { rows } = await pool.query(
        'INSERT INTO modules (code, title, lecturer_id) VALUES ($1, $2, $3) RETURNING id',
        [`PG${String(i).padStart(2, '0')}`, `Paged module ${i}`, ids.pagerLecturer],
      );
      ids.pagerModules.push(rows[0].id);
    }
    for (let i = 1; i <= 12; i += 1) {
      const studentId = await makeUser(`Pager Student ${i}`, `pager-s${i}@test.io`, 'student');
      await pool.query(
        `INSERT INTO feedback (module_id, student_id, clarity, engagement, preparation, support, overall, comment)
         VALUES ($1, $2, 4, 4, 4, 4, $3, $4)`,
        [ids.pagerModules[0], studentId, (i % 5) + 1, `Comment ${i}`],
      );
    }
    tokens.pagerStudent = await login('pager-s1@test.io');
  });

  test('modules come 10 per page with page info', async () => {
    const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM modules');
    const res = await page('/api/modules');
    assert.equal(res.status, 200);
    assert.equal(res.body.modules.length, 10);
    assert.deepEqual(res.body.pagination, {
      page: 1,
      limit: 10,
      total: rows[0].n,
      totalPages: Math.ceil(rows[0].n / 10),
    });
  });

  test('page 2 holds the rest, with no overlap', async () => {
    const [first, second] = await Promise.all([page('/api/modules?page=1'), page('/api/modules?page=2')]);
    const total = first.body.pagination.total;
    assert.equal(second.body.modules.length, total - 10);
    const firstIds = new Set(first.body.modules.map((m) => m.id));
    assert.ok(second.body.modules.every((m) => !firstIds.has(m.id)));
  });

  test('a page past the end is empty, not an error', async () => {
    const res = await page('/api/modules?page=99');
    assert.equal(res.status, 200);
    assert.equal(res.body.modules.length, 0);
  });

  test('limit can be changed within 1-100; bad values are rejected', async () => {
    assert.equal((await page('/api/modules?limit=5')).body.modules.length, 5);
    for (const bad of ['limit=0', 'limit=101', 'page=0', 'page=abc', 'limit=2.5']) {
      assert.equal((await page(`/api/modules?${bad}`)).status, 400, bad);
    }
  });

  test("lecturers page through only their own modules", async () => {
    const res = await page('/api/modules?page=2', 'pagerLecturer');
    assert.equal(res.body.pagination.total, 12);
    assert.equal(res.body.modules.length, 2);
    assert.ok(res.body.modules.every((m) => m.lecturer_id === ids.pagerLecturer));
  });

  test('student counts cover every module, on any page', async () => {
    const res = await page('/api/modules?page=2', 'pagerStudent');
    const { rows } = await pool.query('SELECT COUNT(*) FILTER (WHERE is_open)::int AS open FROM modules');
    assert.equal(res.body.counts.rated, 1);
    assert.equal(res.body.counts.open, rows[0].open);
    assert.equal(res.body.counts.todo, rows[0].open - 1);
    // Open modules still to rate come first.
    const first = await page('/api/modules', 'pagerStudent');
    assert.equal(first.body.modules[0].feedback_id, null);
    assert.equal(first.body.modules[0].is_open, true);
  });

  test('users page with a role filter', async () => {
    const res = await page('/api/users?role=student&limit=5&page=2');
    const { rows } = await pool.query("SELECT COUNT(*)::int AS n FROM users WHERE role = 'student'");
    assert.equal(res.status, 200);
    assert.equal(res.body.users.length, 5);
    assert.equal(res.body.pagination.total, rows[0].n);
    assert.ok(res.body.users.every((u) => u.role === 'student'));
  });

  test('summary totals cover every module; the module list is one page', async () => {
    const res = await page('/api/reports/summary', 'pagerLecturer');
    assert.equal(res.body.modules.length, 10);
    assert.equal(res.body.totals.modules, 12);
    assert.equal(res.body.totals.responses, 12);
    assert.equal(res.body.pagination.total, 12);
  });

  test('comments page through, newest first', async () => {
    const id = ids.pagerModules[0];
    const detail = await page(`/api/reports/modules/${id}`, 'pagerLecturer');
    assert.equal(detail.body.comments.length, 10);
    assert.equal(detail.body.pagination.total, 12);

    const rest = await page(`/api/reports/modules/${id}/comments?page=2`, 'pagerLecturer');
    assert.equal(rest.status, 200);
    assert.equal(rest.body.comments.length, 2);
    assert.ok(!JSON.stringify(rest.body).includes('pager-s'), 'still anonymous');

    const other = await page(`/api/reports/modules/${id}/comments`, 'lecturer');
    assert.equal(other.status, 403);
  });
});

describe('keep-alive cron', () => {
  test('GET /api/cron/keep-alive answers without auth and is never cached', async () => {
    const res = await request(app).get('/api/cron/keep-alive');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'awake');
    assert.equal(typeof res.body.uptimeSeconds, 'number');
    assert.equal(res.headers['cache-control'], 'no-store');
  });

  test('the keep-alive timer pings the public URL and survives failures', async () => {
    const { startKeepAlive } = await import('../src/jobs/keepAlive.js');
    const calls = [];
    const ok = startKeepAlive({
      baseUrl: 'https://example.onrender.com',
      fetchImpl: async (url) => (calls.push(url), { ok: true, status: 200 }),
    });
    assert.equal(await ok.ping(), true);
    assert.deepEqual(calls, ['https://example.onrender.com/api/cron/keep-alive']);
    ok.stop();

    const failing = startKeepAlive({
      baseUrl: 'https://example.onrender.com',
      fetchImpl: async () => {
        throw new Error('network down');
      },
    });
    assert.equal(await failing.ping(), false, 'a failed ping is reported, not thrown');
    failing.stop();
  });
});
