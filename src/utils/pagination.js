// Server-side pagination helpers.
// List endpoints accept ?page=1&limit=10 (validated by `pageQuery` in validators/schemas.js)
// and answer with { <items>, pagination: { page, limit, total, totalPages } }.

export const DEFAULT_PAGE_SIZE = 10;
export const MAX_PAGE_SIZE = 100;

/** { page, limit } → SQL LIMIT / OFFSET values. */
export const toLimitOffset = ({ page, limit }) => ({ limit, offset: (page - 1) * limit });

/** Metadata the client needs to draw page controls. */
export const pageMeta = ({ page, limit }, total) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
});
