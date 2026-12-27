import type { Problem, Question } from '@pevno/contract/quiz';

export type { Problem, Question };

export interface QuizDraft {
  title: string;
  questions: Question[];
}

export interface QuizSummary {
  id: string;
  title: string;
  updatedAt: string;
  questionCount: number;
  unfinished: number;
}

export const UNTITLED = 'Без назви';

export const PROBLEMS: Record<Problem, string> = {
  'no-text': 'напиши питання',
  'empty-option': 'заповни або прибери порожній варіант',
  'same-options': 'зроби варіанти різними',
  'no-right': 'познач правильну відповідь',
};

export const emptyQuestion = (): Question => ({
  text: '',
  options: ['', ''],
  right: null,
  seconds: 20,
  explanation: '',
  imageId: null,
});

/** Without one option. The right answer stays with its text, not its place. */
export function withoutOption(question: Question, index: number): Question {
  const { right } = question;
  return {
    ...question,
    options: question.options.filter((_, i) => i !== index),
    right:
      right === null || right === index
        ? null
        : right > index
          ? right - 1
          : right,
  };
}

const rules = new Intl.PluralRules('uk');

/** 1 питання, 2 питання, 5 питань. */
export function questionsCount(count: number): string {
  const rule = rules.select(count);
  return `${count} ${rule === 'one' || rule === 'few' ? 'питання' : 'питань'}`;
}
