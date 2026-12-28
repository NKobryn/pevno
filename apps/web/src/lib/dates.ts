const KYIV = { timeZone: 'Europe/Kyiv' } as const;

export const day = new Intl.DateTimeFormat('uk', {
  day: 'numeric',
  month: 'long',
  ...KYIV,
});

export const dateTime = new Intl.DateTimeFormat('uk', {
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
  ...KYIV,
});
