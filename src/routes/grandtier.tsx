import { useEffect } from 'react';
import GrandTierApp from '@/grandtier/App';

export default function GrandTierPage() {
  useEffect(() => {
    return () => {
      if (localStorage.getItem('mp_site_dark_mode_v2') !== 'false') {
        document.documentElement.classList.add('dark');
      }
    };
  }, []);

  return <GrandTierApp />;
}
