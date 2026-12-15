// Small in-memory status shown on GET /api/health, so a deploy can be checked
// without opening the hosting dashboard. Never put secrets in here.
export const status = {
  commit: (process.env.RENDER_GIT_COMMIT ?? process.env.GIT_COMMIT ?? 'local').slice(0, 7),
  startedAt: new Date().toISOString(),
};
