-- Lecturer Feedback System schema (PostgreSQL)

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

-- One feedback entry per student per module.
-- student_id is stored so a student can edit their own entry and cannot
-- submit twice, but it is NEVER returned by the lecturer report endpoints.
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
