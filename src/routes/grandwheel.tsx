import { useEffect } from 'react';
import GrandWheelApp from '@/grandwheel/App';

export default function GrandWheelPage() {
  useEffect(() => {
    return () => {
      if (localStorage.getItem('mp_site_dark_mode_v2') !== 'false') {
        document.documentElement.classList.add('dark');
      }
    };
  }, []);

  return <GrandWheelApp />;
}
