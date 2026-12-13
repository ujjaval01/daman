import { useEffect } from 'react';
import { api } from '../services/api';
import { useAuthStore } from '../store/useAuthStore';

export function useAuthInit() {
  const { setUser, setInitialized, setLoading } = useAuthStore();

  useEffect(() => {
    let active = true;
    const init = async () => {
      setLoading(true);
      try {
        const { user } = await api.getMe();
        if (active) setUser(user);
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) {
          setLoading(false);
          setInitialized(true);
        }
      }
    };
    init();
    return () => {
      active = false;
    };
  }, [setUser, setInitialized, setLoading]);
}
