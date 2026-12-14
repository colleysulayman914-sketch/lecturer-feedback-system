import { HttpError } from '../utils/httpError.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';

export const notFoundHandler = (req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.originalUrl} not found` });
};

// Postgres error codes we can translate into friendly HTTP errors.
const PG_ERRORS = {
  23505: [409, 'That record already exists'], // unique_violation
  23503: [400, 'A referenced record does not exist'], // foreign_key_violation
  23514: [400, 'A value is out of the allowed range'], // check_violation
  '22P02': [400, 'Invalid value'], // invalid_text_representation
};

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, _next) => {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, details: err.details });
  }

  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body is not valid JSON' });
  }

  if (err?.code && PG_ERRORS[err.code]) {
    const [status, message] = PG_ERRORS[err.code];
    return res.status(status).json({ error: message });
  }

  logger.error(`${req.method} ${req.originalUrl}`, err);
  res.status(500).json({
    error: 'Something went wrong on our side',
    ...(env.isProduction ? {} : { debug: err?.message }),
  });
};
