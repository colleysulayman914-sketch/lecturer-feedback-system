import { badRequest } from '../utils/httpError.js';

/**
 * Validate (and sanitise) part of the request against a zod schema.
 * The parsed value replaces the raw one, so controllers only see clean data.
 * Usage: validate(schema)            -> req.body
 *        validate(schema, 'params')  -> req.params
 *        validate(schema, 'query')   -> req.validatedQuery (req.query is read-only in Express 5)
 */
export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source] ?? {});
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return next(badRequest(details[0]?.message ?? 'Invalid input', details));
  }
  if (source === 'query') {
    req.validatedQuery = result.data;
  } else {
    req[source] = result.data;
  }
  next();
};
