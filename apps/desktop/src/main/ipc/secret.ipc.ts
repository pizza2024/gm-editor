import { ipcMain, safeStorage, app } from 'electron';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { IPC } from '@workspace/shared';

const SECRETS_FILE = 'secrets.json';

async function readMap(): Promise<Record<string, string>> {
  const file = join(app.getPath('userData'), SECRETS_FILE);
  try {
    const raw = await fs.readFile(file, 'utf8');
    return JSON.parse(raw) as Record<string, string>;
  } catch {
    return {};
  }
}

async function writeMap(map: Record<string, string>): Promise<void> {
  const file = join(app.getPath('userData'), SECRETS_FILE);
  await fs.writeFile(file, JSON.stringify(map, null, 2), { mode: 0o600 });
}

export function registerSecretIpc() {
  ipcMain.handle(IPC.SECRET_GET, async (_e, key: string) => {
    if (!safeStorage.isEncryptionAvailable()) return null;
    const map = await readMap();
    const encrypted = map[key];
    if (!encrypted) return null;
    try {
      return safeStorage.decryptString(Buffer.from(encrypted, 'base64'));
    } catch {
      return null;
    }
  });

  ipcMain.handle(IPC.SECRET_SET, async (_e, key: string, value: string) => {
    if (!safeStorage.isEncryptionAvailable()) {
      throw new Error('OS encryption (safeStorage) is not available on this system');
    }
    const map = await readMap();
    const encrypted = safeStorage.encryptString(value).toString('base64');
    map[key] = encrypted;
    await writeMap(map);
  });

  ipcMain.handle(IPC.SECRET_DELETE, async (_e, key: string) => {
    const map = await readMap();
    delete map[key];
    await writeMap(map);
  });
}
