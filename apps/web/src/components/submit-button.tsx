'use client';

import { useFormStatus } from 'react-dom';

/** Cannot be pressed twice while its form is being sent. */
export function SubmitButton(
  props: Omit<React.ComponentProps<'button'>, 'type' | 'disabled'>,
) {
  const { pending } = useFormStatus();
  return <button {...props} type="submit" disabled={pending} />;
}
