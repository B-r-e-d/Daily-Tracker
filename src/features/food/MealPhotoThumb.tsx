import React, { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { useStorage } from '../../storage/StorageContext';

export const MealPhotoThumb: React.FC<{
  photoId: string;
  size?: number;
  onClick?: () => void;
}> = ({ photoId, size = 48, onClick }) => {
  const storage = useStorage();
  const [url, setUrl] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    setMissing(false);
    storage.getPhoto(photoId).then((blob) => {
      if (!active) return;
      if (!blob) {
        setMissing(true);
        setUrl(null);
        return;
      }
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [photoId, storage]);

  if (missing) {
    return (
      <div
        title="Photo not included in backup"
        style={{
          width: size,
          height: size,
          borderRadius: 12,
          backgroundColor: 'var(--md-sys-color-surface-container-highest)',
          color: 'var(--md-sys-color-on-surface-variant)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <ImageOff size={18} />
      </div>
    );
  }

  if (!url) {
    return (
      <div
        style={{
          width: size,
          height: size,
          borderRadius: 12,
          backgroundColor: 'var(--md-sys-color-surface-container-high)',
          flexShrink: 0,
        }}
      />
    );
  }

  if (onClick) {
    return (
      <button
        type="button"
        aria-label="View meal photo"
        onClick={onClick}
        style={{
          padding: 0,
          border: 'none',
          background: 'transparent',
          borderRadius: 12,
          overflow: 'hidden',
          width: size,
          height: size,
          flexShrink: 0,
          cursor: 'pointer',
          display: 'inline-flex',
        }}
      >
        <img
          src={url}
          alt="Meal photo"
          style={{
            width: size,
            height: size,
            objectFit: 'cover',
            display: 'block',
          }}
        />
      </button>
    );
  }

  return (
    <img
      src={url}
      alt="Meal photo"
      style={{
        width: size,
        height: size,
        borderRadius: 12,
        objectFit: 'cover',
        flexShrink: 0,
      }}
    />
  );
};
