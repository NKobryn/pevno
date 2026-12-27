'use client';

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardCode,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { problemsOf } from '@pevno/contract/quiz';
import { useId } from 'react';
import type { Question } from '@/lib/quiz';

export type KeyedQuestion = Question & { key: string };

/** A strip of numbers on a phone, a column with texts on a wide screen. */
export function QuestionList({
  questions,
  selectedKey,
  onSelect,
  onReorder,
}: {
  questions: KeyedQuestion[];
  selectedKey: string;
  onSelect: (key: string) => void;
  onReorder: (questions: KeyedQuestion[]) => void;
}) {
  const id = useId();
  const sensors = useSensors(
    // A short move is still a click.
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // Hold to drag, so that a swipe scrolls the strip.
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 8 },
    }),
    // Enter opens a question, Space picks it up.
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: {
        start: [KeyboardCode.Space],
        cancel: [KeyboardCode.Esc],
        end: [KeyboardCode.Space, KeyboardCode.Enter, KeyboardCode.Tab],
      },
    }),
  );

  const place = (key: string | number) =>
    questions.findIndex((question) => question.key === key);
  const drop = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    onReorder(arrayMove(questions, place(active.id), place(over.id)));
  };

  return (
    <DndContext
      id={id}
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={drop}
      accessibility={{
        screenReaderInstructions: {
          draggable:
            'Пробіл бере питання, стрілки пересувають, пробіл ставить, Escape скасовує.',
        },
        announcements: {
          onDragStart: ({ active }) => `Взято питання ${place(active.id) + 1}.`,
          onDragOver: ({ over }) =>
            over ? `Питання взято, місце ${place(over.id) + 1}.` : undefined,
          onDragEnd: ({ over }) =>
            over ? `Поставлено на місце ${place(over.id) + 1}.` : 'Скасовано.',
          onDragCancel: () => 'Скасовано.',
        },
      }}
    >
      <SortableContext
        items={questions.map(({ key }) => key)}
        strategy={rectSortingStrategy}
      >
        <ol
          aria-label="Питання"
          className="flex gap-2 overflow-x-auto p-1 lg:max-h-[60vh] lg:flex-col lg:overflow-x-hidden lg:overflow-y-auto"
        >
          {questions.map((question, index) => (
            <Tile
              key={question.key}
              question={question}
              number={index + 1}
              isSelected={question.key === selectedKey}
              onSelect={() => onSelect(question.key)}
            />
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  );
}

function Tile({
  question,
  number,
  isSelected,
  onSelect,
}: {
  question: KeyedQuestion;
  number: number;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: question.key });
  const isReady = problemsOf(question).length === 0;

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`shrink-0 ${isDragging ? 'relative z-10' : ''}`}
    >
      <button
        type="button"
        {...listeners}
        aria-describedby={attributes['aria-describedby']}
        aria-current={isSelected ? 'true' : undefined}
        onClick={onSelect}
        className={`flex min-h-12 min-w-12 cursor-grab items-center justify-center gap-3 rounded-xl px-3 text-left select-none [-webkit-touch-callout:none] active:cursor-grabbing lg:w-full lg:justify-start ${
          isSelected
            ? 'bg-paper text-ink'
            : 'bg-felt-deep text-paper hover:bg-felt-line/60'
        } ${isDragging ? 'shadow-xl' : ''}`}
      >
        <span className="font-display font-semibold">{number}</span>
        <span className="sr-only truncate lg:not-sr-only lg:flex-1 lg:truncate">
          {question.text.trim() || 'Нове питання'}
        </span>
        {!isReady && (
          <span className="size-2.5 shrink-0 rounded-full bg-accent ring-1 ring-ink/40">
            <span className="sr-only">не готове</span>
          </span>
        )}
      </button>
    </li>
  );
}
