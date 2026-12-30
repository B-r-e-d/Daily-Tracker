import { describe, it, expect } from 'vitest';
import { calculateTargets, ftInToCm, lbToKg } from '../calculator';

describe('calorie calculator domain logic', () => {
  it('converts imperial height and weight to metric accurately', () => {
    expect(ftInToCm(5, 10)).toBeCloseTo(177.8, 1);
    expect(lbToKg(180)).toBeCloseTo(81.65, 1);
  });

  it('computes Mifflin-St Jeor BMR and maintenance for male and female', () => {
    // Male: 10*80 + 6.25*180 - 5*30 + 5 = 800 + 1125 - 150 + 5 = 1780
    // Moderate (1.55): 1780 * 1.55 = 2759 -> rounds to 2760
    const male = calculateTargets({
      weightKg: 80,
      heightCm: 180,
      age: 30,
      sex: 'male',
      activity: 'moderate',
      mode: 'cut',
      pace: 'standard',
    });
    expect(male.bmr).toBe(1780);
    expect(male.maintenanceCalories).toBe(2760);
    expect(male.targetCalories).toBe(2260); // 2760 - 500
    expect(male.suggestedProtein).toBe(Math.round(80 * 1.8)); // 144

    // Female: 10*60 + 6.25*165 - 5*28 - 161 = 600 + 1031.25 - 140 - 161 = 1330.25 -> 1330
    // Light (1.375): 1330.25 * 1.375 = 1829.09 -> rounds to 1830
    const female = calculateTargets({
      weightKg: 60,
      heightCm: 165,
      age: 28,
      sex: 'female',
      activity: 'light',
      mode: 'cut',
      pace: 'gentle',
    });
    expect(female.bmr).toBe(1330);
    expect(female.maintenanceCalories).toBe(1830);
    expect(female.targetCalories).toBe(1580); // 1830 - 250
    expect(female.suggestedProtein).toBe(Math.round(60 * 1.8)); // 108
  });

  it('clamps aggressive cut at 1200 kcal safety floor', () => {
    const res = calculateTargets({
      weightKg: 50,
      heightCm: 155,
      age: 35,
      sex: 'female',
      activity: 'sedentary',
      mode: 'cut',
      pace: 'aggressive',
    });
    expect(res.targetCalories).toBe(1200);
  });

  it('adds bulk pace offsets (250 / 400 / 600)', () => {
    const base = {
      weightKg: 75,
      heightCm: 178,
      age: 26,
      sex: 'male' as const,
      activity: 'moderate' as const,
      mode: 'bulk' as const,
    };
    const gentle = calculateTargets({ ...base, pace: 'gentle' });
    const standard = calculateTargets({ ...base, pace: 'standard' });
    const aggressive = calculateTargets({ ...base, pace: 'aggressive' });

    expect(gentle.targetCalories).toBe(gentle.maintenanceCalories + 250);
    expect(standard.targetCalories).toBe(standard.maintenanceCalories + 400);
    expect(aggressive.targetCalories).toBe(aggressive.maintenanceCalories + 600);
  });
});
