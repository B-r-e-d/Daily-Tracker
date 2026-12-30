import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DEFAULT_GOAL_CONFIG } from '../../domain/goals';
import { AuthExpiredError, GoogleDriveClient } from '../googleDriveClient';
import type { SyncPayload } from '../syncMerge';

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('GoogleDriveClient', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset();
  });

  it('returns null from readSyncData when sync-data.json does not exist', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ files: [] }));
    const client = new GoogleDriveClient(async () => 'token-1', fetchMock);
    const data = await client.readSyncData();
    expect(data).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain('spaces=appDataFolder');
  });

  it('creates sync-data.json with POST on first write and updates with PATCH on subsequent writes', async () => {
    const payload: SyncPayload = {
      version: 1,
      updatedAt: '2026-12-30T10:00:00.000Z',
      meals: [],
      dayRatings: [],
      goalConfig: DEFAULT_GOAL_CONFIG,
    };

    // 1st write: list returns empty -> POST creates file-123
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ files: [] }))
      .mockResolvedValueOnce(jsonResponse({ id: 'file-123' }))
      // 2nd write: cached file ID -> PATCH directly
      .mockResolvedValueOnce(jsonResponse({ id: 'file-123' }));

    const client = new GoogleDriveClient(async () => 'token-1', fetchMock);
    await client.writeSyncData(payload);
    expect(fetchMock.mock.calls[1][1]?.method).toBe('POST');

    await client.writeSyncData(payload);
    expect(fetchMock.mock.calls[2][1]?.method).toBe('PATCH');
    expect(String(fetchMock.mock.calls[2][0])).toContain('file-123');
  });

  it('lists, uploads, and downloads photos using photo_<photoId> naming in appDataFolder', async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          files: [
            { id: 'f1', name: 'photo_abc' },
            { id: 'f2', name: 'sync-data.json' },
          ],
        })
      )
      // uploadPhoto checks if exists -> empty -> POST
      .mockResolvedValueOnce(jsonResponse({ files: [] }))
      .mockResolvedValueOnce(jsonResponse({ id: 'f-new' }))
      // downloadPhoto looks up photo_abc -> returns file f1 -> fetches media
      .mockResolvedValueOnce(jsonResponse({ files: [{ id: 'f1', name: 'photo_abc' }] }))
      .mockResolvedValueOnce(new Response(new Blob(['img-bytes'], { type: 'image/webp' }), { status: 200 }));

    const client = new GoogleDriveClient(async () => 'token-1', fetchMock);
    const ids = await client.listPhotoIds();
    expect(ids.has('abc')).toBe(true);
    expect(ids.size).toBe(1);

    await client.uploadPhoto('xyz', new Blob(['hello'], { type: 'image/jpeg' }));
    expect(fetchMock.mock.calls[2][1]?.method).toBe('POST');

    const blob = await client.downloadPhoto('abc');
    expect(blob).not.toBeNull();
  });

  it('throws AuthExpiredError on 401 responses', async () => {
    fetchMock.mockResolvedValueOnce(new Response('Unauthorized', { status: 401 }));
    const client = new GoogleDriveClient(async () => 'expired-token', fetchMock);
    await expect(client.readSyncData()).rejects.toBeInstanceOf(AuthExpiredError);
  });
});
