import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';

// Loads a GET endpoint and keeps loading and error states explicit, so a failure never looks like "no data".
export default function useData(path) {
  const [state, setState] = useState({ data: null, error: null, loading: !!path });
  const latest = useRef(0);

  const reload = useCallback(async () => {
    if (!path) return null;
    const request = ++latest.current;
    try {
      const data = await api.get(path);
      if (request === latest.current) setState({ data, error: null, loading: false });
      return data;
    } catch (err) {
      if (request === latest.current) setState(s => ({ ...s, error: err.message, loading: false }));
      return null;
    }
  }, [path]);

  useEffect(() => {
    setState({ data: null, error: null, loading: !!path });
    reload();
    return () => { latest.current += 1; };
  }, [path, reload]);

  const setData = useCallback(next => setState(s => ({ ...s, data: typeof next === 'function' ? next(s.data) : next })), []);

  return { ...state, reload, setData };
}
