import { useLocation } from 'react-router';
import { InteractiveStreamGate } from '@/components/interactive-games/interactive-stream-gate';
import GrandWheelInteractiveApp from '@/grandwheelint/App';

export default function GrandWheelGamePage() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const isOverlay =
    location.pathname.endsWith('/overlay') || params.get('overlay') === '1';

  if (isOverlay) {
    return <GrandWheelInteractiveApp />;
  }

  return (
    <InteractiveStreamGate
      gameTitle="Grand Wheel Live"
      gameSlug="grandwheelint"
      hideMobileMenuButton
    >
      <GrandWheelInteractiveApp />
    </InteractiveStreamGate>
  );
}
