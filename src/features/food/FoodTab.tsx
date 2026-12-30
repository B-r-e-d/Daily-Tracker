import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { DateSwitcher } from '../../components/DateSwitcher';
import { Fab } from '../../components/m3/Button';
import { PhotoLightbox, type LightboxPhotoItem } from '../../components/m3/PhotoLightbox';
import { Snackbar } from '../../components/m3/Snackbar';
import { shiftDateKey, todayKey } from '../../domain/dateUtils';
import {
  DEFAULT_GOAL_CONFIG,
  resolveCalorieGoal,
  resolveProteinGoal,
  resolveStepGoal,
} from '../../domain/goals';
import { mergeStepsIntoRating } from '../../domain/stats';
import type { DayRating, GoalConfig, MealEntry, MealSlot } from '../../domain/types';
import {
  triggerDelete,
  triggerGoalHit,
  triggerSuccess,
} from '../../native/feedback';
import {
  getLastStepSyncTime,
  isHealthConnectAvailable,
  subscribeAppResume,
  syncStepsRangeIntoStorage,
} from '../../native/healthConnect';
import { compressPhoto } from '../../storage/photoUtils';
import { useStorage } from '../../storage/StorageContext';
import { DailySummaryCard } from './DailySummaryCard';
import { MealEntrySheet, type MealDraft } from './MealEntrySheet';
import { MealSlotCard } from './MealSlotCard';
import { StepsCard } from './StepsCard';

const ORDERED_SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'extra'];

interface FoodTabProps {
  date: string;
  onDateChange: (nextDate: string) => void;
}

