import { useEffect } from 'react';
import FlipGridSoloApp from '@/flipgrid/App';

export default function FlipGridSoloPage() {
  useEffect(() => {
    return () => {
      if (localStorage.getItem('mp_site_dark_mode_v2') !== 'false') {
        document.documentElement.classList.add('dark');
      }
    };
  }, []);

  return <FlipGridSoloApp />;
}
