import { useEffect, useEffectEvent, useState } from 'react';
import { syncClock } from './clock';
import { socket } from './socket';

/**
 * Keeps the live connection while the screen is open. After every new
 * connection the server knows nothing about this tab, so `introduce` tells it
 * again who is here: this is how phones return after sleep.
 */
export function useLive(introduce: () => Promise<void>): boolean {
  const [isOnline, setIsOnline] = useState(false);

  const greet = useEffectEvent(async () => {
    try {
      await syncClock();
      await introduce();
      setIsOnline(true);
    } catch {
      // The server is there but did not answer: connect anew.
      setIsOnline(false);
      socket.disconnect().connect();
    }
  });

  useEffect(() => {
    const connected = () => void greet();
    const lost = () => setIsOnline(false);
    socket.on('connect', connected);
    socket.on('disconnect', lost);
    socket.connect();
    return () => {
      socket.off('connect', connected);
      socket.off('disconnect', lost);
      socket.disconnect();
    };
  }, []);

  return isOnline;
}