export const FoodTab: React.FC<FoodTabProps> = ({ date, onDateChange }) => {
  const storage = useStorage();
  const [meals, setMeals] = useState<MealEntry[]>([]);
  const [recentMeals, setRecentMeals] = useState<MealEntry[]>([]);
  const [dayRating, setDayRating] = useState<DayRating | null>(null);
  const [goalConfig, setGoalConfig] = useState<GoalConfig>(DEFAULT_GOAL_CONFIG);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [activeSlot, setActiveSlot] = useState<MealSlot>('breakfast');
  const [editingMeal, setEditingMeal] = useState<MealEntry | null>(null);
  const [pendingDelete, setPendingDelete] = useState<MealEntry | null>(null);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [canSyncSteps, setCanSyncSteps] = useState(false);
  const [syncingSteps, setSyncingSteps] = useState(false);
  const pendingDeleteRef = useRef<MealEntry | null>(null);

  const commitDelete = useCallback(
    async (meal: MealEntry) => {
      await storage.deleteMeal(meal.id);
      if (meal.photoId) {
        try {
          await storage.deletePhoto(meal.photoId);
        } catch {
          // Photo may already be absent or shared
        }
      }
    },
    [storage]
  );

  const flushPendingDelete = useCallback(() => {
    const pending = pendingDeleteRef.current;
    if (!pending) return;
    pendingDeleteRef.current = null;
    setPendingDelete(null);
    void commitDelete(pending);
  }, [commitDelete]);

  useEffect(() => {
    return () => {
      const pending = pendingDeleteRef.current;
      if (pending) {
        pendingDeleteRef.current = null;
        void commitDelete(pending);
      }
    };
  }, [date, commitDelete]);

  const loadData = useCallback(async () => {
    const startRecent = shiftDateKey(date, -14);
    const [dayMeals, historyMeals, cfg, rating] = await Promise.all([
      storage.getMealsByDate(date),
      storage.getMealsInRange(startRecent, date),
      storage.getGoalConfig(),
      storage.getDayRating(date),
    ]);
    const pendingId = pendingDeleteRef.current?.id;
    setMeals(pendingId ? dayMeals.filter((m) => m.id !== pendingId) : dayMeals);
    setRecentMeals(pendingId ? historyMeals.filter((m) => m.id !== pendingId) : historyMeals);
    setGoalConfig(cfg);
    setDayRating(rating && !rating.deletedAt ? rating : null);
  }, [date, storage]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Check Health Connect availability & run silent auto-sync on open and foreground resume
  useEffect(() => {
    let cancelled = false;

    const runSilentAutoSync = async () => {
      const available = await isHealthConnectAvailable();
      if (cancelled) return;
      setCanSyncSteps(available);
      if (!available) return;

      const today = todayKey();
      const end = date > today ? date : today;
      const start = shiftDateKey(end, -7);
      const res = await syncStepsRangeIntoStorage(storage, start, end, { silent: true });
      if (!cancelled && res.synced && res.daysUpdated > 0) {
        await loadData();
      }
    };

    void runSilentAutoSync();
    const unsubscribe = subscribeAppResume(() => {
      void runSilentAutoSync();
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [storage, date, loadData]);

  const yesterdayKey = useMemo(() => shiftDateKey(date, -1), [date]);
  const yesterdayBySlot = useMemo(() => {
    const map: Record<MealSlot, MealEntry[]> = {
      breakfast: [],
      lunch: [],
      dinner: [],
      extra: [],
    };
    for (const m of recentMeals) {
      if (m.date === yesterdayKey && !m.deletedAt) {
        map[m.slot].push(m);
      }
    }
    return map;
  }, [recentMeals, yesterdayKey]);

  const dayPhotos = useMemo<LightboxPhotoItem[]>(() => {
    const ordered: LightboxPhotoItem[] = [];
    for (const slot of ORDERED_SLOTS) {
      for (const m of meals) {
        if (m.slot === slot && m.photoId) {
          ordered.push({
            photoId: m.photoId,
            label: m.label,
            slot: m.slot,
            calories: m.calories,
            protein: m.protein,
          });
        }
      }
    }
    return ordered;
  }, [meals]);

  const handleOpenPhoto = (photoId: string) => {
    const idx = dayPhotos.findIndex((p) => p.photoId === photoId);
    if (idx >= 0) setLightboxIdx(idx);
  };

  const totalCalories = meals.reduce((s, m) => s + m.calories, 0);
  const totalProtein = meals.reduce((s, m) => s + m.protein, 0);
  const calorieGoal = resolveCalorieGoal(date, goalConfig);
  const proteinTarget = resolveProteinGoal(date, goalConfig);
  const stepTarget = resolveStepGoal(date, goalConfig);
  const currentSteps =
    dayRating && typeof dayRating.steps === 'number' ? dayRating.steps : null;

  const handleSaveSteps = async (nextSteps: number | undefined) => {
    const wasHit = typeof currentSteps === 'number' && currentSteps >= stepTarget;
    const latest = await storage.getDayRating(date);
    const merged = mergeStepsIntoRating(date, latest, nextSteps);
    await storage.saveDayRating(merged);
    await loadData();
    if (typeof nextSteps === 'number' && nextSteps >= stepTarget && !wasHit) {
      triggerGoalHit();
    } else {
      triggerSuccess();
    }
  };

  const handleManualStepSync = async () => {
    setSyncingSteps(true);
    try {
      const today = todayKey();
      const end = date > today ? date : today;
      const isFirstSync = !getLastStepSyncTime();
      const lookbackDays = isFirstSync ? 30 : 7;
      const start = shiftDateKey(end, -lookbackDays);
      const res = await syncStepsRangeIntoStorage(storage, start, end, { silent: false });
      await loadData();
      if (res.synced) {
        triggerSuccess();
      }
    } finally {
      setSyncingSteps(false);
    }
  };

  const handleSaveMeal = async (draft: MealDraft, newPhotoFile: File | null) => {
    const prevProtein = totalProtein;
    const prevEntry = draft.id ? meals.find((m) => m.id === draft.id) : undefined;
    const nextProtein = prevProtein - (prevEntry?.protein ?? 0) + draft.protein;

    let photoId = draft.photoId;
    if (newPhotoFile) {
      const compressed = await compressPhoto(newPhotoFile, 1280, 0.75);
      photoId = await storage.savePhoto(compressed);
    }
    const now = new Date().toISOString();
    await storage.saveMeal({
      id: draft.id ?? '',
      date: draft.date,
      slot: draft.slot,
      label: draft.label,
      photoId,
      calories: draft.calories,
      protein: draft.protein,
      createdAt: draft.createdAt ?? now,
      updatedAt: now,
    });
    await loadData();

    if (prevProtein < proteinTarget && nextProtein >= proteinTarget) {
      triggerGoalHit();
    } else {
      triggerSuccess();
    }
  };

  const handleCopyYesterday = async (slot: MealSlot) => {
    const sourceMeals = yesterdayBySlot[slot];
    if (sourceMeals.length === 0) return;
    const now = new Date().toISOString();
    for (const src of sourceMeals) {
      await storage.saveMeal({
        id: '',
        date,
        slot,
        label: src.label,
        calories: src.calories,
        protein: src.protein,
        createdAt: now,
        updatedAt: now,
      });
    }
    await loadData();
    triggerSuccess();
  };

  const handleDeleteMeal = (meal: MealEntry) => {
    triggerDelete();
    if (pendingDeleteRef.current && pendingDeleteRef.current.id !== meal.id) {
      const prev = pendingDeleteRef.current;
      pendingDeleteRef.current = null;
      void commitDelete(prev);
    }

    setMeals((prev) => prev.filter((m) => m.id !== meal.id));
    pendingDeleteRef.current = meal;
    setPendingDelete(meal);
  };

  const handleUndoDelete = () => {
    const restored = pendingDeleteRef.current;
    if (!restored) return;
    pendingDeleteRef.current = null;
    setPendingDelete(null);
    setMeals((prev) => {
      if (prev.some((m) => m.id === restored.id)) return prev;
      return [...prev, restored].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    });
    triggerSuccess();
  };

  return (
    <div className="m3-fade-scale">
      <DateSwitcher date={date} onChange={onDateChange} />

      <DailySummaryCard
        calories={totalCalories}
        protein={totalProtein}
        calorieGoal={calorieGoal}
        proteinTarget={proteinTarget}
        tolerancePct={goalConfig.tolerancePct}
      />

      <StepsCard
        steps={currentSteps}
        targetSteps={stepTarget}
        tolerancePct={goalConfig.tolerancePct}
        canSync={canSyncSteps}
        syncing={syncingSteps}
        onSaveSteps={handleSaveSteps}
        onSync={handleManualStepSync}
      />

      {ORDERED_SLOTS.map((slot) => (
        <MealSlotCard
          key={slot}
          slot={slot}
          meals={meals.filter((m) => m.slot === slot)}
          yesterdayCount={yesterdayBySlot[slot].length}
          onCopyYesterday={(s) => void handleCopyYesterday(s)}
          onPhotoClick={handleOpenPhoto}
          onAdd={(s) => {
            setEditingMeal(null);
            setActiveSlot(s);
            setSheetOpen(true);
          }}
          onEdit={(m) => {
            setEditingMeal(m);
            setActiveSlot(m.slot);
            setSheetOpen(true);
          }}
          onDelete={handleDeleteMeal}
        />
      ))}

      <div
        style={{
          position: 'fixed',
          right: 'max(20px, calc((100vw - 680px) / 2 + 16px))',
          bottom: 'calc(var(--nav-height) + 18px + env(safe-area-inset-bottom, 0px))',
          zIndex: 40,
        }}
      >
        <Fab
          icon={<Plus size={22} />}
          label="Log Food"
          onClick={() => {
            setEditingMeal(null);
            setActiveSlot('extra');
            setSheetOpen(true);
          }}
        />
      </div>

      <MealEntrySheet
        open={sheetOpen}
        date={date}
        initialSlot={activeSlot}
        editingMeal={editingMeal}
        recentMeals={recentMeals}
        currentDayCalories={totalCalories}
        currentDayProtein={totalProtein}
        onClose={() => setSheetOpen(false)}
        onSave={handleSaveMeal}
      />

      <Snackbar
        key={pendingDelete?.id ?? 'closed'}
        open={Boolean(pendingDelete)}
        message={pendingDelete?.label ? `Deleted "${pendingDelete.label}"` : 'Meal deleted'}
        actionLabel="Undo"
        onAction={handleUndoDelete}
        onDismiss={flushPendingDelete}
        durationMs={4000}
      />

      {lightboxIdx !== null && dayPhotos.length > 0 && (
        <PhotoLightbox
          photos={dayPhotos}
          initialIndex={lightboxIdx}
          onClose={() => setLightboxIdx(null)}
        />
      )}
    </div>
  );
};
