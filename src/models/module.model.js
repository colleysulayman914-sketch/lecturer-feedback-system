import { query } from '../config/db.js';

const SELECT_WITH_LECTURER = `
  SELECT m.id, m.code, m.title, m.semester, m.is_open, m.created_at,
         m.lecturer_id, u.name AS lecturer_name
  FROM modules m
  LEFT JOIN users u ON u.id = m.lecturer_id`;

export const list = async () => {
  const { rows } = await query(`${SELECT_WITH_LECTURER} ORDER BY m.code`);
  return rows;
};

/** Modules plus whether this student has already left feedback (and its id). */
export const listForStudent = async (studentId) => {
  const { rows } = await query(
    `SELECT m.id, m.code, m.title, m.semester, m.is_open,
            m.lecturer_id, u.name AS lecturer_name,
            f.id AS feedback_id
     FROM modules m
     LEFT JOIN users u    ON u.id = m.lecturer_id
     LEFT JOIN feedback f ON f.module_id = m.id AND f.student_id = $1
     ORDER BY m.code`,
    [studentId],
  );
  return rows;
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
