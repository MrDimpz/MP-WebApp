import { useEffect } from 'react';
import FeudSoloApp from '@/feud/App';

export default function FeudSoloPage() {
  useEffect(() => {
    return () => {
      if (localStorage.getItem('mp_site_dark_mode_v2') !== 'false') {
        document.documentElement.classList.add('dark');
      }
    };
  }, []);

  return <FeudSoloApp />;
}
