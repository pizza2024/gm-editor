/**
 * Credential management. The renderer stores nothing sensitive; the host
 * (Electron or VSCode) provides an onAuth callback that resolves
 * username/password from secure storage.
 */

export interface Credentials {
  username: string;
  password: string;
}

export type AuthCallback = (url: string) => Promise<Credentials | undefined>;

export function fromMap(map: Map<string, Credentials>): AuthCallback {
  return async (url: string) => {
    if (map.has(url)) return map.get(url);
    try {
      const u = new URL(url);
      const hostKey = `${u.protocol}//${u.host}`;
      if (map.has(hostKey)) return map.get(hostKey);
    } catch {
      // ignore
    }
    return undefined;
  };
}

export const noAuth: AuthCallback = async () => undefined;
