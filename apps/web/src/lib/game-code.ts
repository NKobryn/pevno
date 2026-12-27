/** "123 456" is easier to read out loud than "123456". */
export const spaced = (code: string) =>
  code.replace(/^(\d{3})(\d{3})$/, '$1 $2');
