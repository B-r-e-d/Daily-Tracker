import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export interface NativeExportResult {
  uri: string;
  displayPath: string;
  filename: string;
}

/**
 * Writes a JSON backup file natively on Android/iOS.
 * Prefers Documents/DailyTracker/<filename>, falling back cleanly to Cache/<filename>
 * if scoped storage denies writing to Documents.
 */
export async function writeNativeBackupFile(
  filename: string,
  json: string
): Promise<NativeExportResult> {
  const docsPath = `DailyTracker/${filename}`;
  try {
    const res = await Filesystem.writeFile({
      path: docsPath,
      data: json,
      directory: Directory.Documents,
      encoding: Encoding.UTF8,
      recursive: true,
    });
    return {
      uri: res.uri,
      displayPath: `Documents/${docsPath}`,
      filename,
    };
  } catch {
    const fallbackRes = await Filesystem.writeFile({
      path: filename,
      data: json,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
      recursive: true,
    });
    return {
      uri: fallbackRes.uri,
      displayPath: `Cache/${filename}`,
      filename,
    };
  }
}

/**
 * Opens the native Android/iOS Share sheet for an exported backup file.
 * Silently ignores user cancellation; re-throws real errors.
 */
export async function shareNativeBackupFile(exported: NativeExportResult): Promise<void> {
  try {
    await Share.share({
      title: exported.filename,
      url: exported.uri,
      dialogTitle: 'Save or share backup',
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
    if (msg.includes('cancel') || msg.includes('dismiss') || msg.includes('abort')) {
      return;
    }
    throw err;
  }
}
