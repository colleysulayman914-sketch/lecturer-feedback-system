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

export const list = async ({ role } = {}) => {
  const { rows } = role
    ? await query(`SELECT ${PUBLIC_COLUMNS} FROM users WHERE role = $1 ORDER BY name`, [role])
    : await query(`SELECT ${PUBLIC_COLUMNS} FROM users ORDER BY role, name`);
  return rows;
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
