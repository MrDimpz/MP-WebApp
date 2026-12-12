import { Suspense, lazy } from 'react';

const CollabCrosswordApp = lazy(() => import('../collabcrossword/App'));

export default function ColossalCoopRoute() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen w-full bg-[#11031A] text-[#F5F3F7] flex flex-col items-center justify-center gap-4 px-6 text-center">
          <img
            src="/assets/aistudio/3d_logo_944e5372.png"
            alt="Colossal Co-Op"
            referrerPolicy="no-referrer"
            className="w-20 h-20 object-contain drop-shadow-[0_12px_28px_rgba(246,201,21,0.35)]"
          />
          <div className="space-y-1">
            <h1 className="text-xl font-extrabold tracking-tight text-[#F6C915]">
              Loading Colossal Co-Op...
            </h1>
            <p className="text-sm text-purple-200/80">
              Syncing the live collaborative crossword atlas, ink colour palette, and team chat.
            </p>
          </div>
        </div>
      }
    >
      <CollabCrosswordApp />
    </Suspense>
  );
}
