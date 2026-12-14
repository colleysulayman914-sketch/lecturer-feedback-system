import { z } from 'zod';

const trimmed = (min, max) => z.string().trim().min(min).max(max);
const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address'));
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters'); // bcrypt limit
const score = z.coerce.number().int().min(1).max(5);
const id = z.coerce.number().int().positive();

export const idParam = z.object({ id });

export const registerSchema = z.object({
  name: trimmed(2, 100),
  email,
  password,
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required'),
});

export const createUserSchema = z.object({
  name: trimmed(2, 100),
  email,
  password,
  role: z.enum(['student', 'lecturer', 'admin']),
});

export const updateUserSchema = createUserSchema.partial();

export const userListQuery = z.object({
  role: z.enum(['student', 'lecturer', 'admin']).optional(),
});

export const createModuleSchema = z.object({
  code: trimmed(2, 20).transform((s) => s.toUpperCase()),
  title: trimmed(2, 150),
  semester: trimmed(1, 40).optional(),
  lecturerId: id.nullable().optional(),
  isOpen: z.boolean().optional(),
});

export const updateModuleSchema = createModuleSchema.partial();

const comment = z
  .string()
  .trim()
  .max(1000, 'Comments are limited to 1000 characters')
  .transform((s) => (s === '' ? null : s))
  .nullable()
  .optional();

export const createFeedbackSchema = z.object({
  moduleId: id,
  clarity: score,
  engagement: score,
  preparation: score,
  support: score,
  overall: score,
  comment,
});

export const updateFeedbackSchema = createFeedbackSchema.omit({ moduleId: true }).partial();
