import { z } from 'zod';

export const nameField = z
  .string()
  .trim()
  .min(1, 'Enter your name')
  .max(40, 'Use 40 characters or fewer');

/** Supabase refuses passwords longer than 72 characters. */
export const newPasswordField = z
  .string()
  .min(10, 'Use at least 10 characters')
  .max(72, 'Use 72 characters or fewer');

export const NOT_REPEATED = 'The two passwords are not the same';
