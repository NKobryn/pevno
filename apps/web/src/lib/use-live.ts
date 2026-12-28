import { useEffect, useEffectEvent, useState } from 'react';
import { syncClock } from './clock';
import { setSeated, socket } from './socket';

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
      setSeated(true);
      setIsOnline(true);
    } catch {
      // The server is there but did not answer: connect anew.
      setSeated(false);
      setIsOnline(false);
      socket.disconnect().connect();
    }
  });

  useEffect(() => {
    const connected = () => void greet();
    const lost = () => {
      setSeated(false);
      setIsOnline(false);
    };
    socket.on('connect', connected);
    socket.on('disconnect', lost);
    // A phone that wakes up does not know yet that its connection is dead.
    const wake = () => {
      if (document.visibilityState !== 'visible') return;
      if (socket.connected) void greet();
      else socket.connect();
    };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    socket.connect();
    return () => {
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
      socket.off('connect', connected);
      socket.off('disconnect', lost);
      setSeated(false);
      socket.disconnect();
    };
  }, []);

  return isOnline;
}
