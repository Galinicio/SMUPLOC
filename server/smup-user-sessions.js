import { randomBytes } from 'node:crypto';

export const SMUP_SESSION_COOKIE = 'smuploc_smup_session';

export function createSmupUserSessionStore({ ttlMs = 3 * 60 * 60 * 1000, now = Date.now } = {}) {
  const sessions = new Map();

  function pruneExpired() {
    const current = now();
    for (const [id, session] of sessions) {
      if (session.expiresAt <= current) {
        session.client.logout();
        sessions.delete(id);
      }
    }
  }

  return {
    create(client) {
      pruneExpired();
      const id = randomBytes(32).toString('base64url');
      const expiresAt = now() + ttlMs;
      sessions.set(id, { client, expiresAt });
      return { id, expiresAt };
    },
    get(id) {
      if (typeof id !== 'string' || !id) return null;
      pruneExpired();
      const session = sessions.get(id);
      if (!session) return null;
      return session;
    },
    destroy(id) {
      const session = sessions.get(id);
      if (session) session.client.logout();
      return sessions.delete(id);
    },
    size() {
      pruneExpired();
      return sessions.size;
    }
  };
}

export function readCookie(header, name) {
  if (typeof header !== 'string') return null;
  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() === name) {
      try { return decodeURIComponent(part.slice(separator + 1).trim()); }
      catch { return null; }
    }
  }
  return null;
}
