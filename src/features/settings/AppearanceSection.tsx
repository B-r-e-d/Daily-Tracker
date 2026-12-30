import React, { useEffect, useRef, useState } from 'react';
import { Palette, Smartphone, Upload } from 'lucide-react';
import { Card } from '../../components/m3/Card';
import { TonalButton } from '../../components/m3/Button';
import { SegmentedButton } from '../../components/m3/SegmentedButton';
import { isDynamicColorSupported } from '../../native/dynamicColor';
import {
  PRESET_SEEDS,
  extractSeedFromImage,
  type ThemeMode,
  type ThemePreferences,
} from '../../theme/m3Theme';

interface AppearanceSectionProps {
  prefs: ThemePreferences;
  onChange: (next: ThemePreferences) => void;
}

export const AppearanceSection: React.FC<AppearanceSectionProps> = ({ prefs, onChange }) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [extracting, setExtracting] = useState(false);
  const [dynamicSupported, setDynamicSupported] = useState(false);

  useEffect(() => {
    let active = true;
    void isDynamicColorSupported().then((ok) => {
      if (active) setDynamicSupported(ok);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleWallpaperUpload = async (file: File) => {
    setExtracting(true);
    try {
      const hex = await extractSeedFromImage(file);
      onChange({ ...prefs, seedHex: hex, useWallpaperColor: false });
    } finally {
      setExtracting(false);
    }
  };

  return (
    <Card variant="filled" padding={18} style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
        <Palette size={18} style={{ color: 'var(--md-sys-color-primary)' }} />
        <h3 className="md-title-medium" style={{ margin: 0 }}>
          Appearance & Material You
        </h3>
      </div>

      {/* 4-way theme selector */}
      <div style={{ marginBottom: 16 }}>
        <div className="md-label-large" style={{ marginBottom: 8 }}>
          Theme Mode
        </div>
        <div style={{ overflowX: 'auto' }}>
          <SegmentedButton<ThemeMode>
            ariaLabel="Theme mode"
            value={prefs.mode}
            onChange={(mode) => onChange({ ...prefs, mode })}
            options={[
              { value: 'system', label: 'System' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
              { value: 'amoled', label: 'AMOLED' },
            ]}
          />
        </div>
      </div>

      {/* Live Android Material You Wallpaper Toggle */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          padding: '12px 14px',
          borderRadius: 14,
          backgroundColor: 'var(--md-sys-color-surface-container-low)',
          marginBottom: 16,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
          <Smartphone size={18} style={{ color: 'var(--md-sys-color-primary)', marginTop: 2, flexShrink: 0 }} />
          <div>
            <div className="md-label-large">Match phone wallpaper (Material You)</div>
            <div className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
              {dynamicSupported
                ? 'Automatically adapts accents to your Android 12+ wallpaper (AMOLED stays true black).'
                : 'Available in the Android app. In browsers, pick a seed or upload a wallpaper below.'}
            </div>
          </div>
        </div>
        <input
          type="checkbox"
          role="switch"
          aria-label="Match phone wallpaper (Material You)"
          checked={Boolean(prefs.useWallpaperColor)}
          disabled={!dynamicSupported}
          onChange={(e) => onChange({ ...prefs, useWallpaperColor: e.target.checked })}
          style={{ width: 22, height: 22, accentColor: 'var(--md-sys-color-primary)', cursor: dynamicSupported ? 'pointer' : 'not-allowed' }}
        />
      </div>

      {/* Dynamic Color Engine */}
      <div style={{ opacity: prefs.useWallpaperColor && dynamicSupported ? 0.55 : 1 }}>
        <div className="md-label-large" style={{ marginBottom: 8 }}>
          Material You Color Seed
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
          {PRESET_SEEDS.map((preset) => {
            const active =
              !prefs.useWallpaperColor &&
              prefs.seedHex.toLowerCase() === preset.hex.toLowerCase();
            return (
              <button
                key={preset.hex}
                type="button"
                title={preset.name}
                aria-label={`Color ${preset.name}`}
                onClick={() => onChange({ ...prefs, seedHex: preset.hex, useWallpaperColor: false })}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 9999,
                  border: active ? '3px solid var(--md-sys-color-on-surface)' : '2px solid transparent',
                  backgroundColor: preset.hex,
                  cursor: 'pointer',
                  transform: active ? 'scale(1.1)' : 'scale(1)',
                  transition: 'transform 160ms var(--md-sys-motion-easing-emphasized)',
                }}
              />
            );
          })}

          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              minHeight: 40,
              padding: '0 12px',
              borderRadius: 9999,
              border: '1px solid var(--md-sys-color-outline-variant)',
              backgroundColor: 'var(--md-sys-color-surface-container-low)',
              cursor: 'pointer',
            }}
          >
            <input
              type="color"
              aria-label="Custom seed color"
              value={prefs.seedHex}
              onChange={(e) => onChange({ ...prefs, seedHex: e.target.value, useWallpaperColor: false })}
              style={{ width: 22, height: 22, border: 'none', background: 'none', cursor: 'pointer' }}
            />
            <span className="md-label-medium">{prefs.seedHex.toUpperCase()}</span>
          </label>
        </div>

        <TonalButton
          type="button"
          icon={<Upload size={16} />}
          disabled={extracting}
          onClick={() => fileRef.current?.click()}
        >
          {extracting ? 'Extracting palette...' : 'Match Wallpaper Image'}
        </TonalButton>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleWallpaperUpload(f);
          }}
        />
      </div>
    </Card>
  );
};
