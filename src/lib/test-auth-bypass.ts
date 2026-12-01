export const TEST_BYPASS_UID = 'test_env_bypass_user';

const AI_STUDIO_TEST_HOST_RE = /^ais-(dev|pre)-[a-z0-9-]+(?:\.[a-z0-9-]+)*\.run\.app$/i;

/**
 * Strictly restricts automatic login bypass to local development and AI Studio
 * test/preview hosts (including regional Cloud Run subdomains such as
 * `ais-dev-*.<region>.run.app` and `ais-pre-*.<region>.run.app`).
 * Production domains (including missingpiecepuzzles.fun and any other custom
 * host) always return false.
 */
export function isTestEnvironmentAllowed(
  hostname: string = typeof window !== 'undefined' ? window.location.hostname : ''
): boolean {
  const host = String(hostname || '').trim().toLowerCase();
  if (!host) return false;
  if (host === 'missingpiecepuzzles.fun' || host.endsWith('.missingpiecepuzzles.fun')) {
    return false;
  }
  if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]') {
    return true;
  }
  return AI_STUDIO_TEST_HOST_RE.test(host);
}

/**
 * Automatically returns true when running in an allowed test environment,
 * and always returns false in production or any other host.
 */
export function isTestAuthBypassActive(): boolean {
  return typeof window !== 'undefined' && isTestEnvironmentAllowed();
}
