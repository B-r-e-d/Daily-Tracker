export async function compressPhoto(
  file: File,
  maxEdge = 1280,
  quality = 0.75
): Promise<Blob> {
  // Fallback in non-canvas environments
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return file;
  }

  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Failed to decode photo'));
      img.src = url;
    });

    const { naturalWidth: w, naturalHeight: h } = img;
    const scale = Math.min(1, maxEdge / Math.max(w, h, 1));
    const targetW = Math.max(1, Math.round(w * scale));
    const targetH = Math.max(1, Math.round(h * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Prefer WebP if browser supports it, else JPEG
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(
        (b) => {
          if (b) resolve(b);
          else canvas.toBlob((jb) => resolve(jb), 'image/jpeg', quality);
        },
        'image/webp',
        quality
      );
    });

    return blob ?? file;
  } finally {
    URL.revokeObjectURL(url);
  }
}
