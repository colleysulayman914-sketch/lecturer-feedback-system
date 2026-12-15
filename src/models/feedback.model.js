import { query } from '../config/db.js';

export const CRITERIA = ['clarity', 'engagement', 'preparation', 'support', 'overall'];

export const findById = async (id) => {
  const { rows } = await query('SELECT * FROM feedback WHERE id = $1', [id]);
  return rows[0] ?? null;
};

export const listByStudent = async (studentId) => {
  const { rows } = await query(
    `SELECT f.id, f.module_id, m.code AS module_code, m.title AS module_title,
            u.name AS lecturer_name,
            f.clarity, f.engagement, f.preparation, f.support, f.overall,
            f.comment, f.created_at, f.updated_at
     FROM feedback f
     JOIN modules m    ON m.id = f.module_id
     LEFT JOIN users u ON u.id = m.lecturer_id
     WHERE f.student_id = $1
     ORDER BY f.updated_at DESC`,
    [studentId],
  );
  return rows;
};

export const create = async (studentId, data) => {
  const { rows } = await query(
    `INSERT INTO feedback (module_id, student_id, clarity, engagement, preparation, support, overall, comment)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [
      data.moduleId,
      studentId,
      data.clarity,
      data.engagement,
      data.preparation,
      data.support,
      data.overall,
      data.comment ?? null,
    ],
  );
  return rows[0];
};

export const update = async (id, data) => {
  const { rows } = await query(
    `UPDATE feedback SET
       clarity     = COALESCE($2, clarity),
       engagement  = COALESCE($3, engagement),
       preparation = COALESCE($4, preparation),
       support     = COALESCE($5, support),
       overall     = COALESCE($6, overall),
       comment     = CASE WHEN $7 THEN $8 ELSE comment END,
       updated_at  = NOW()
     WHERE id = $1
     RETURNING *`,
    [
      id,
      data.clarity ?? null,
      data.engagement ?? null,
      data.preparation ?? null,
      data.support ?? null,
      data.overall ?? null,
      Object.hasOwn(data, 'comment'),
      data.comment ?? null,
    ],
  );
  return rows[0] ?? null;
};

export const remove = async (id) => {
  const { rowCount } = await query('DELETE FROM feedback WHERE id = $1', [id]);
  return rowCount > 0;
};

/**
 * Aggregated, anonymous results for a set of modules.
 * Returns one row per module with averages and response count.
 */
export const summaryForModules = async (moduleIds, { limit = null, offset = 0 } = {}) => {
  const { rows } = await query(
    `SELECT m.id AS module_id, m.code, m.title, m.semester, m.is_open,
            u.name AS lecturer_name,
            COUNT(f.id)::int                       AS responses,
            ROUND(AVG(f.clarity), 2)::float        AS clarity,
            ROUND(AVG(f.engagement), 2)::float     AS engagement,
            ROUND(AVG(f.preparation), 2)::float    AS preparation,
            ROUND(AVG(f.support), 2)::float        AS support,
            ROUND(AVG(f.overall), 2)::float        AS overall
     FROM modules m
     LEFT JOIN users u    ON u.id = m.lecturer_id
     LEFT JOIN feedback f ON f.module_id = m.id
     WHERE m.id = ANY($1::int[])
     GROUP BY m.id, u.name
     ORDER BY m.code, m.id
     LIMIT $2 OFFSET $3`,
    [moduleIds, limit, offset],
  );
  return rows;
};

/** Averages over every response in a set of modules (for the dashboard totals). */
export const totalsForModules = async (moduleIds) => {
  const { rows } = await query(
    `SELECT COUNT(*)::int                       AS responses,
            ROUND(AVG(clarity), 2)::float        AS clarity,
            ROUND(AVG(engagement), 2)::float     AS engagement,
            ROUND(AVG(preparation), 2)::float    AS preparation,
            ROUND(AVG(support), 2)::float        AS support,
            ROUND(AVG(overall), 2)::float        AS overall
     FROM feedback
     WHERE module_id = ANY($1::int[])`,
    [moduleIds],
  );
  return rows[0];
};

/** Distribution of overall ratings (1..5) for a module. */
export const distributionForModule = async (moduleId) => {
  const { rows } = await query(
    `SELECT s.score, COUNT(f.id)::int AS count
     FROM generate_series(1, 5) AS s(score)
     LEFT JOIN feedback f ON f.overall = s.score AND f.module_id = $1
     GROUP BY s.score
     ORDER BY s.score`,
    [moduleId],
  );
  return rows;
};

/**
 * Anonymous comments: only the text, overall score and date.
 * Student identity is deliberately not selected.
 */
export const commentsForModule = async (moduleId, { limit = null, offset = 0 } = {}) => {
  const hasComment = "module_id = $1 AND comment IS NOT NULL AND comment <> ''";
  const [{ rows }, { rows: count }] = await Promise.all([
    query(
      `SELECT overall, comment, updated_at
       FROM feedback
       WHERE ${hasComment}
       ORDER BY updated_at DESC, id DESC
       LIMIT $2 OFFSET $3`,
      [moduleId, limit, offset],
    ),
    query(`SELECT COUNT(*)::int AS total FROM feedback WHERE ${hasComment}`, [moduleId]),
  ]);
  return { rows, total: count[0].total };
};
