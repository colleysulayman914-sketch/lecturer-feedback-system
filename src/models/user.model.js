import { query } from '../config/db.js';

// Columns that are safe to send to clients (never the password hash).
const PUBLIC_COLUMNS = 'id, name, email, role, created_at';

export const findByEmail = async (email) => {
  const { rows } = await query('SELECT * FROM users WHERE email = $1', [email]);
  return rows[0] ?? null;
};

export const findById = async (id) => {
  const { rows } = await query(`SELECT ${PUBLIC_COLUMNS} FROM users WHERE id = $1`, [id]);
  return rows[0] ?? null;
};

/** One page of users (optionally one role) plus the total count. */
export const list = async ({ role = null, limit = null, offset = 0 } = {}) => {
  const [{ rows }, { rows: count }] = await Promise.all([
    query(
      `SELECT ${PUBLIC_COLUMNS} FROM users
       WHERE ($1::text IS NULL OR role = $1)
       ORDER BY role, name, id
       LIMIT $2 OFFSET $3`,
      [role, limit, offset],
    ),
    query('SELECT COUNT(*)::int AS total FROM users WHERE ($1::text IS NULL OR role = $1)', [role]),
  ]);
  return { rows, total: count[0].total };
};

export const create = async ({ name, email, passwordHash, role }) => {
  const { rows } = await query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, $4)
     RETURNING ${PUBLIC_COLUMNS}`,
    [name, email, passwordHash, role],
  );
  return rows[0];
};

export const update = async (id, { name, email, role, passwordHash }) => {
  const { rows } = await query(
    `UPDATE users SET
       name          = COALESCE($2, name),
       email         = COALESCE($3, email),
       role          = COALESCE($4, role),
       password_hash = COALESCE($5, password_hash)
     WHERE id = $1
     RETURNING ${PUBLIC_COLUMNS}`,
    [id, name ?? null, email ?? null, role ?? null, passwordHash ?? null],
  );
  return rows[0] ?? null;
};

export const remove = async (id) => {
  const { rowCount } = await query('DELETE FROM users WHERE id = $1', [id]);
  return rowCount > 0;
};
