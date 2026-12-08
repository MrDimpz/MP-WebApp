import { useEffect } from 'react';
import PointlessSoloApp from '@/pointless/App';

export default function PointlessSoloPage() {
  useEffect(() => {
    return () => {
      if (localStorage.getItem('mp_site_dark_mode_v2') !== 'false') {
        document.documentElement.classList.add('dark');
      }
    };
  }, []);

  return <PointlessSoloApp />;
}
