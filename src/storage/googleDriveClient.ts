import type { SyncPayload } from './syncMerge';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3/files';
const SYNC_FILENAME = 'sync-data.json';
const PHOTO_PREFIX = 'photo_';

export class AuthExpiredError extends Error {
  constructor(message = 'Google Drive session expired. Please reconnect.') {
    super(message);
    this.name = 'AuthExpiredError';
  }
}

interface DriveFileList {
  files?: Array<{ id: string; name: string }>;
}

export class GoogleDriveClient {
  private getToken: () => Promise<string>;
  private fetchImpl: typeof fetch;
  private syncFileIdCache: string | null = null;

  constructor(getToken: () => Promise<string>, fetchImpl: typeof fetch = fetch.bind(globalThis)) {
    this.getToken = getToken;
    this.fetchImpl = fetchImpl;
  }

  clearCache(): void {
    this.syncFileIdCache = null;
  }

  private async authedFetch(url: string, init: RequestInit = {}): Promise<Response> {
    const token = await this.getToken();
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${token}`);
    const res = await this.fetchImpl(url, { ...init, headers });
    if (res.status === 401) {
      throw new AuthExpiredError();
    }
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Google Drive API error (${res.status}): ${errText || res.statusText}`);
    }
    return res;
  }

  private async findFileIdByName(name: string): Promise<string | null> {
    const safeName = name.replace(/'/g, "\\'");
    const q = encodeURIComponent(`name='${safeName}' and 'appDataFolder' in parents and trashed=false`);
    const url = `${DRIVE_API_BASE}?spaces=appDataFolder&fields=files(id,name)&q=${q}`;
    const res = await this.authedFetch(url);
    const data = (await res.json()) as DriveFileList;
    return data.files?.[0]?.id ?? null;
  }

  async readSyncData(): Promise<SyncPayload | null> {
    const fileId = this.syncFileIdCache ?? (await this.findFileIdByName(SYNC_FILENAME));
    if (!fileId) return null;
    this.syncFileIdCache = fileId;

    const res = await this.authedFetch(`${DRIVE_API_BASE}/${fileId}?alt=media`);
    const parsed = (await res.json()) as SyncPayload;
    return parsed;
  }

  async writeSyncData(payload: SyncPayload): Promise<void> {
    const jsonBody = JSON.stringify(payload);
    const existingId = this.syncFileIdCache ?? (await this.findFileIdByName(SYNC_FILENAME));

    if (existingId) {
      await this.authedFetch(`${DRIVE_UPLOAD_BASE}/${existingId}?uploadType=media`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: jsonBody,
      });
      this.syncFileIdCache = existingId;
      return;
    }

    const boundary = 'daily_tracker_sync_boundary';
    const metadata = JSON.stringify({
      name: SYNC_FILENAME,
      parents: ['appDataFolder'],
      mimeType: 'application/json',
    });
    const multipartBody =
      `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${metadata}\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: application/json\r\n\r\n` +
      `${jsonBody}\r\n` +
      `--${boundary}--`;

    const res = await this.authedFetch(`${DRIVE_UPLOAD_BASE}?uploadType=multipart&fields=id`, {
      method: 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body: multipartBody,
    });
    const created = (await res.json()) as { id?: string };
    if (created.id) this.syncFileIdCache = created.id;
  }

  async listPhotoIds(): Promise<Set<string>> {
    const q = encodeURIComponent(`name contains '${PHOTO_PREFIX}' and 'appDataFolder' in parents and trashed=false`);
    const url = `${DRIVE_API_BASE}?spaces=appDataFolder&pageSize=1000&fields=files(id,name)&q=${q}`;
    const res = await this.authedFetch(url);
    const data = (await res.json()) as DriveFileList;
    const ids = new Set<string>();
    for (const f of data.files ?? []) {
      if (f.name.startsWith(PHOTO_PREFIX)) {
        ids.add(f.name.slice(PHOTO_PREFIX.length));
      }
    }
    return ids;
  }

  async uploadPhoto(photoId: string, blob: Blob): Promise<void> {
    const fileName = `${PHOTO_PREFIX}${photoId}`;
    const existingId = await this.findFileIdByName(fileName);
    const mimeType = blob.type || 'image/jpeg';

    if (existingId) {
      await this.authedFetch(`${DRIVE_UPLOAD_BASE}/${existingId}?uploadType=media`, {
        method: 'PATCH',
        headers: { 'Content-Type': mimeType },
        body: blob,
      });
      return;
    }

    const form = new FormData();
    form.append(
      'metadata',
      new Blob(
        [JSON.stringify({ name: fileName, parents: ['appDataFolder'], mimeType })],
        { type: 'application/json' }
      )
    );
    form.append('file', blob);

    await this.authedFetch(`${DRIVE_UPLOAD_BASE}?uploadType=multipart&fields=id`, {
      method: 'POST',
      body: form,
    });
  }

  async downloadPhoto(photoId: string): Promise<Blob | null> {
    const fileId = await this.findFileIdByName(`${PHOTO_PREFIX}${photoId}`);
    if (!fileId) return null;
    const res = await this.authedFetch(`${DRIVE_API_BASE}/${fileId}?alt=media`);
    return res.blob();
  }

  async deletePhoto(photoId: string): Promise<void> {
    const fileId = await this.findFileIdByName(`${PHOTO_PREFIX}${photoId}`);
    if (!fileId) return;
    await this.authedFetch(`${DRIVE_API_BASE}/${fileId}`, { method: 'DELETE' });
  }
}
