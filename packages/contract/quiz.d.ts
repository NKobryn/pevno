export declare const LIMITS: {
  readonly quizzes: number;
  readonly questions: number;
  readonly title: number;
  readonly text: number;
  readonly option: number;
  readonly explanation: number;
  readonly minOptions: number;
  readonly maxOptions: number;
  /** In one game. */
  readonly players: number;
  readonly playerName: number;
};

/** How long a question may stay open. */
export declare const SECONDS: readonly number[];

export interface Question {
  text: string;
  options: string[];
  /** Index of the right option; null until it is chosen. */
  right: number | null;
  seconds: number;
  /** Shown after the answer. */
  explanation: string;
  imageId: string | null;
}

export type Problem = 'no-text' | 'empty-option' | 'same-options' | 'no-right';

/**
 * What stops a question from being played. Drafts are saved with problems:
 * nobody should lose half a question because the other half is not ready.
 */
export declare function problemsOf(
  question: Pick<Question, 'text' | 'options' | 'right'>,
): Problem[];
