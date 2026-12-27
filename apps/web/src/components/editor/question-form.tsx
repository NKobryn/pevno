'use client';

import { LIMITS, problemsOf, SECONDS } from '@pevno/contract/quiz';
import { Check, Copy, Plus, Trash2, X } from 'lucide-react';
import { useId } from 'react';
import { PROBLEMS, type Question, withoutOption } from '@/lib/quiz';
import { PictureField } from './picture-field';

export function QuestionForm({
  number,
  question,
  onChange,
  onCopy,
  onRemove,
}: {
  number: number;
  question: Question;
  onChange: (patch: Partial<Question>) => void;
  /** Absent when there is no room for one more. */
  onCopy?: () => void;
  onRemove: () => void;
}) {
  const id = useId();
  const { text, options, right, seconds, explanation, imageId } = question;
  const problems = problemsOf(question);

  return (
    <section aria-labelledby={`${id}-title`} className="card p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={`${id}-title`} className="text-lg font-semibold">
          Питання {number}
        </h2>
        <div className="flex gap-1">
          <button
            type="button"
            disabled={!onCopy}
            onClick={onCopy}
            className="btn min-h-11 px-3 hover:bg-ink/8"
          >
            <Copy className="size-5" aria-hidden="true" />
            <span className="max-sm:sr-only">Копія</span>
          </button>
          <button
            type="button"
            onClick={onRemove}
            className="btn min-h-11 px-3 hover:bg-ink/8"
          >
            <Trash2 className="size-5" aria-hidden="true" />
            <span className="max-sm:sr-only">Видалити</span>
          </button>
        </div>
      </div>

      <textarea
        aria-label="Текст питання"
        placeholder="Наприклад: яка планета найгарячіша?"
        value={text}
        maxLength={LIMITS.text}
        rows={2}
        onChange={(event) => onChange({ text: event.target.value })}
        className="mt-4 field field-sizing-content min-h-20 resize-none text-lg font-medium sm:text-xl"
      />

      <PictureField
        imageId={imageId}
        onChange={(next) => onChange({ imageId: next })}
      />

      <fieldset className="mt-7">
        <legend className="font-semibold">
          Варіанти{' '}
          <span className="font-normal text-ink-soft">
            познач правильний кружечком
          </span>
        </legend>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {options.map((option, index) => (
            <li
              key={index}
              className={`flex items-center rounded-xl border-2 pr-1 focus-within:border-ink ${
                right === index
                  ? 'border-felt bg-felt text-ivory'
                  : 'border-ink/25 bg-white/50'
              }`}
            >
              <label className="grid size-12 shrink-0 cursor-pointer place-items-center">
                <input
                  type="radio"
                  name={`${id}-right`}
                  checked={right === index}
                  onChange={() => onChange({ right: index })}
                  aria-label={`Варіант ${index + 1} правильний`}
                  className="peer sr-only"
                />
                <span className="grid size-6 place-items-center rounded-full border-2 border-current peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-think">
                  {right === index && (
                    <Check
                      className="size-4"
                      strokeWidth={3.5}
                      aria-hidden="true"
                    />
                  )}
                </span>
              </label>
              <input
                aria-label={`Варіант ${index + 1}`}
                placeholder={`Варіант ${index + 1}`}
                value={option}
                maxLength={LIMITS.option}
                onChange={(event) =>
                  onChange({ options: options.with(index, event.target.value) })
                }
                className={`min-h-12 min-w-0 flex-1 bg-transparent font-medium focus:outline-none ${
                  right === index
                    ? 'placeholder:text-mist'
                    : 'placeholder:text-ink-soft'
                }`}
              />
              {options.length > LIMITS.minOptions && (
                <button
                  type="button"
                  aria-label={`Прибрати варіант ${index + 1}`}
                  onClick={() => onChange(withoutOption(question, index))}
                  className="grid size-11 shrink-0 place-items-center rounded-lg opacity-70 hover:opacity-100"
                >
                  <X className="size-5" aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
        {options.length < LIMITS.maxOptions && (
          <button
            type="button"
            onClick={() => onChange({ options: [...options, ''] })}
            className="mt-3 btn min-h-11 px-3 hover:bg-ink/8"
          >
            <Plus className="size-5" aria-hidden="true" />
            Додати варіант
          </button>
        )}
      </fieldset>

      <div className="mt-6 grid gap-6 sm:grid-cols-[11rem_1fr]">
        <label className="block">
          <span className="font-semibold">Час на відповідь</span>
          <select
            value={seconds}
            onChange={(event) =>
              onChange({ seconds: Number(event.target.value) })
            }
            className="mt-2 field"
          >
            {SECONDS.map((value) => (
              <option key={value} value={value}>
                {value} секунд
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="font-semibold">Пояснення</span>{' '}
          <span className="text-ink-soft">гравці побачать після відповіді</span>
          <textarea
            value={explanation}
            maxLength={LIMITS.explanation}
            rows={2}
            onChange={(event) => onChange({ explanation: event.target.value })}
            className="mt-2 field field-sizing-content min-h-20 resize-none"
          />
        </label>
      </div>

      {problems.length > 0 && (
        <p className="mt-6 rounded-xl bg-think/30 px-4 py-3">
          <span className="font-semibold">Щоб питання потрапило в гру:</span>{' '}
          {problems.map((problem) => PROBLEMS[problem]).join(', ')}.
        </p>
      )}
    </section>
  );
}
