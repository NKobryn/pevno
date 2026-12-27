'use client';

import { useEffect, useState } from 'react';
import { socket } from '@/lib/socket';

const STATES = {
  connecting: { text: 'З’єднуюся з ігровим сервером…', dot: 'bg-think' },
  online: { text: 'Ігровий сервер на зв’язку', dot: 'bg-guess' },
  offline: { text: 'Ігровий сервер не відповідає', dot: 'bg-sure' },
};

/** Shows whether live games can work right now. */
export function Connection() {
  const [state, setState] = useState<keyof typeof STATES>('connecting');

  useEffect(() => {
    // Being connected is not enough: the server has to answer an event.
    const check = async () => {
      try {
        await socket.timeout(5_000).emitWithAck('clock:read');
        setState('online');
      } catch {
        setState('offline');
      }
    };
    const lose = () => setState('offline');
    socket.on('connect', check);
    socket.on('disconnect', lose);
    socket.on('connect_error', lose);
    socket.connect();
    return () => {
      socket.off('connect', check);
      socket.off('disconnect', lose);
      socket.off('connect_error', lose);
      socket.disconnect();
    };
  }, []);

  const { text, dot } = STATES[state];
  return (
    <p role="status" className="flex items-center gap-2.5">
      <span aria-hidden="true" className={`size-2.5 rounded-full ${dot}`} />
      {text}
    </p>
  );
}
