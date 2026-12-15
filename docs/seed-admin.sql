-- Lectern: create the first admin account.
-- Run once in the Neon SQL Editor (or psql) on a database that has the tables.
--
-- 1. Change the name, email and password below (password: at least 8 characters).
-- 2. Run it. Running it again changes nothing if that email already exists.
-- 3. Log in with that email and password. The admin can then add lecturers,
--    students and modules from the dashboard.
--
-- The password is hashed with bcrypt inside Postgres (pgcrypto), the same
-- format the app uses, so the plain password is never stored.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

INSERT INTO users (name, email, password_hash, role)
VALUES (
  'Admin',                                     -- name
  lower(trim('admin@uni.test')),               -- email
  crypt('Password123!', gen_salt('bf', 12)),   -- password
  'admin'
)
ON CONFLICT (email) DO NOTHING
RETURNING id, name, email, role;
