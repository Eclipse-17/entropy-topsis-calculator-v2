import { useEffect, useState } from 'react';
import { checkHealth } from '../services/api';

/** Status koneksi backend: 'checking' | 'online' | 'offline'. */
export function useApiHealth() {
  const [status, setStatus] = useState('checking');

  useEffect(() => {
    let cancelled = false;
    const run = () =>
      checkHealth()
        .then(() => !cancelled && setStatus('online'))
        .catch(() => !cancelled && setStatus('offline'));
    run();
    const id = setInterval(run, 30000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  return status;
}
