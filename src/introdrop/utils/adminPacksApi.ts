import type { QuizPack } from '../types/quiz';

export const INTRODROP_ADMIN_PACKS_UPDATED_EVENT = 'mp-introdrop-admin-packs-updated';

export interface IntroDropAdminCredentials {
  username: string;
  password: string;
}

export function notifyIntroDropAdminPacksUpdated(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(INTRODROP_ADMIN_PACKS_UPDATED_EVENT));
}

export async function fetchAdminIntroDropPacks(): Promise<QuizPack[]> {
  try {
    const res = await fetch('/api/introdrop/packs', {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return [];
    const data = await res.json();
    if (!data?.ok || !Array.isArray(data.packs)) return [];
    return (data.packs as QuizPack[]).map((pack) => ({
      ...pack,
      isStarter: false,
      isAdminPack: true,
      isTemporary: false,
    }));
  } catch {
    return [];
  }
}

export async function saveAdminIntroDropPack(
  pack: QuizPack,
  admin: IntroDropAdminCredentials
): Promise<{ ok: true; pack: QuizPack; packs: QuizPack[] } | { ok: false; error: string }> {
  try {
    const res = await fetch('/api/introdrop/packs', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-User': admin.username,
        'X-Admin-Pass': admin.password,
      },
      body: JSON.stringify({ pack }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.ok || !data?.pack) {
      return {
        ok: false,
        error: String(data?.error || 'Could not save quiz pack to server.'),
      };
    }
    notifyIntroDropAdminPacksUpdated();
    return {
      ok: true,
      pack: { ...(data.pack as QuizPack), isStarter: false, isAdminPack: true, isTemporary: false },
      packs: Array.isArray(data.packs)
        ? (data.packs as QuizPack[]).map((p) => ({
            ...p,
            isStarter: false,
            isAdminPack: true,
            isTemporary: false,
          }))
        : [],
    };
  } catch {
    return {
      ok: false,
      error: 'Network error while saving quiz pack.',
    };
  }
}

export async function deleteAdminIntroDropPack(
  packId: string,
  admin: IntroDropAdminCredentials
): Promise<{ ok: true; packs: QuizPack[] } | { ok: false; error: string }> {
  try {
    const res = await fetch(`/api/introdrop/packs/${encodeURIComponent(packId)}`, {
      method: 'DELETE',
      headers: {
        'X-Admin-User': admin.username,
        'X-Admin-Pass': admin.password,
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        error: String(data?.error || 'Could not delete quiz pack.'),
      };
    }
    notifyIntroDropAdminPacksUpdated();
    return {
      ok: true,
      packs: Array.isArray(data.packs)
        ? (data.packs as QuizPack[]).map((p) => ({
            ...p,
            isStarter: false,
            isAdminPack: true,
            isTemporary: false,
          }))
        : [],
    };
  } catch {
    return {
      ok: false,
      error: 'Network error while deleting quiz pack.',
    };
  }
}
