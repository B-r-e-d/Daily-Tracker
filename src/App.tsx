import React, { useEffect, useState } from 'react';
import { BarChart3, HeartPulse, Settings, Smile } from 'lucide-react';
import { ElasticScrollContainer } from './components/ElasticScrollContainer';
import { NavigationBar } from './components/m3/NavigationBar';
import { todayKey } from './domain/dateUtils';
import { DayTab } from './features/day/DayTab';
import { FoodTab } from './features/food/FoodTab';
import { OnboardingWizard } from './features/onboarding/OnboardingWizard';
import { SettingsTab } from './features/settings/SettingsTab';
import { StatsTab } from './features/stats/StatsTab';
import { getAndroidDynamicSeedColor } from './native/dynamicColor';
import { subscribeAppResume } from './native/healthConnect';
import { StorageProvider, useSyncController } from './storage/StorageContext';
import {
  applyThemePreferences,
  loadThemePreferences,
  saveThemePreferences,
  type ThemePreferences,
} from './theme/m3Theme';

type TabId = 'food' | 'day' | 'stats' | 'settings';

const AppShell: React.FC<{
  themePrefs: ThemePreferences;
  onThemeChange: (next: ThemePreferences) => void;
}> = ({ themePrefs, onThemeChange }) => {
  const { setupPrefs } = useSyncController();
  const [activeTab, setActiveTab] = useState<TabId>('food');
  const [date, setDate] = useState<string>(() => todayKey());

  if (!setupPrefs.setupComplete) {
    return (
      <>
        <div className="m3-top-safe-scrim" aria-hidden="true" />
        <OnboardingWizard onComplete={() => setActiveTab('food')} />
      </>
    );
  }

  return (
    <>
      <div className="m3-top-safe-scrim" aria-hidden="true" />
      <ElasticScrollContainer className="app-shell">
        {activeTab === 'food' && <FoodTab key="tab-food" date={date} onDateChange={setDate} />}
        {activeTab === 'day' && <DayTab key="tab-day" date={date} onDateChange={setDate} />}
        {activeTab === 'stats' && <StatsTab key="tab-stats" />}
        {activeTab === 'settings' && (
          <SettingsTab key="tab-settings" themePrefs={themePrefs} onThemeChange={onThemeChange} />
        )}
      </ElasticScrollContainer>

      <NavigationBar<TabId>
        activeId={activeTab}
        onSelect={setActiveTab}
        items={[
          { id: 'food', label: 'Health', icon: <HeartPulse size={20} /> },
          { id: 'day', label: 'Day', icon: <Smile size={20} /> },
          { id: 'stats', label: 'Stats', icon: <BarChart3 size={20} /> },
          { id: 'settings', label: 'Settings', icon: <Settings size={20} /> },
        ]}
      />
    </>
  );
};

export const App: React.FC = () => {
  const [themePrefs, setThemePrefs] = useState<ThemePreferences>(() => loadThemePreferences());
  const [dynamicSeedHex, setDynamicSeedHex] = useState<string | null>(null);

  useEffect(() => {
    if (!themePrefs.useWallpaperColor) {
      setDynamicSeedHex(null);
      return;
    }

    let cancelled = false;
    const refreshDynamicSeed = async () => {
      const hex = await getAndroidDynamicSeedColor();
      if (!cancelled) setDynamicSeedHex(hex);
    };

    void refreshDynamicSeed();
    const unsubscribe = subscribeAppResume(() => {
      void refreshDynamicSeed();
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [themePrefs.useWallpaperColor]);

  useEffect(() => {
    applyThemePreferences(themePrefs, dynamicSeedHex);
    saveThemePreferences(themePrefs);

    if (themePrefs.mode !== 'system' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => applyThemePreferences(themePrefs, dynamicSeedHex);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [themePrefs, dynamicSeedHex]);

  return (
    <StorageProvider>
      <AppShell themePrefs={themePrefs} onThemeChange={setThemePrefs} />
    </StorageProvider>
  );
};

export default App;
