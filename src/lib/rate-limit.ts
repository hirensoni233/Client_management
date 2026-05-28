interface AttemptState {
  count: number;
  blockedUntil: number;
}

const attempts = new Map<string, AttemptState>();
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;

export function isRateLimited(ip: string) {
  const now = Date.now();
  const state = attempts.get(ip);
  if (!state) return false;

  if (state.blockedUntil > now) {
    return true;
  }

  if (state.blockedUntil <= now && state.count >= MAX_ATTEMPTS) {
    attempts.delete(ip);
  }

  return false;
}

export function markFailedAttempt(ip: string) {
  const now = Date.now();
  const state = attempts.get(ip);

  if (!state) {
    attempts.set(ip, { count: 1, blockedUntil: 0 });
    return;
  }

  state.count += 1;

  if (state.count >= MAX_ATTEMPTS) {
    state.blockedUntil = now + WINDOW_MS;
  }

  attempts.set(ip, state);
}

export function clearAttempts(ip: string) {
  attempts.delete(ip);
}
