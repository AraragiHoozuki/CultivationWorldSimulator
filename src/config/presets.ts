import { createContentId } from './contentId';
import type { ContentId } from './contentId';
import type { WorldConfigValues } from './types';

export interface WorldPreset {
  id: ContentId;
  name: string;
  values: WorldConfigValues;
}

export const WORLD_PRESETS: readonly WorldPreset[] = [
  {
    id: createContentId('core', 'balanced'),
    name: '均衡纪元',
    values: {
      environment: { baseAura: { kind: 'constant', value: 58 } },
      population: { total: { kind: 'absolute', value: 3_860_000 } },
      cultivators: { count: { kind: 'absolute', value: 2_400 } },
      factions: { count: 6 },
      socialDynamics: { overallDanger: 50, socialDarwinismProbability: 0.15, profitLethalIntentProbability: 0.08, conflictFrequency: 0.35, cooperationRate: 0.5, orderStrength: 0.5, wealthInequality: 0.35, resourceCompetition: 0.45, populationMobility: 0.35 },
    },
  },
  {
    id: createContentId('core', 'spiritual_tide'),
    name: '灵潮盛世',
    values: {
      environment: { baseAura: { kind: 'range', min: 70, max: 86 } },
      population: { total: { kind: 'absolute', value: 5_600_000 } },
      cultivators: { count: { kind: 'absolute', value: 7_200 } },
      factions: { count: 9 },
      socialDynamics: { overallDanger: 38, socialDarwinismProbability: 0.1, profitLethalIntentProbability: 0.04, conflictFrequency: 0.24, cooperationRate: 0.68, orderStrength: 0.6, wealthInequality: 0.28, resourceCompetition: 0.3, populationMobility: 0.58 },
    },
  },
  {
    id: createContentId('core', 'declining_age'),
    name: '末法余晖',
    values: {
      environment: { baseAura: { kind: 'range', min: 19, max: 35 } },
      population: { total: { kind: 'absolute', value: 7_800_000 } },
      cultivators: { count: { kind: 'absolute', value: 880 } },
      factions: { count: 5 },
      socialDynamics: { overallDanger: 72, socialDarwinismProbability: 0.38, profitLethalIntentProbability: 0.22, conflictFrequency: 0.62, cooperationRate: 0.28, orderStrength: 0.38, wealthInequality: 0.68, resourceCompetition: 0.82, populationMobility: 0.22 },
    },
  },
  {
    id: createContentId('core', 'warring_sects'),
    name: '诸宗争锋',
    values: {
      environment: { baseAura: { kind: 'constant', value: 64 } },
      population: { total: { kind: 'absolute', value: 4_200_000 } },
      cultivators: { count: { kind: 'absolute', value: 10_000 } },
      factions: { count: 14 },
      socialDynamics: { overallDanger: 82, socialDarwinismProbability: 0.52, profitLethalIntentProbability: 0.3, conflictFrequency: 0.85, cooperationRate: 0.2, orderStrength: 0.44, wealthInequality: 0.58, resourceCompetition: 0.76, populationMobility: 0.48 },
    },
  },
] as const;
