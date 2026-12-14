-- Lectern demo data for the Neon SQL Editor.
-- Safe to run more than once: creates missing tables, only ADDS missing rows.
-- All demo accounts use the password: Password123!

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(100)  NOT NULL,
  email         VARCHAR(255)  NOT NULL UNIQUE,
  password_hash VARCHAR(255)  NOT NULL,
  role          VARCHAR(20)   NOT NULL CHECK (role IN ('student', 'lecturer', 'admin')),
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS modules (
  id          SERIAL PRIMARY KEY,
  code        VARCHAR(20)  NOT NULL UNIQUE,
  title       VARCHAR(150) NOT NULL,
  semester    VARCHAR(40),
  lecturer_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  is_open     BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS feedback (
  id           SERIAL PRIMARY KEY,
  module_id    INTEGER     NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
  student_id   INTEGER     NOT NULL REFERENCES users(id)   ON DELETE CASCADE,
  clarity      SMALLINT    NOT NULL CHECK (clarity     BETWEEN 1 AND 5),
  engagement   SMALLINT    NOT NULL CHECK (engagement  BETWEEN 1 AND 5),
  preparation  SMALLINT    NOT NULL CHECK (preparation BETWEEN 1 AND 5),
  support      SMALLINT    NOT NULL CHECK (support     BETWEEN 1 AND 5),
  overall      SMALLINT    NOT NULL CHECK (overall     BETWEEN 1 AND 5),
  comment      TEXT        CHECK (char_length(comment) <= 1000),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (module_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_modules_lecturer ON modules(lecturer_id);
CREATE INDEX IF NOT EXISTS idx_feedback_module  ON feedback(module_id);

INSERT INTO users (name, email, password_hash, role) VALUES
  ('Ada Admin', 'admin@uni.test', '$2b$10$cTVuP8wXY8oE9R4j5JI7RuNNoMY1IlvZdGUoVHMOUvKW3i7r9Zwaa', 'admin'),
  ('Dr. Grace Hopper', 'g.hopper@uni.test', '$2b$10$cTVuP8wXY8oE9R4j5JI7RuNNoMY1IlvZdGUoVHMOUvKW3i7r9Zwaa', 'lecturer'),
  ('Prof. Alan Turing', 'a.turing@uni.test', '$2b$10$cTVuP8wXY8oE9R4j5JI7RuNNoMY1IlvZdGUoVHMOUvKW3i7r9Zwaa', 'lecturer'),
  ('Dr. Katherine Johnson', 'k.johnson@uni.test', '$2b$10$cTVuP8wXY8oE9R4j5JI7RuNNoMY1IlvZdGUoVHMOUvKW3i7r9Zwaa', 'lecturer'),
  ('Sam Student', 'sam@uni.test', '$2b$10$cTVuP8wXY8oE9R4j5JI7RuNNoMY1IlvZdGUoVHMOUvKW3i7r9Zwaa', 'student'),
  ('Lina Okafor', 'lina@uni.test', '$2b$10$cTVuP8wXY8oE9R4j5JI7RuNNoMY1IlvZdGUoVHMOUvKW3i7r9Zwaa', 'student'),
  ('Tomás Reyes', 'tomas@uni.test', '$2b$10$cTVuP8wXY8oE9R4j5JI7RuNNoMY1IlvZdGUoVHMOUvKW3i7r9Zwaa', 'student'),
  ('Mei Chen', 'mei@uni.test', '$2b$10$cTVuP8wXY8oE9R4j5JI7RuNNoMY1IlvZdGUoVHMOUvKW3i7r9Zwaa', 'student')
ON CONFLICT (email) DO NOTHING;

INSERT INTO modules (code, title, semester, lecturer_id)
SELECT v.code, v.title, v.semester, u.id
FROM (VALUES
  ('WEB201', 'Full-Stack Web Development', 'Fall 2026', 'g.hopper@uni.test'),
  ('CS210', 'Data Structures & Algorithms', 'Fall 2026', 'a.turing@uni.test'),
  ('CS305', 'Theory of Computation', 'Fall 2026', 'a.turing@uni.test'),
  ('MAT220', 'Applied Mathematics', 'Fall 2026', 'k.johnson@uni.test'),
  ('DB240', 'Database Systems', 'Spring 2027', 'g.hopper@uni.test')
) AS v(code, title, semester, lecturer_email)
JOIN users u ON u.email = v.lecturer_email
ON CONFLICT (code) DO NOTHING;

INSERT INTO feedback (module_id, student_id, clarity, engagement, preparation, support, overall, comment)
SELECT m.id, u.id, v.c, v.e, v.p, v.s, v.o, v.comment
FROM (VALUES
  ('lina@uni.test', 'WEB201', 5, 5, 4, 5, 5, 'Live coding sessions made Express finally click for me.'),
  ('tomas@uni.test', 'WEB201', 4, 5, 5, 4, 5, 'Great examples, though the deployment lecture went a bit fast.'),
  ('mei@uni.test', 'WEB201', 4, 4, 5, 5, 4, NULL::text),
  ('lina@uni.test', 'CS210', 3, 3, 4, 3, 3, 'Content is solid but more worked examples would help.'),
  ('tomas@uni.test', 'CS210', 4, 3, 4, 4, 4, 'Office hours were really useful.'),
  ('mei@uni.test', 'CS305', 5, 4, 5, 4, 5, 'Challenging but very well explained.'),
  ('tomas@uni.test', 'MAT220', 5, 5, 5, 5, 5, 'Best lecturer this semester!'),
  ('mei@uni.test', 'MAT220', 4, 5, 4, 5, 5, 'Always happy to answer questions after class.')
) AS v(email, code, c, e, p, s, o, comment)
JOIN users u   ON u.email = v.email
JOIN modules m ON m.code = v.code
ON CONFLICT (module_id, student_id) DO NOTHING;

-- Check: should list 8 users
SELECT email, role FROM users ORDER BY role, email;
