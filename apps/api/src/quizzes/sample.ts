import type { Question } from '@pevno/contract/quiz';

/** Questions people often get wrong while being sure: the point of the game. */
export const SAMPLE: { title: string; questions: Question[] } = {
  title: 'Здається, знаю',
  questions: [
    {
      text: 'Яка планета Сонячної системи найгарячіша?',
      options: ['Меркурій', 'Венера', 'Марс', 'Юпітер'],
      right: 1,
      seconds: 20,
      explanation:
        'Меркурій ближчий до Сонця, але щільна атмосфера Венери утримує тепло, і там понад 450 °C.',
      imageId: null,
    },
    {
      text: 'Яке місто є столицею Туреччини?',
      options: ['Стамбул', 'Ізмір', 'Анкара', 'Анталія'],
      right: 2,
      seconds: 15,
      explanation: 'Стамбул найбільший, але столиця з 1923 року — Анкара.',
      imageId: null,
    },
    {
      text: 'Скільки сердець у восьминога?',
      options: ['Одне', 'Два', 'Три', 'Вісім'],
      right: 2,
      seconds: 20,
      explanation:
        'Два женуть кров крізь зябра, а третє — по всьому іншому тілу.',
      imageId: null,
    },
    {
      text: 'Що поверне typeof null у JavaScript?',
      options: ['"null"', '"object"', '"undefined"'],
      right: 1,
      seconds: 20,
      explanation:
        'Це давня помилка мови. Її не виправляють, щоб не зламати наявні сайти.',
      imageId: null,
    },
  ],
};
