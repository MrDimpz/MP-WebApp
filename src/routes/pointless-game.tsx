import { useLocation } from 'react-router';
import { InteractiveStreamGate } from '@/components/interactive-games/interactive-stream-gate';
import PointlessInteractiveApp from '@/pointlessint/App';

export default function PointlessGamePage() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const isOverlay =
    location.pathname.endsWith('/overlay') || params.get('overlay') === '1';

  if (isOverlay) {
    return <PointlessInteractiveApp />;
  }

  return (
    <InteractiveStreamGate
      gameTitle="Pointless Live"
      gameSlug="pointlessint"
      hideMobileMenuButton
    >
      <PointlessInteractiveApp />
    </InteractiveStreamGate>
  );
}
