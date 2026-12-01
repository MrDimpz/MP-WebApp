import InkStreamApp from '../inkstream/App';
import { InteractiveStreamGate } from '../components/interactive-games/interactive-stream-gate';
import { isVerifiedRegisteredUser, useUnifiedAuth } from '../lib/unified-game-auth';

function getInkStreamBypassMode(): 'overlay' | 'streamerPopup' | null {
  if (typeof window === 'undefined') return null;
  if (window.location.pathname.endsWith('/overlay')) return 'overlay';
  const params = new URLSearchParams(window.location.search);
  if (params.get('overlay') === '1') return 'overlay';
  if (params.get('streamerPopup') === '1') return 'streamerPopup';
  return null;
}

export function InkStreamGamePage() {
  const { user, authReady } = useUnifiedAuth();
  const bypassMode = getInkStreamBypassMode();

  if (bypassMode === 'overlay') {
    return <InkStreamApp />;
  }

  if (bypassMode === 'streamerPopup' && authReady && isVerifiedRegisteredUser(user)) {
    return <InkStreamApp />;
  }

  return (
    <InteractiveStreamGate gameTitle="InkStream" gameSlug="inkstream">
      <InkStreamApp />
    </InteractiveStreamGate>
  );
}

export default InkStreamGamePage;
