import { query } from '../config/db.js';

const SELECT_WITH_LECTURER = `
  SELECT m.id, m.code, m.title, m.semester, m.is_open, m.created_at,
         m.lecturer_id, u.name AS lecturer_name
  FROM modules m
  LEFT JOIN users u ON u.id = m.lecturer_id`;

/**
 * One page of modules (optionally only one lecturer's) plus the total count.
 * limit = null returns every row (Postgres treats LIMIT NULL as no limit).
 */
export const list = async ({ lecturerId = null, limit = null, offset = 0 } = {}) => {
  const [{ rows }, { rows: count }] = await Promise.all([
    query(
      `${SELECT_WITH_LECTURER}
       WHERE ($1::int IS NULL OR m.lecturer_id = $1)
       ORDER BY m.code, m.id
       LIMIT $2 OFFSET $3`,
      [lecturerId, limit, offset],
    ),
    query('SELECT COUNT(*)::int AS total FROM modules WHERE ($1::int IS NULL OR lecturer_id = $1)', [lecturerId]),
  ]);
  return { rows, total: count[0].total };
};

/** Ids of the modules a user may see reports for: all for admins, their own for lecturers. */
export const idsVisibleTo = async ({ role, id }) => {
  const { rows } = await query(
    'SELECT id FROM modules WHERE $1 OR lecturer_id = $2 ORDER BY code',
    [role === 'admin', id],
  );
  return rows.map((r) => r.id);
};

/**
 * One page of modules for a student, with whether they already left feedback (and its id).
 * Sorted by what needs doing: open without feedback first, then rated, then closed.
 * `counts` covers every module, so the dashboard totals stay right on any page.
 */
export const listForStudent = async (studentId, { limit = null, offset = 0 } = {}) => {
  const [{ rows }, { rows: counts }] = await Promise.all([
    query(
      `SELECT m.id, m.code, m.title, m.semester, m.is_open,
              m.lecturer_id, u.name AS lecturer_name,
              f.id AS feedback_id
       FROM modules m
       LEFT JOIN users u    ON u.id = m.lecturer_id
       LEFT JOIN feedback f ON f.module_id = m.id AND f.student_id = $1
       ORDER BY CASE WHEN m.is_open AND f.id IS NULL THEN 0 WHEN f.id IS NOT NULL THEN 1 ELSE 2 END,
                m.code, m.id
       LIMIT $2 OFFSET $3`,
      [studentId, limit, offset],
    ),
    query(
      `SELECT COUNT(*)::int                                          AS total,
              COUNT(*) FILTER (WHERE m.is_open)::int                 AS open,
              COUNT(f.id)::int                                       AS rated,
              COUNT(*) FILTER (WHERE m.is_open AND f.id IS NULL)::int AS todo
       FROM modules m
       LEFT JOIN feedback f ON f.module_id = m.id AND f.student_id = $1`,
      [studentId],
    ),
  ]);
  const { total, ...rest } = counts[0];
  return { rows, total, counts: rest };
};

export const findById = async (id) => {
  const { rows } = await query(`${SELECT_WITH_LECTURER} WHERE m.id = $1`, [id]);
  return rows[0] ?? null;
};

export const create = async ({ code, title, semester, lecturerId, isOpen }) => {
  const { rows } = await query(
    `INSERT INTO modules (code, title, semester, lecturer_id, is_open)
     VALUES ($1, $2, $3, $4, COALESCE($5, TRUE))
     RETURNING id`,
    [code, title, semester ?? null, lecturerId ?? null, isOpen ?? null],
  );
  return findById(rows[0].id);
};

export const update = async (id, fields) => {
  // lecturer_id may be explicitly set to null (unassign), so handle it separately.
  const hasLecturer = Object.hasOwn(fields, 'lecturerId');
  const { rows } = await query(
    `UPDATE modules SET
       code        = COALESCE($2, code),
       title       = COALESCE($3, title),
       semester    = COALESCE($4, semester),
       is_open     = COALESCE($5, is_open),
       lecturer_id = CASE WHEN $6 THEN $7::int ELSE lecturer_id END
     WHERE id = $1
     RETURNING id`,
    [
      id,
      fields.code ?? null,
      fields.title ?? null,
      fields.semester ?? null,
      fields.isOpen ?? null,
      hasLecturer,
      fields.lecturerId ?? null,
    ],
  );
  return rows[0] ? findById(id) : null;
};

export const remove = async (id) => {
  const { rowCount } = await query('DELETE FROM modules WHERE id = $1', [id]);
  return rowCount > 0;
};
