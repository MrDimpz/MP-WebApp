import { InteractiveStreamGate } from '@/components/interactive-games/interactive-stream-gate';
import IntroDropApp from '@/introdrop/App';

export default function IntroDropGamePage() {
  return (
    <InteractiveStreamGate
      gameTitle="IntroDrop Live"
      gameSlug="introdrop"
      hideMobileMenuButton
    >
      <IntroDropApp />
    </InteractiveStreamGate>
  );
}
