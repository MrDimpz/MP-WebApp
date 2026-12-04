import { useEffect } from 'react';
import StrataApp from '@/strata/App';

export default function StrataPage() {
  useEffect(() => {
    return () => {
      if (localStorage.getItem('mp_site_dark_mode_v2') !== 'false') {
        document.documentElement.classList.add('dark');
      }
    };
  }, []);

  return <StrataApp />;
}
