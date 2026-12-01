import { useLocation } from 'react-router';
import { InteractiveStreamGate } from '@/components/interactive-games/interactive-stream-gate';
import FeudInteractiveApp from '@/feudint/App';

export default function FeudGamePage() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const isOverlay =
    location.pathname.endsWith('/overlay') || params.get('overlay') === '1';

  if (isOverlay) {
    return <FeudInteractiveApp />;
  }

  return (
    <InteractiveStreamGate
      gameTitle="Feud Live"
      gameSlug="feudint"
      hideMobileMenuButton
    >
      <FeudInteractiveApp />
    </InteractiveStreamGate>
  );
}
