import { InteractiveStreamGate } from '@/components/interactive-games/interactive-stream-gate';
import FeudInteractiveApp from '@/feudint/App';

export default function FeudGamePage() {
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
