import { LIMITS, SECONDS } from '@pevno/contract/quiz';
import { z } from 'zod';

export const idParam = z.uuid();

export const createBody = z.object({
  /** Start from a ready quiz instead of an empty one. */
  sample: z.boolean().default(false),
});
export type CreateBody = z.infer<typeof createBody>;

const line = (max: number) => z.string().trim().max(max);

const question = z
  .object({
    text: line(LIMITS.text),
    options: z
      .array(line(LIMITS.option))
      .min(LIMITS.minOptions)
      .max(LIMITS.maxOptions),
    right: z.int().min(0).nullable(),
    seconds: z.literal([...SECONDS]),
    explanation: line(LIMITS.explanation),
    imageId: z.uuid().nullable(),
  })
  .refine(({ right, options }) => right === null || right < options.length, {
    path: ['right'],
    error: 'There is no such option',
  });

/** The whole quiz at once. Drafts are fine: see `problemsOf`. */
export const saveBody = z.object({
  /** The version this edit started from. */
  version: z.int().positive(),
  title: line(LIMITS.title),
  questions: z.array(question).max(LIMITS.questions),
});
export type SaveBody = z.infer<typeof saveBody>;
