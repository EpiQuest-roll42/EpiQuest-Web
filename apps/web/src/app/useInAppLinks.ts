import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { inAppPath } from './inAppLinks';

export function useInAppLinks(): void {
  const navigate = useNavigate();

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const path = inAppPath(event, window.location);
      if (path === null) {
        return;
      }
      event.preventDefault();
      void navigate(path);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [navigate]);
}
