// Small in-memory status shown on GET /api/health, so a deploy can be checked
// without opening the hosting dashboard. Never put secrets in here.
export const status = {
  commit: (process.env.RENDER_GIT_COMMIT ?? process.env.GIT_COMMIT ?? 'local').slice(0, 7),
  startedAt: new Date().toISOString(),
  seed: { state: 'not-run', detail: null },
};

export const setSeedStatus = (state, detail = null) => {
  status.seed = { state, detail: detail ? String(detail).slice(0, 300) : null };
};
