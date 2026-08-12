import type { ContentCatalog } from '../content/catalog';
import type { CharacterWeightCategory, SocialDynamicsField } from '../content/types';
import { CORE_CONTENT_CATALOG } from '../content/corePack';
import { stableHash } from '../utils/stableHash';
import { isContentId, parseContentId } from './contentId';
import { normalizeDistribution } from './distribution';
import { WORLD_PRESETS } from './presets';
import type {
  ConfigIssue,
  CharacterWeightTraceEntry,
  ConfigLayer,
  ConfigListOperation,
  Distribution,
  ExtensionBlock,
  ExplicitObjectSpec,
  QuantitySpec,
  ResolvedWorldConfig,
  SocialDynamicsConfig,
  ValidationReport,
  WorldConfigSource,
  WorldConfigValues,
} from './types';

type MutableConfig = Required<Omit<WorldConfigValues, 'dependencies' | 'metadata' | 'randomness' | 'chronology' | 'worldStructure' | 'environment' | 'socialDynamics' | 'characterGeneration' | 'population' | 'cultivators' | 'factions' | 'worldContent'>> & {
  dependencies: Required<NonNullable<WorldConfigValues['dependencies']>>;
  metadata: Required<NonNullable<WorldConfigValues['metadata']>>;
  randomness: Required<NonNullable<WorldConfigValues['randomness']>>;
  chronology: Required<NonNullable<WorldConfigValues['chronology']>>;
  worldStructure: Required<NonNullable<WorldConfigValues['worldStructure']>>;
  environment: Required<NonNullable<WorldConfigValues['environment']>>;
  socialDynamics: SocialDynamicsConfig;
  characterGeneration: { selectedWorldTagIds: string[]; weightOverrides: NonNullable<NonNullable<WorldConfigValues['characterGeneration']>['weightOverrides']> };
  population: Required<NonNullable<WorldConfigValues['population']>>;
  cultivators: Required<NonNullable<WorldConfigValues['cultivators']>>;
  factions: Required<NonNullable<WorldConfigValues['factions']>>;
  worldContent: Required<NonNullable<WorldConfigValues['worldContent']>>;
};

const DEFAULT_VALUES: MutableConfig = {
  dependencies: { contentPacks: [], generator: { id: 'core:continent_v1', version: '1.0.0' } },
  metadata: { id: 'world:generated', name: '太初玄洲', description: '', tags: [] },
  randomness: { masterSeed: 0x6a09e667, algorithmVersion: 'xorshift32-v1', streams: [] },
  chronology: { calendarId: 'core:common_era', initialYear: 1, initialMonth: 1, eraLabel: '玄历' },
  worldStructure: {
    continentCount: 1, regionCount: 10, areaUnits: 1_000,
    domains: [{ id: 'world:primary_continent', type: 'core:continent', generatorId: 'core:continent_v1', areaUnits: 1_000, regionCount: 10 }],
    connectivity: 0.55, barrierDensity: 0.18, baseMovementCost: 1,
  },
  environment: {
    terrainWeights: { kind: 'weighted', entries: [
      { id: 'terrain:cold_plain', value: 'core:cold_plain', weight: 1 }, { id: 'terrain:mountain', value: 'core:mountain', weight: 1 },
      { id: 'terrain:lake', value: 'core:lake', weight: 1 }, { id: 'terrain:coast', value: 'core:coast', weight: 1 },
      { id: 'terrain:river_valley', value: 'core:river_valley', weight: 1 }, { id: 'terrain:fertile_plain', value: 'core:fertile_plain', weight: 1 },
      { id: 'terrain:desert', value: 'core:desert', weight: 1 }, { id: 'terrain:rainforest', value: 'core:rainforest', weight: 1 },
      { id: 'terrain:volcano', value: 'core:volcano', weight: 1 }, { id: 'terrain:islands', value: 'core:islands', weight: 1 },
    ] }, baseAura: { kind: 'constant', value: 58 }, auraVariation: 12, auraConcentration: 0.5,
    danger: { kind: 'range', min: 18, max: 88 }, prosperity: { kind: 'range', min: 34, max: 90 },
    spiritStoneReserve: { kind: 'range', min: 180_000, max: 920_000 }, herbReserve: { kind: 'range', min: 35_000, max: 180_000 },
    mineralReserve: { kind: 'range', min: 90_000, max: 520_000 }, resourceDensity: 1,
    spiritVeinCount: { kind: 'absolute', value: 18 }, spiritVeinLevel: { kind: 'range', min: 1, max: 5 },
    ecologyRichness: { kind: 'range', min: 35, max: 88 }, disasterSensitivity: 0.5,
  },
  socialDynamics: {
    overallDanger: 50, socialDarwinismProbability: 0.15, profitLethalIntentProbability: 0.08,
    conflictFrequency: 0.35, cooperationRate: 0.5, orderStrength: 0.5,
    wealthInequality: 0.35, resourceCompetition: 0.45, populationMobility: 0.35,
  },
  characterGeneration: { selectedWorldTagIds: [], weightOverrides: {} },
  population: {
    total: { kind: 'absolute', value: 3_860_000 }, settlements: { kind: 'absolute', value: 32 },
    races: { kind: 'constant', value: 'core:human' },
    occupations: { kind: 'weighted', entries: [
      { id: 'occupation:farmer', value: 'core:farmer', weight: 0.68 }, { id: 'occupation:artisan', value: 'core:artisan', weight: 0.16 },
      { id: 'occupation:merchant', value: 'core:merchant', weight: 0.1 }, { id: 'occupation:scholar', value: 'core:scholar', weight: 0.06 },
    ] },
    socialClasses: { kind: 'weighted', entries: [
      { id: 'class:commoner', value: 'core:commoner', weight: 0.91 }, { id: 'class:gentry', value: 'core:gentry', weight: 0.075 },
      { id: 'class:noble', value: 'core:noble', weight: 0.015 },
    ] },
    age: { kind: 'range', min: 0, max: 82 }, wealth: { kind: 'range', min: 8, max: 64 }, health: { kind: 'range', min: 55, max: 100 },
    habitabilityInfluence: 0.65, familySize: { kind: 'range', min: 2, max: 6 }, relationshipDensity: 0.25, talentDiscoveryRatio: 0.00062, regionWeights: [],
  },
  cultivators: {
    count: { kind: 'absolute', value: 2_400 }, realmWeights: { kind: 'weighted', entries: [
      { id: 'core:qi_refining_weight', value: 'core:qi_refining', weight: 0.78 }, { id: 'core:foundation_weight', value: 'core:foundation', weight: 0.16 },
      { id: 'core:golden_core_weight', value: 'core:golden_core', weight: 0.045 }, { id: 'core:nascent_soul_weight', value: 'core:nascent_soul', weight: 0.012 },
      { id: 'core:spirit_transform_weight', value: 'core:spirit_transform', weight: 0.0026 }, { id: 'core:void_insight_weight', value: 'core:void_insight', weight: 0.0004 },
    ] },
    spiritRoots: { kind: 'weighted', entries: [
      { id: 'root:five_element', value: 'core:five_element_root', weight: 0.72 }, { id: 'root:dual', value: 'core:dual_root', weight: 0.25 },
      { id: 'root:heavenly', value: 'core:heavenly_root', weight: 0.03 },
    ] },
    constitutions: { kind: 'weighted', entries: [{ id: 'body:ordinary', value: 'core:ordinary_body', weight: 0.94 }, { id: 'body:spirit', value: 'core:spirit_body', weight: 0.06 }] },
    genders: { kind: 'weighted', entries: [{ id: 'gender:male', value: 'core:male', weight: 0.5 }, { id: 'gender:female', value: 'core:female', weight: 0.5 }] },
    personalityTags: { kind: 'weighted', entries: [
      { id: 'personality:steadfast', value: 'core:steadfast', weight: 0.27 }, { id: 'personality:cautious', value: 'core:cautious', weight: 0.22 },
      { id: 'personality:ambitious', value: 'core:ambitious', weight: 0.18 }, { id: 'personality:mercantile', value: 'core:mercantile', weight: 0.11 },
      { id: 'personality:defiant', value: 'core:defiant', weight: 0.09 }, { id: 'personality:caustic', value: 'core:caustic', weight: 0.06 },
      { id: 'personality:ruthless', value: 'core:ruthless', weight: 0.03 }, { id: 'personality:benevolent', value: 'core:benevolent', weight: 0.04 },
    ] },
    goalWeights: { kind: 'weighted', entries: [
      { id: 'goal:advance', value: 'core:advance', weight: 0.35 }, { id: 'goal:wealth', value: 'core:wealth', weight: 0.18 },
      { id: 'goal:safety', value: 'core:safety', weight: 0.18 }, { id: 'goal:influence', value: 'core:influence', weight: 0.14 },
      { id: 'goal:relationship', value: 'core:relationship', weight: 0.15 },
    ] },
    decisionProfileWeights: { kind: 'weighted', entries: [
      { id: 'profile:balanced', value: 'core:balanced', weight: 0.55 }, { id: 'profile:cautious', value: 'core:cautious-profile', weight: 0.25 },
      { id: 'profile:ambitious', value: 'core:ambitious-profile', weight: 0.2 },
    ] },
    initialTechniques: { kind: 'weighted', entries: [{ id: 'technique:qi', value: 'core:basic_qi_art', weight: 0.82 }, { id: 'technique:sword', value: 'core:sword_art', weight: 0.18 }] },
    initialSpells: { kind: 'weighted', entries: [{ id: 'spell:bolt', value: 'core:spirit_bolt', weight: 0.72 }, { id: 'spell:ward', value: 'core:ward_spell', weight: 0.28 }] },
    initialItems: { kind: 'constant', value: 'core:storage_pouch' },
    aptitude: { kind: 'range', min: 24, max: 99 }, age: { kind: 'range', min: 16, max: 96 },
    independentRatio: 0.22, initialSpiritStones: { kind: 'range', min: 20, max: 800 }, initialInjury: { kind: 'constant', value: 0 },
    masterDiscipleDensity: 0.08, allyDensity: 0.03, enemyDensity: 0.02, regionPreferences: [], kinshipLimitGenerations: 3, awakeningMinAgeYears: 12, awakeningMaxAgeYears: 18, pregnancyMonths: 9, annualPartnershipChance: 0.04, annualConceptionChance: 0.35, minimumRecognizedFamilyMembers: 5, familyAbsorptionStrengthGap: 60,
  },
  factions: {
    count: 6,
    typeWeights: { kind: 'weighted', entries: [
      { id: 'core:sect_weight', value: 'core:sect', weight: 0.55 }, { id: 'core:clan_weight', value: 'core:clan', weight: 0.28 },
      { id: 'core:commerce_weight', value: 'core:commerce', weight: 0.17 },
    ] },
    level: { kind: 'range', min: 1, max: 4 },
    policyWeights: { kind: 'weighted', entries: [
      { id: 'policy:cultivation', value: 'cultivation', weight: 0.35 }, { id: 'policy:commerce', value: 'commerce', weight: 0.2 },
      { id: 'policy:expansion', value: 'expansion', weight: 0.2 }, { id: 'policy:stability', value: 'stability', weight: 0.25 },
    ] }, leaderSelection: 'realm-influence',
    initialTreasury: { kind: 'range', min: 150_000, max: 310_000 }, initialMembers: { kind: 'range', min: 80, max: 420 },
    initialInfluence: { kind: 'range', min: 28, max: 90 }, initialInventory: { 'core:spirit_stone': 20_000, 'core:spirit_herb': 900, 'core:spirit_ore': 600 }, relationDensity: 0.18,
    diplomacy: { allyRatio: 0.18, enemyRatio: 0.14, competitiveRatio: 0.24, subjectRatio: 0.06 },
  },
  worldContent: { primaryCurrencyId: 'core:spirit_stone', placements: [], initialOpportunityDensity: 0.35, opportunityTypeWeights: { kind: 'weighted', entries: [{ id: 'ancient', value: 'core:ancient-legacy', weight: 1 }, { id: 'treasure', value: 'core:rare-treasure', weight: 1.4 }] } },
  initialRules: [
    { id: 'core:regional-economy', enabled: true }, { id: 'core:mortal-cycle', enabled: true },
    { id: 'core:breakthrough', enabled: true }, { id: 'core:command-validation', enabled: true },
  ],
  explicitObjects: [],
  extensions: [],
};

const GROUP_FIELDS: Record<string, readonly string[]> = {
  dependencies: ['contentPacks', 'generator'], metadata: ['id', 'name', 'description', 'tags'], randomness: ['masterSeed', 'algorithmVersion', 'streams'],
  chronology: ['calendarId', 'initialYear', 'initialMonth', 'eraLabel'],
  worldStructure: ['continentCount', 'regionCount', 'areaUnits', 'domains', 'connectivity', 'barrierDensity', 'baseMovementCost'],
  environment: ['terrainWeights', 'baseAura', 'auraVariation', 'auraConcentration', 'danger', 'prosperity', 'spiritStoneReserve', 'herbReserve', 'mineralReserve', 'resourceDensity', 'spiritVeinCount', 'spiritVeinLevel', 'ecologyRichness', 'disasterSensitivity'],
  socialDynamics: ['overallDanger', 'socialDarwinismProbability', 'profitLethalIntentProbability', 'conflictFrequency', 'cooperationRate', 'orderStrength', 'wealthInequality', 'resourceCompetition', 'populationMobility'],
  characterGeneration: ['selectedWorldTagIds', 'weightOverrides'],
  population: ['total', 'settlements', 'races', 'occupations', 'socialClasses', 'age', 'wealth', 'health', 'habitabilityInfluence', 'familySize', 'relationshipDensity', 'talentDiscoveryRatio', 'regionWeights'],
  cultivators: ['count', 'realmWeights', 'spiritRoots', 'constitutions', 'genders', 'personalityTags', 'goalWeights', 'decisionProfileWeights', 'initialTechniques', 'initialSpells', 'initialItems', 'aptitude', 'age', 'independentRatio', 'initialSpiritStones', 'initialInjury', 'masterDiscipleDensity', 'allyDensity', 'enemyDensity', 'regionPreferences', 'kinshipLimitGenerations', 'awakeningMinAgeYears', 'awakeningMaxAgeYears', 'pregnancyMonths', 'annualPartnershipChance', 'annualConceptionChance', 'minimumRecognizedFamilyMembers', 'familyAbsorptionStrengthGap'],
  factions: ['count', 'typeWeights', 'level', 'policyWeights', 'leaderSelection', 'initialTreasury', 'initialMembers', 'initialInfluence', 'initialInventory', 'relationDensity', 'diplomacy'],
  worldContent: ['primaryCurrencyId', 'placements', 'initialOpportunityDensity', 'opportunityTypeWeights'],
};
const ROOT_FIELDS = ['schemaVersion', 'basePresetId', 'layers', ...Object.keys(GROUP_FIELDS), 'initialRules', 'explicitObjects', 'extensions'];
const STABLE_ID = /^[a-z][a-z0-9_.:-]{0,127}$/;
const FACTION_POLICIES = new Set(['cultivation', 'commerce', 'expansion', 'stability']);

export const DEFAULT_WORLD_CONFIG_SOURCE: WorldConfigSource = Object.freeze({ schemaVersion: 7 });

export class ConfigValidationError extends Error {
  constructor(public readonly report: ValidationReport) {
    super(report.errors.map((item) => item.message).join('; '));
    this.name = 'ConfigValidationError';
  }
}

function addIssue(issues: ConfigIssue[], severity: ConfigIssue['severity'], code: string, path: string, message: string, suggestion?: string): void {
  issues.push({ severity, code, path, message, ...(suggestion ? { suggestion } : {}) });
}

function validateKnownFields(value: object, allowed: readonly string[], prefix: string, issues: ConfigIssue[]): void {
  for (const key of Object.keys(value)) if (!allowed.includes(key)) {
    const path = prefix ? `${prefix}.${key}` : key;
    addIssue(issues, 'error', 'schema.unknown_field', path, `未知配置字段：${path}`, '删除该字段或检查拼写。');
  }
}

function validateShape(values: WorldConfigValues, issues: ConfigIssue[], root = false): void {
  validateKnownFields(values, root ? ROOT_FIELDS : [...Object.keys(GROUP_FIELDS), 'initialRules', 'explicitObjects', 'extensions'], '', issues);
  for (const [group, fields] of Object.entries(GROUP_FIELDS)) {
    const value = (values as Record<string, unknown>)[group];
    if (value && typeof value === 'object' && !Array.isArray(value)) validateKnownFields(value, fields, group, issues);
  }
}

function applyValues(target: MutableConfig, values: WorldConfigValues, source: string, provenance: Record<string, string>): void {
  for (const [group, fields] of Object.entries(GROUP_FIELDS)) {
    const input = (values as Record<string, unknown>)[group] as Record<string, unknown> | undefined;
    if (!input) continue;
    const output = (target as unknown as Record<string, Record<string, unknown>>)[group]!;
    for (const field of fields) if (input[field] !== undefined) {
      output[field] = group === 'factions' && (field === 'initialInventory' || field === 'diplomacy')
        ? { ...(output[field] as object), ...structuredClone(input[field] as object) }
        : structuredClone(input[field]);
      provenance[`${group}.${field}`] = source;
    }
  }
  if (values.initialRules !== undefined) {
    const merged = new Map(target.initialRules.map((item) => [item.id, structuredClone(item)]));
    for (const item of values.initialRules) merged.set(item.id, { ...merged.get(item.id), ...structuredClone(item) });
    target.initialRules = [...merged.values()];
    provenance.initialRules = source;
  }
  for (const field of ['explicitObjects', 'extensions'] as const) if (values[field] !== undefined) {
    target[field] = structuredClone(values[field]) as never;
    provenance[field] = source;
  }
}

function listAt(target: MutableConfig, path: ConfigListOperation['path']): Array<{ id: string }> {
  switch (path) {
    case 'dependencies.contentPacks': return target.dependencies.contentPacks;
    case 'randomness.streams': return target.randomness.streams;
    case 'worldStructure.domains': return target.worldStructure.domains;
    case 'population.regionWeights': return target.population.regionWeights;
    case 'cultivators.regionPreferences': return target.cultivators.regionPreferences;
    case 'worldContent.placements': return target.worldContent.placements;
    case 'initialRules': return target.initialRules;
    case 'explicitObjects': return target.explicitObjects;
    case 'extensions': return target.extensions;
  }
}

function applyOperation(target: MutableConfig, operation: ConfigListOperation, layer: ConfigLayer, provenance: Record<string, string>, issues: ConfigIssue[]): void {
  const list = listAt(target, operation.path);
  const index = list.findIndex((item) => item.id === operation.id);
  const path = `layers.${layer.id}.operations.${operation.path}.${operation.id}`;
  if (operation.op === 'remove') {
    if (index < 0) addIssue(issues, 'error', 'layer.missing_list_item', path, `无法移除不存在的列表元素 ${operation.id}。`);
    else list.splice(index, 1);
  } else if (!operation.value || operation.value.id !== operation.id) {
    addIssue(issues, 'error', 'layer.invalid_list_value', path, '列表操作值必须存在，且 ID 必须与操作 ID 一致。');
  } else if (operation.op === 'add') {
    if (index >= 0) addIssue(issues, 'error', 'layer.duplicate_list_item', path, `列表元素 ${operation.id} 已存在。`);
    else list.push(structuredClone(operation.value) as never);
  } else if (index < 0) {
    addIssue(issues, 'error', 'layer.missing_list_item', path, `列表元素 ${operation.id} 不存在。`);
  } else if (operation.op === 'replace') {
    list[index] = structuredClone(operation.value) as never;
  } else {
    list[index] = { ...list[index], ...structuredClone(operation.value), id: operation.id } as never;
  }
  provenance[`${operation.path}.${operation.id}`] = layer.id;
}

function validateDistribution<T>(distribution: Distribution<T>, path: string, issues: ConfigIssue[], bounds?: [number, number]): void {
  if (distribution.kind === 'constant') {
    if (bounds && (typeof distribution.value !== 'number' || !Number.isFinite(distribution.value) || distribution.value < bounds[0] || distribution.value > bounds[1]))
      addIssue(issues, 'error', 'distribution.out_of_range', path, `${path} 必须位于 ${bounds[0]} 到 ${bounds[1]} 之间。`);
    return;
  }
  if (distribution.kind === 'range') {
    if (typeof distribution.min !== typeof distribution.max || (typeof distribution.min === 'number' && (!Number.isFinite(distribution.min) || !Number.isFinite(distribution.max as number) || distribution.min > (distribution.max as number))))
      addIssue(issues, 'error', 'distribution.invalid_range', path, `${path} 的范围无效。`);
    if (bounds && typeof distribution.min === 'number' && (distribution.min < bounds[0] || (distribution.max as number) > bounds[1]))
      addIssue(issues, 'error', 'distribution.out_of_range', path, `${path} 必须位于 ${bounds[0]} 到 ${bounds[1]} 之间。`);
    return;
  }
  const ids = new Set<string>();
  let total = 0;
  if (distribution.entries.length === 0) addIssue(issues, 'error', 'distribution.empty', path, `${path} 至少需要一个权重条目。`);
  for (const entry of distribution.entries) {
    if (!STABLE_ID.test(entry.id) || ids.has(entry.id)) addIssue(issues, 'error', 'distribution.invalid_entry_id', path, `${path} 包含非法或重复的条目 ID：${entry.id}`);
    ids.add(entry.id);
    if (!Number.isFinite(entry.weight) || entry.weight < 0) addIssue(issues, 'error', 'distribution.invalid_weight', path, `${path} 的权重必须是非负有限数。`);
    else total += entry.weight;
    if (bounds && (typeof entry.value !== 'number' || entry.value < bounds[0] || entry.value > bounds[1])) addIssue(issues, 'error', 'distribution.out_of_range', path, `${path} 的值越界。`);
  }
  if (total <= 0) addIssue(issues, 'error', path === 'environment.baseAura' ? 'aura.zero_weight_total' : 'distribution.zero_weight_total', path, `${path} 的权重总和必须大于零。`);
}

const CHARACTER_CATEGORIES: CharacterWeightCategory[] = ['realm', 'race', 'gender', 'spirit-root', 'constitution', 'personality', 'goal', 'decision-profile'];
const SOCIAL_LIMITS: Record<SocialDynamicsField, [number, number]> = {
  overallDanger: [0, 100], socialDarwinismProbability: [0, 1], profitLethalIntentProbability: [0, 1],
  conflictFrequency: [0, 1], cooperationRate: [0, 1], orderStrength: [0, 1], wealthInequality: [0, 1],
  resourceCompetition: [0, 1], populationMobility: [0, 1],
};

function distributionWeights(distribution: Distribution<string>): Map<string, number> {
  if (distribution.kind === 'constant') return new Map([[distribution.value, 1]]);
  if (distribution.kind === 'range') return new Map();
  return new Map(distribution.entries.map((entry) => [entry.value, entry.weight]));
}

function resolveCharacterGeneration(merged: MutableConfig, catalog: ContentCatalog, source: WorldConfigSource, provenance: Record<string, string>, issues: ConfigIssue[]) {
  const selectedIds = [...new Set(merged.characterGeneration.selectedWorldTagIds)].sort();
  const selected = selectedIds.map((id) => catalog.worldTags.find((tag) => tag.id === id));
  for (let index = 0; index < selected.length; index += 1) if (!selected[index]) addIssue(issues, 'error', 'world_tag.unknown', `characterGeneration.selectedWorldTagIds.${index}`, `世界词条不存在：${selectedIds[index]}`);
  for (const group of catalog.worldTagGroups.filter((item) => item.selection === 'single')) {
    const groupSelections = selected.filter((tag) => tag?.groupId === group.id);
    if (groupSelections.length > 1) addIssue(issues, 'error', 'world_tag.single_selection', `characterGeneration.selectedWorldTagIds`, `词条组“${group.name}”只能选择一个词条。`);
  }

  for (const tag of selected) for (const effect of tag?.socialEffects ?? []) {
    const current = merged.socialDynamics[effect.field];
    const [minimum, maximum] = SOCIAL_LIMITS[effect.field];
    merged.socialDynamics[effect.field] = Math.min(maximum, Math.max(minimum, current * (effect.multiplier ?? 1) + (effect.delta ?? 0)));
  }
  for (const [field, value] of Object.entries(source.socialDynamics ?? {}) as Array<[SocialDynamicsField, number]>) merged.socialDynamics[field] = value;

  const definitions: Record<CharacterWeightCategory, ReadonlyArray<{ id: string; initialWeight: number; socialDarwinismAffinity?: number }>> = {
    realm: catalog.realms, race: catalog.populationTypes.filter((item) => item.category === 'race') as ReadonlyArray<{ id: string; initialWeight: number }>,
    gender: catalog.genders, 'spirit-root': catalog.cultivatorTraits.filter((item) => item.category === 'spirit-root'),
    constitution: catalog.cultivatorTraits.filter((item) => item.category === 'constitution'),
    personality: catalog.cultivatorTraits.filter((item) => item.category === 'personality'), goal: catalog.goals,
    'decision-profile': catalog.decisionProfiles,
  };
  const legacy: Record<CharacterWeightCategory, [Distribution<string>, string]> = {
    realm: [merged.cultivators.realmWeights, 'cultivators.realmWeights'], race: [merged.population.races, 'population.races'],
    gender: [merged.cultivators.genders, 'cultivators.genders'], 'spirit-root': [merged.cultivators.spiritRoots, 'cultivators.spiritRoots'],
    constitution: [merged.cultivators.constitutions, 'cultivators.constitutions'], personality: [merged.cultivators.personalityTags, 'cultivators.personalityTags'],
    goal: [merged.cultivators.goalWeights, 'cultivators.goalWeights'], 'decision-profile': [merged.cultivators.decisionProfileWeights, 'cultivators.decisionProfileWeights'],
  };
  const trace = {} as Record<CharacterWeightCategory, CharacterWeightTraceEntry[]>;
  const distributions = {} as Record<CharacterWeightCategory, Distribution<string>>;
  for (const category of CHARACTER_CATEGORIES) {
    const presetWeights = provenance[legacy[category][1]] === 'system:defaults' ? new Map<string, number>() : distributionWeights(legacy[category][0]);
    const overrides = merged.characterGeneration.weightOverrides[category] ?? {};
    for (const [contentId, value] of Object.entries(overrides)) {
      if (!definitions[category].some((item) => item.id === contentId)) addIssue(issues, 'error', 'character_weight.unknown_content', `characterGeneration.weightOverrides.${category}.${contentId}`, `该分类中不存在内容：${contentId}`);
      if (!Number.isFinite(value) || value < 0) addIssue(issues, 'error', 'character_weight.invalid', `characterGeneration.weightOverrides.${category}.${contentId}`, '手动权重必须是非负有限数。');
    }
    const raw = [...definitions[category]].sort((left, right) => left.id.localeCompare(right.id)).map((definition) => {
      const presetWeight = presetWeights.get(definition.id);
      const tagMultiplier = selected.reduce((product, tag) => product * (tag?.weightEffects.find((effect) => effect.category === category && effect.contentId === definition.id)?.multiplier ?? 1), 1);
      const socialMultiplier = category === 'personality' ? 1 + 1.5 * merged.socialDynamics.socialDarwinismProbability * (definition.socialDarwinismAffinity ?? 0) : 1;
      const suggested = (presetWeight ?? definition.initialWeight) * tagMultiplier * socialMultiplier;
      const playerWeight = overrides[definition.id];
      return { contentId: definition.id, defaultWeight: definition.initialWeight, ...(presetWeight !== undefined ? { presetWeight } : {}), tagMultiplier, socialMultiplier, ...(playerWeight !== undefined ? { playerWeight } : {}), finalWeight: playerWeight ?? suggested, normalizedWeight: 0 };
    });
    const total = raw.reduce((sum, item) => sum + item.finalWeight, 0);
    if (!(total > 0)) addIssue(issues, 'error', 'character_weight.zero_category', `characterGeneration.weightOverrides.${category}`, `“${category}”分类的最终权重不能全部为零。`);
    trace[category] = raw.map((item) => ({ ...item, normalizedWeight: total > 0 ? item.finalWeight / total : 0 }));
    distributions[category] = { kind: 'weighted', entries: trace[category].map((item) => ({ id: `${category}:${item.contentId}`, value: item.contentId, weight: item.normalizedWeight })) };
  }
  return { selectedIds, trace, distributions };
}

function validateContentDistribution(distribution: Distribution<string>, path: string, allowed: ReadonlySet<string>, issues: ConfigIssue[]): void {
  validateDistribution(distribution, path, issues);
  if (distribution.kind === 'range') {
    addIssue(issues, 'error', 'distribution.content_range', path, `${path} 的 ContentId 不支持范围分布。`);
    return;
  }
  const values = distribution.kind === 'constant' ? [distribution.value] : distribution.entries.map((entry) => entry.value);
  for (const value of values) if (!allowed.has(value)) addIssue(issues, 'error', 'distribution.unknown_content', path, `${path} 引用了未知或类别不匹配的内容：${value}`);
}

function validateQuantity(spec: QuantitySpec, path: string, issues: ConfigIssue[]): void {
  const numbers = Object.values(spec).filter((value): value is number => typeof value === 'number');
  if (numbers.some((value) => !Number.isFinite(value) || value < 0)) addIssue(issues, 'error', 'quantity.invalid_number', path, `${path} 中的数值必须是非负有限数。`);
  if (spec.kind === 'per-population' && spec.populationUnit <= 0) addIssue(issues, 'error', 'quantity.invalid_population_unit', path, '人口比例单位必须大于零。');
}

function resolveQuantity(spec: QuantitySpec, area: number, references: Partial<Record<'population' | 'cultivators' | 'factions', number>>): number {
  if (spec.kind === 'absolute') return Math.round(spec.value);
  if (spec.kind === 'per-area') return Math.round(spec.valuePerUnit * area);
  if (spec.kind === 'per-population') return Math.round(((references.population ?? Number.NaN) / spec.populationUnit) * spec.valuePer);
  return Math.round((spec.reference === 'area' ? area : references[spec.reference])! * spec.multiplier);
}

function validateStableList(list: readonly { id: string }[], path: string, issues: ConfigIssue[], contentIds = false): void {
  const ids = new Set<string>();
  for (const item of list) {
    if (!(contentIds ? isContentId(item.id) : STABLE_ID.test(item.id))) addIssue(issues, 'error', 'list.invalid_id', path, `${path} 包含非法 ID：${item.id}`);
    if (ids.has(item.id)) addIssue(issues, 'error', 'list.duplicate_id', path, `${path} 包含重复 ID：${item.id}`);
    ids.add(item.id);
  }
}

function validateExplicitObjects(objects: readonly ExplicitObjectSpec[], config: MutableConfig, catalog: ContentCatalog, issues: ConfigIssue[]): void {
  validateStableList(objects, 'explicitObjects', issues);
  const regionTargets = new Set<number>();
  const counts = { region: 0, faction: 0, cultivator: 0 };
  for (const object of objects) {
    const path = `explicitObjects.${object.id}`;
    if (object.regionId !== undefined && (!Number.isInteger(object.regionId) || object.regionId < 1 || object.regionId > config.worldStructure.regionCount))
      addIssue(issues, 'error', 'explicit.invalid_region', path, `${object.id} 引用的区域不存在。`);
    if (object.kind === 'region') {
      counts.region += 1;
      const target = object.regionId ?? counts.region;
      if (regionTargets.has(target)) addIssue(issues, 'error', 'explicit.duplicate_region_target', path, `多个显式区域指定了区域 ${target}。`);
      regionTargets.add(target);
    }
    if (object.kind === 'faction') counts.faction += 1;
    if (object.kind === 'cultivator') counts.cultivator += 1;
    if (object.kind === 'faction' && !catalog.has(object.typeId)) addIssue(issues, 'error', 'explicit.unknown_faction_type', path, `势力类型不存在：${object.typeId}`);
    if (object.kind === 'cultivator' && object.realmId && !catalog.has(object.realmId)) addIssue(issues, 'error', 'explicit.unknown_realm', path, `境界不存在：${object.realmId}`);
    if (object.kind === 'region') {
      for (const [field, value] of [['aura', object.aura], ['danger', object.danger], ['prosperity', object.prosperity]] as const) if (value !== undefined && (!Number.isFinite(value) || value < 0 || value > 100)) addIssue(issues, 'error', 'explicit.value_out_of_range', `${path}.${field}`, `${field} 必须位于 0 到 100。`);
      if (object.terrainId && !catalog.terrainTypes.some((item) => item.id === object.terrainId)) addIssue(issues, 'error', 'explicit.unknown_terrain', `${path}.terrainId`, `地貌类型不存在：${object.terrainId}`);
    }
    if (object.kind === 'faction' && object.treasury !== undefined && (!Number.isFinite(object.treasury) || object.treasury < 0)) addIssue(issues, 'error', 'explicit.value_out_of_range', `${path}.treasury`, '势力金库必须是非负有限数。');
    if (object.kind === 'cultivator') {
      if (object.aptitude !== undefined && (!Number.isFinite(object.aptitude) || object.aptitude < 0 || object.aptitude > 100)) addIssue(issues, 'error', 'explicit.value_out_of_range', `${path}.aptitude`, '修士资质必须位于 0 到 100。');
      if (object.ageYears !== undefined && (!Number.isFinite(object.ageYears) || object.ageYears < 0)) addIssue(issues, 'error', 'explicit.value_out_of_range', `${path}.ageYears`, '修士年龄必须是非负有限数。');
      if (object.spiritStones !== undefined && (!Number.isFinite(object.spiritStones) || object.spiritStones < 0)) addIssue(issues, 'error', 'explicit.value_out_of_range', `${path}.spiritStones`, '修士灵石必须是非负有限数。');
      const references: Array<[string, string | undefined, readonly { id: string }[]]> = [
        ['raceId', object.raceId, catalog.populationTypes.filter((item) => item.category === 'race')],
        ['spiritRootId', object.spiritRootId, catalog.cultivatorTraits.filter((item) => item.category === 'spirit-root')],
        ['constitutionId', object.constitutionId, catalog.cultivatorTraits.filter((item) => item.category === 'constitution')],
        ['personalityTagId', object.personalityTagId, catalog.cultivatorTraits.filter((item) => item.category === 'personality')],
        ['techniqueId', object.techniqueId, catalog.cultivationAssets.filter((item) => item.category === 'technique')],
        ['spellId', object.spellId, catalog.cultivationAssets.filter((item) => item.category === 'spell')],
        ['itemId', object.itemId, catalog.cultivationAssets.filter((item) => item.category === 'item')],
      ];
      for (const [field, reference, allowed] of references) if (reference && !allowed.some((item) => item.id === reference)) addIssue(issues, 'error', 'explicit.unknown_content', `${path}.${field}`, `内容引用不存在或类别不匹配：${reference}`);
    }
    if (object.kind === 'location' && !catalog.locationTypes.some((item) => item.id === object.locationTypeId)) addIssue(issues, 'error', 'explicit.unknown_content', path, `地点类型不存在：${object.locationTypeId}`);
    if (object.kind === 'location' && object.level !== undefined && (!Number.isFinite(object.level) || object.level < 1)) addIssue(issues, 'error', 'explicit.value_out_of_range', `${path}.level`, '对象等级必须至少为 1。');
  }
  if (counts.region > config.worldStructure.regionCount) addIssue(issues, 'error', 'explicit.too_many_regions', 'explicitObjects', '显式区域数量超过区域总量。');
  if (counts.faction > Math.max(0, config.factions.count - 1)) addIssue(issues, 'error', 'explicit.too_many_factions', 'explicitObjects', '显式势力数量超过可生成势力总量。');
  const cultivatorCount = config.cultivators.count.kind === 'absolute' ? config.cultivators.count.value : Number.MAX_SAFE_INTEGER;
  if (counts.cultivator > cultivatorCount) addIssue(issues, 'error', 'explicit.too_many_cultivators', 'explicitObjects', '显式修士数量超过修士总量。');
}

function validateExtensionData(extension: ExtensionBlock, definition: ContentCatalog['configExtensions'][number], issues: ConfigIssue[]): void {
  if (!definition.schema) return;
  const path = `extensions.${extension.id}.data`;
  if (!extension.data || typeof extension.data !== 'object' || Array.isArray(extension.data)) {
    addIssue(issues, 'error', 'extension.invalid_data', path, '扩展数据必须是对象。');
    return;
  }
  const data = extension.data as Record<string, unknown>;
  for (const [field, rule] of Object.entries(definition.schema.properties)) {
    const value = data[field];
    if (value === undefined) {
      if (rule.required) addIssue(issues, 'error', 'extension.required_field', `${path}.${field}`, `扩展字段 ${field} 为必填项。`);
      continue;
    }
    const actualType = Array.isArray(value) ? 'array' : typeof value;
    if (actualType !== rule.type) addIssue(issues, 'error', 'extension.invalid_field_type', `${path}.${field}`, `扩展字段 ${field} 必须是 ${rule.type}。`);
    if (typeof value === 'number' && ((rule.minimum !== undefined && value < rule.minimum) || (rule.maximum !== undefined && value > rule.maximum))) addIssue(issues, 'error', 'extension.field_out_of_range', `${path}.${field}`, `扩展字段 ${field} 超出允许范围。`);
  }
  if (!definition.schema.allowUnknown) for (const field of Object.keys(data)) if (!definition.schema.properties[field]) addIssue(issues, 'error', 'extension.unknown_field', `${path}.${field}`, `未知扩展字段：${field}`);
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach((child) => deepFreeze(child));
    Object.freeze(value);
  }
  return value;
}

export function resolvedWorldConfigHash(config: ResolvedWorldConfig): string {
  const { provenance: _provenance, configHash: _configHash, ...payload } = config;
  return stableHash(payload);
}

export function freezeResolvedWorldConfig(config: ResolvedWorldConfig): ResolvedWorldConfig {
  return deepFreeze(config);
}

function build(source: WorldConfigSource, catalog: ContentCatalog): { report: ValidationReport; config?: ResolvedWorldConfig } {
  const issues: ConfigIssue[] = [];
  const merged = structuredClone(DEFAULT_VALUES);
  const provenance: Record<string, string> = {};
  applyValues(merged, DEFAULT_VALUES, 'system:defaults', provenance);
  validateShape(source, issues, true);
  if (source.schemaVersion !== undefined && source.schemaVersion !== 7) addIssue(issues, 'error', 'schema.unsupported', 'schemaVersion', '仅支持 WorldConfig Schema v7。');

  if (source.basePresetId) {
    const preset = WORLD_PRESETS.find((item) => item.id === source.basePresetId);
    if (!preset) addIssue(issues, 'error', 'preset.unknown', 'basePresetId', `未找到基础预设 ${source.basePresetId}。`);
    else applyValues(merged, preset.values, preset.id, provenance);
  }

  const layers = [...(source.layers ?? [])].sort((left, right) => left.order - right.order || left.id.localeCompare(right.id));
  const layerIds = new Set<string>();
  const layerOrders = new Set<number>();
  const applyLayer = (layer: ConfigLayer) => {
    if (layer.overrides?.dependencies?.contentPacks || layer.overrides?.randomness?.streams || layer.overrides?.worldStructure?.domains
      || layer.overrides?.population?.regionWeights || layer.overrides?.cultivators?.regionPreferences
      || layer.overrides?.worldContent?.placements || layer.overrides?.initialRules || layer.overrides?.explicitObjects || layer.overrides?.extensions) {
      addIssue(issues, 'error', 'layer.list_requires_operation', `layers.${layer.id}`, '配置层中的列表必须通过稳定 ID 的 add/remove/replace/merge 操作修改。');
    }
    if (layer.overrides) { validateShape(layer.overrides, issues); applyValues(merged, layer.overrides, layer.id, provenance); }
    for (const operation of layer.operations ?? []) applyOperation(merged, operation, layer, provenance, issues);
  };
  for (const layer of layers) {
    if (!isContentId(layer.id) || layerIds.has(layer.id)) addIssue(issues, 'error', 'layer.invalid_id', 'layers', `配置层 ID 非法或重复：${layer.id}`);
    if (!Number.isInteger(layer.order)) addIssue(issues, 'error', 'layer.invalid_order', `layers.${layer.id}.order`, '配置层顺序必须是整数。');
    else if (layerOrders.has(layer.order)) addIssue(issues, 'warning', 'layer.shared_order', `layers.${layer.id}.order`, '多个配置层使用相同顺序，将按 ID 排序。');
    layerIds.add(layer.id);
    layerOrders.add(layer.order);
  }
  for (const layer of layers.filter((item) => item.kind !== 'local-object')) applyLayer(layer);
  applyValues(merged, source, 'player:source', provenance);
  for (const layer of layers.filter((item) => item.kind === 'local-object')) applyLayer(layer);
  const characterGeneration = resolveCharacterGeneration(merged, catalog, source, provenance, issues);

  if (!isContentId(merged.metadata.id)) addIssue(issues, 'error', 'metadata.invalid_id', 'metadata.id', `配置 ID 非法：${merged.metadata.id}`);
  if ([...merged.metadata.name.trim()].length < 2 || [...merged.metadata.name.trim()].length > 24) addIssue(issues, 'error', 'metadata.invalid_name', 'metadata.name', '世界名称长度必须为 2 到 24 个字符。');
  if (!Number.isInteger(merged.randomness.masterSeed) || merged.randomness.masterSeed < 0 || merged.randomness.masterSeed > 0xffff_ffff) addIssue(issues, 'error', 'randomness.invalid_seed', 'randomness.masterSeed', '随机种子必须是 0 到 4294967295 之间的整数。');
  if (merged.randomness.algorithmVersion !== 'xorshift32-v1') addIssue(issues, 'error', 'randomness.unsupported_algorithm', 'randomness.algorithmVersion', '当前仅支持 xorshift32-v1。');
  validateStableList(merged.randomness.streams, 'randomness.streams', issues);
  for (const stream of merged.randomness.streams) if (stream.seed !== undefined && (!Number.isInteger(stream.seed) || stream.seed < 0 || stream.seed > 0xffff_ffff)) addIssue(issues, 'error', 'randomness.invalid_stream_seed', `randomness.streams.${stream.id}`, '随机流种子必须是 uint32。');
  if (!isContentId(merged.chronology.calendarId)) addIssue(issues, 'error', 'chronology.invalid_calendar', 'chronology.calendarId', '历法 ID 必须是 ContentId。');
  if (!Number.isInteger(merged.chronology.initialYear) || merged.chronology.initialYear < 1 || merged.chronology.initialYear > 999_999) addIssue(issues, 'error', 'chronology.invalid_year', 'chronology.initialYear', '初始年份必须是 1 到 999999 之间的整数。');
  if (!Number.isInteger(merged.chronology.initialMonth) || merged.chronology.initialMonth < 1 || merged.chronology.initialMonth > 12) addIssue(issues, 'error', 'chronology.invalid_month', 'chronology.initialMonth', '初始月份必须为 1 到 12。');
  if (merged.worldStructure.continentCount !== 1) addIssue(issues, 'error', 'structure.continent_limit', 'worldStructure.continentCount', '当前生成器仅支持一个大陆。');
  if (!Number.isInteger(merged.worldStructure.regionCount) || merged.worldStructure.regionCount < 4 || merged.worldStructure.regionCount > 10) addIssue(issues, 'error', 'structure.region_limit', 'worldStructure.regionCount', '当前生成器支持 4 到 10 个区域。');
  if (!Number.isFinite(merged.worldStructure.areaUnits) || merged.worldStructure.areaUnits <= 0) addIssue(issues, 'error', 'structure.invalid_area', 'worldStructure.areaUnits', '世界面积单位必须大于零。');
  if (!Number.isFinite(merged.worldStructure.baseMovementCost) || merged.worldStructure.baseMovementCost <= 0) addIssue(issues, 'error', 'structure.invalid_movement_cost', 'worldStructure.baseMovementCost', '基础移动成本必须大于零。');
  validateStableList(merged.worldStructure.domains, 'worldStructure.domains', issues, true);
  for (const domain of merged.worldStructure.domains) if (!isContentId(domain.type) || !isContentId(domain.generatorId)) addIssue(issues, 'error', 'structure.invalid_domain_ref', `worldStructure.domains.${domain.id}`, '世界域类型和生成器必须使用 ContentId。');
  if (merged.worldStructure.domains.length !== merged.worldStructure.continentCount) addIssue(issues, 'error', 'structure.domain_count_mismatch', 'worldStructure.domains', '世界域数量必须与大陆数量一致。');
  const primaryDomain = merged.worldStructure.domains[0];
  if (primaryDomain && (primaryDomain.regionCount !== merged.worldStructure.regionCount || primaryDomain.areaUnits !== merged.worldStructure.areaUnits)) addIssue(issues, 'error', 'structure.domain_size_mismatch', 'worldStructure.domains', '首个世界域的面积和区域数量必须与当前单大陆生成参数一致。');
  for (const [path, value] of [['worldStructure.connectivity', merged.worldStructure.connectivity], ['worldStructure.barrierDensity', merged.worldStructure.barrierDensity]] as const) if (value < 0 || value > 1) addIssue(issues, 'error', 'config.ratio_out_of_range', path, `${path} 必须位于 0 到 1。`);

  validateDistribution(merged.environment.baseAura, 'environment.baseAura', issues, [0, 100]);
  if (!Number.isFinite(merged.environment.auraVariation) || merged.environment.auraVariation < 0 || merged.environment.auraVariation > 100) addIssue(issues, 'error', 'environment.invalid_aura_variation', 'environment.auraVariation', '灵气波动必须位于 0 到 100。');
  if (!Number.isFinite(merged.environment.auraConcentration) || merged.environment.auraConcentration < 0 || merged.environment.auraConcentration > 1) addIssue(issues, 'error', 'config.ratio_out_of_range', 'environment.auraConcentration', '灵气聚集程度必须位于 0 到 1。');
  if (!Number.isFinite(merged.environment.resourceDensity) || merged.environment.resourceDensity < 0 || merged.environment.resourceDensity > 10) addIssue(issues, 'error', 'environment.invalid_resource_density', 'environment.resourceDensity', '资源密度必须位于 0 到 10。');
  validateDistribution(merged.environment.terrainWeights, 'environment.terrainWeights', issues);
  if (merged.environment.terrainWeights.kind === 'range') addIssue(issues, 'error', 'environment.invalid_terrain_distribution', 'environment.terrainWeights', '地貌类型不支持范围分布。');
  const configuredTerrains = merged.environment.terrainWeights.kind === 'weighted' ? merged.environment.terrainWeights.entries.map((entry) => entry.value)
    : merged.environment.terrainWeights.kind === 'constant' ? [merged.environment.terrainWeights.value] : [];
  for (const terrain of configuredTerrains) if (!catalog.terrainTypes.some((item) => item.id === terrain)) addIssue(issues, 'error', 'environment.unknown_terrain', 'environment.terrainWeights', `未知地貌：${terrain}`);
  validateDistribution(merged.environment.danger, 'environment.danger', issues, [0, 100]);
  validateDistribution(merged.environment.prosperity, 'environment.prosperity', issues, [0, 100]);
  validateDistribution(merged.environment.spiritStoneReserve, 'environment.spiritStoneReserve', issues, [0, Number.MAX_SAFE_INTEGER]);
  validateDistribution(merged.environment.herbReserve, 'environment.herbReserve', issues, [0, Number.MAX_SAFE_INTEGER]);
  validateDistribution(merged.environment.mineralReserve, 'environment.mineralReserve', issues, [0, Number.MAX_SAFE_INTEGER]);
  validateQuantity(merged.environment.spiritVeinCount, 'environment.spiritVeinCount', issues);
  validateDistribution(merged.environment.spiritVeinLevel, 'environment.spiritVeinLevel', issues, [1, 100]);
  validateDistribution(merged.environment.ecologyRichness, 'environment.ecologyRichness', issues, [0, 100]);
  if (!Number.isFinite(merged.environment.disasterSensitivity) || merged.environment.disasterSensitivity < 0 || merged.environment.disasterSensitivity > 1) addIssue(issues, 'error', 'config.ratio_out_of_range', 'environment.disasterSensitivity', '灾害敏感度必须位于 0 到 1。');
  for (const [path, value, maximum] of [
    ['socialDynamics.overallDanger', merged.socialDynamics.overallDanger, 100],
    ['socialDynamics.socialDarwinismProbability', merged.socialDynamics.socialDarwinismProbability, 1],
    ['socialDynamics.profitLethalIntentProbability', merged.socialDynamics.profitLethalIntentProbability, 1],
    ['socialDynamics.conflictFrequency', merged.socialDynamics.conflictFrequency, 1],
    ['socialDynamics.cooperationRate', merged.socialDynamics.cooperationRate, 1],
    ['socialDynamics.orderStrength', merged.socialDynamics.orderStrength, 1],
    ['socialDynamics.wealthInequality', merged.socialDynamics.wealthInequality, 1],
    ['socialDynamics.resourceCompetition', merged.socialDynamics.resourceCompetition, 1],
    ['socialDynamics.populationMobility', merged.socialDynamics.populationMobility, 1],
  ] as const) if (!Number.isFinite(value) || value < 0 || value > maximum) addIssue(issues, 'error', 'social.invalid_value', path, `${path} 必须位于 0 到 ${maximum}。`);
  validateQuantity(merged.population.total, 'population.total', issues);
  validateQuantity(merged.population.settlements, 'population.settlements', issues);
  validateQuantity(merged.cultivators.count, 'cultivators.count', issues);
  if (merged.population.total.kind === 'per-population' || (merged.population.total.kind === 'relative' && merged.population.total.reference !== 'area')) addIssue(issues, 'error', 'population.circular_quantity', 'population.total', '凡俗人口数量不能引用自身或后续类别。');
  const population = resolveQuantity(merged.population.total, merged.worldStructure.areaUnits, {});
  const cultivators = resolveQuantity(merged.cultivators.count, merged.worldStructure.areaUnits, { population });
  const settlements = resolveQuantity(merged.population.settlements, merged.worldStructure.areaUnits, { population, cultivators, factions: merged.factions.count });
  const spiritVeinCount = resolveQuantity(merged.environment.spiritVeinCount, merged.worldStructure.areaUnits, { population, cultivators, factions: merged.factions.count });
  if (!Number.isInteger(population) || population < 50_000 || population > 100_000_000) addIssue(issues, 'error', 'population.out_of_range', 'population.total', '凡俗人口必须位于 5 万到 1 亿之间。');
  if (!Number.isInteger(cultivators) || cultivators < 100 || cultivators > 50_000) addIssue(issues, 'error', 'cultivators.out_of_range', 'cultivators.count', '初始修士必须位于 100 到 50000 人之间。');
  if (!Number.isInteger(merged.cultivators.minimumRecognizedFamilyMembers) || merged.cultivators.minimumRecognizedFamilyMembers < 2 || merged.cultivators.minimumRecognizedFamilyMembers > 100) addIssue(issues, 'error', 'cultivators.family_threshold', 'cultivators.minimumRecognizedFamilyMembers', '正式家族人数门槛必须是 2 到 100 的整数。');
  if (!Number.isFinite(merged.cultivators.familyAbsorptionStrengthGap) || merged.cultivators.familyAbsorptionStrengthGap < 0 || merged.cultivators.familyAbsorptionStrengthGap > 500) addIssue(issues, 'error', 'cultivators.family_absorption_gap', 'cultivators.familyAbsorptionStrengthGap', '婚配后弱方家族归为分家的实力差门槛必须位于 0 到 500。');
  if (merged.explicitObjects.filter((item) => item.kind === 'cultivator').length > cultivators) addIssue(issues, 'error', 'explicit.too_many_cultivators', 'explicitObjects', '显式修士数量超过解析后的修士总量。');
  if (!Number.isInteger(settlements) || settlements < 1) addIssue(issues, 'error', 'population.invalid_settlements', 'population.settlements', '至少需要一个聚落。');
  if (!Number.isInteger(spiritVeinCount) || spiritVeinCount < 0 || spiritVeinCount > 100_000) addIssue(issues, 'error', 'environment.invalid_spirit_vein_count', 'environment.spiritVeinCount', '灵脉数量必须解析为 0 到 100000 之间的整数。');
  validateContentDistribution(merged.population.races, 'population.races', new Set(catalog.populationTypes.filter((item) => item.category === 'race').map((item) => item.id)), issues);
  validateContentDistribution(merged.population.occupations, 'population.occupations', new Set(catalog.populationTypes.filter((item) => item.category === 'occupation').map((item) => item.id)), issues);
  validateContentDistribution(merged.population.socialClasses, 'population.socialClasses', new Set(catalog.populationTypes.filter((item) => item.category === 'social-class').map((item) => item.id)), issues);
  validateStableList(merged.population.regionWeights, 'population.regionWeights', issues);
  let populationRegionWeightTotal = 0;
  for (const entry of merged.population.regionWeights) {
    if (!Number.isInteger(entry.regionId) || entry.regionId < 1 || entry.regionId > merged.worldStructure.regionCount) addIssue(issues, 'error', 'population.invalid_region_weight', `population.regionWeights.${entry.id}`, `区域 ${entry.regionId} 不存在。`);
    if (!Number.isFinite(entry.weight) || entry.weight < 0) addIssue(issues, 'error', 'population.invalid_region_weight', `population.regionWeights.${entry.id}`, '区域人口权重必须是非负有限数。');
    else populationRegionWeightTotal += entry.weight;
  }
  if (merged.population.regionWeights.length > 0 && populationRegionWeightTotal <= 0) addIssue(issues, 'error', 'population.zero_region_weights', 'population.regionWeights', '区域人口权重总和必须大于零。');
  for (const [path, value] of [
    ['population.habitabilityInfluence', merged.population.habitabilityInfluence], ['population.relationshipDensity', merged.population.relationshipDensity],
    ['population.talentDiscoveryRatio', merged.population.talentDiscoveryRatio], ['cultivators.independentRatio', merged.cultivators.independentRatio],
    ['cultivators.masterDiscipleDensity', merged.cultivators.masterDiscipleDensity], ['cultivators.allyDensity', merged.cultivators.allyDensity],
    ['cultivators.enemyDensity', merged.cultivators.enemyDensity], ['factions.relationDensity', merged.factions.relationDensity],
  ] as const) if (value < 0 || value > 1) addIssue(issues, 'error', 'config.ratio_out_of_range', path, `${path} 必须位于 0 到 1。`);
  validateDistribution(merged.cultivators.aptitude, 'cultivators.aptitude', issues, [0, 100]);
  validateContentDistribution(merged.cultivators.realmWeights, 'cultivators.realmWeights', new Set(catalog.realms.map((item) => item.id)), issues);
  validateContentDistribution(merged.cultivators.spiritRoots, 'cultivators.spiritRoots', new Set(catalog.cultivatorTraits.filter((item) => item.category === 'spirit-root').map((item) => item.id)), issues);
  validateContentDistribution(merged.cultivators.constitutions, 'cultivators.constitutions', new Set(catalog.cultivatorTraits.filter((item) => item.category === 'constitution').map((item) => item.id)), issues);
  validateContentDistribution(merged.cultivators.personalityTags, 'cultivators.personalityTags', new Set(catalog.cultivatorTraits.filter((item) => item.category === 'personality').map((item) => item.id)), issues);
  validateContentDistribution(merged.cultivators.genders, 'cultivators.genders', new Set(catalog.genders.map((item) => item.id)), issues);
  validateContentDistribution(characterGeneration.distributions.goal, 'cultivators.goalWeights', new Set(catalog.goals.map((item) => item.id)), issues);
  validateContentDistribution(characterGeneration.distributions['decision-profile'], 'cultivators.decisionProfileWeights', new Set(catalog.decisionProfiles.map((item) => item.id)), issues);
  validateContentDistribution(merged.cultivators.initialTechniques, 'cultivators.initialTechniques', new Set(catalog.cultivationAssets.filter((item) => item.category === 'technique').map((item) => item.id)), issues);
  validateContentDistribution(merged.cultivators.initialSpells, 'cultivators.initialSpells', new Set(catalog.cultivationAssets.filter((item) => item.category === 'spell').map((item) => item.id)), issues);
  validateContentDistribution(merged.cultivators.initialItems, 'cultivators.initialItems', new Set(catalog.cultivationAssets.filter((item) => item.category === 'item').map((item) => item.id)), issues);
  validateStableList(merged.cultivators.regionPreferences, 'cultivators.regionPreferences', issues);
  for (const preference of merged.cultivators.regionPreferences) {
    if (!catalog.realms.some((item) => item.id === preference.realmId)) addIssue(issues, 'error', 'cultivators.unknown_realm', `cultivators.regionPreferences.${preference.id}`, `境界不存在：${preference.realmId}`);
    for (const terrainId of preference.terrainIds) if (!catalog.terrainTypes.some((item) => item.id === terrainId)) addIssue(issues, 'error', 'environment.unknown_terrain', `cultivators.regionPreferences.${preference.id}`, `地貌不存在：${terrainId}`);
    if (!Number.isFinite(preference.weight) || preference.weight < 0) addIssue(issues, 'error', 'cultivators.invalid_region_preference', `cultivators.regionPreferences.${preference.id}`, '区域偏好权重必须是非负有限数。');
  }
  validateDistribution(merged.cultivators.age, 'cultivators.age', issues, [0, 100_000]);
  validateDistribution(merged.cultivators.initialSpiritStones, 'cultivators.initialSpiritStones', issues, [0, Number.MAX_SAFE_INTEGER]);
  validateDistribution(merged.cultivators.initialInjury, 'cultivators.initialInjury', issues, [0, 100]);
  if (!Number.isInteger(merged.factions.count) || merged.factions.count < 1 || merged.factions.count > 30) addIssue(issues, 'error', 'factions.out_of_range', 'factions.count', '初始势力数量必须位于 1 到 30。');
  validateDistribution(merged.factions.typeWeights, 'factions.typeWeights', issues);
  if (merged.factions.typeWeights.kind === 'range') addIssue(issues, 'error', 'factions.invalid_type_distribution', 'factions.typeWeights', '势力类型内容 ID 不支持范围分布。');
  if (merged.factions.typeWeights.kind === 'weighted') for (const entry of merged.factions.typeWeights.entries) if (!catalog.factionTypes.some((type) => type.id === entry.value && type.governance !== 'independent')) addIssue(issues, 'error', 'factions.unknown_type', 'factions.typeWeights', `势力类型不存在或不可生成：${entry.value}`);
  if (merged.factions.typeWeights.kind === 'constant') {
    const typeId = merged.factions.typeWeights.value;
    if (!catalog.factionTypes.some((type) => type.id === typeId && type.governance !== 'independent')) addIssue(issues, 'error', 'factions.unknown_type', 'factions.typeWeights', `势力类型不存在或不可生成：${typeId}`);
  }
  validateDistribution(merged.factions.initialTreasury, 'factions.initialTreasury', issues, [0, Number.MAX_SAFE_INTEGER]);
  validateDistribution(merged.factions.level, 'factions.level', issues, [1, 100]);
  validateDistribution(merged.factions.policyWeights, 'factions.policyWeights', issues);
  if (merged.factions.policyWeights.kind === 'range') addIssue(issues, 'error', 'factions.invalid_policy_distribution', 'factions.policyWeights', '势力政策不支持范围分布。');
  const policies = merged.factions.policyWeights.kind === 'constant' ? [merged.factions.policyWeights.value]
    : merged.factions.policyWeights.kind === 'weighted' ? merged.factions.policyWeights.entries.map((entry) => entry.value) : [];
  for (const policy of policies) if (!FACTION_POLICIES.has(policy)) addIssue(issues, 'error', 'factions.unknown_policy', 'factions.policyWeights', `未知势力政策：${policy}`);
  validateDistribution(merged.factions.initialMembers, 'factions.initialMembers', issues, [0, Number.MAX_SAFE_INTEGER]);
  validateDistribution(merged.factions.initialInfluence, 'factions.initialInfluence', issues, [0, 100]);
  for (const [resource, value] of Object.entries(merged.factions.initialInventory)) if (value !== undefined && (!Number.isFinite(value) || value < 0)) addIssue(issues, 'error', 'factions.invalid_inventory', `factions.initialInventory.${resource}`, '势力初始库存必须是非负有限数。');
  for (const [relation, value] of Object.entries(merged.factions.diplomacy)) if (value !== undefined && (!Number.isFinite(value) || value < 0 || value > 1)) addIssue(issues, 'error', 'config.ratio_out_of_range', `factions.diplomacy.${relation}`, '外交关系比例必须位于 0 到 1。');

  validateStableList(merged.initialRules, 'initialRules', issues, true);
  for (const requiredRule of ['core:regional-economy', 'core:mortal-cycle', 'core:breakthrough', 'core:command-validation']) if (!merged.initialRules.some((rule) => rule.id === requiredRule)) addIssue(issues, 'error', 'rules.required_missing', 'initialRules', `缺少核心规则 ${requiredRule}；如需关闭，请保留规则并设置 enabled: false。`);
  validateStableList(merged.worldContent.placements, 'worldContent.placements', issues);
  if (!catalog.resources.some((item) => item.id === merged.worldContent.primaryCurrencyId && item.category === 'currency')) addIssue(issues, 'error', 'content.invalid_currency', 'worldContent.primaryCurrencyId', `主货币不存在或不是货币资源：${merged.worldContent.primaryCurrencyId}`);
  let generatedContentCount = settlements;
  for (const placement of merged.worldContent.placements) {
    const path = `worldContent.placements.${placement.id}`;
    if (!catalog.locationTypes.some((item) => item.id === placement.locationTypeId)) addIssue(issues, 'error', 'content.unknown_placement', path, `地点类型不存在：${placement.locationTypeId}`);
    validateQuantity(placement.count, `${path}.count`, issues);
    const count = resolveQuantity(placement.count, merged.worldStructure.areaUnits, { population, cultivators, factions: merged.factions.count });
    if (!Number.isInteger(count) || count < 0) addIssue(issues, 'error', 'content.invalid_count', `${path}.count`, '内容对象数量必须解析为非负整数。');
    else generatedContentCount += count;
    if (placement.level) validateDistribution(placement.level, `${path}.level`, issues, [1, 100]);
    if (placement.hiddenRatio !== undefined && (placement.hiddenRatio < 0 || placement.hiddenRatio > 1)) addIssue(issues, 'error', 'config.ratio_out_of_range', `${path}.hiddenRatio`, '隐藏比例必须位于 0 到 1。');
  }
  if (generatedContentCount > 10_000) addIssue(issues, 'error', 'content.too_many_objects', 'worldContent', '初始地点和资源对象总量不能超过 10000。');
  validateExplicitObjects(merged.explicitObjects, merged, catalog, issues);
  validateStableList(merged.extensions, 'extensions', issues, true);
  const extensionById = new Map(catalog.configExtensions.map((item) => [item.id, item]));
  for (const extension of merged.extensions) {
    const registered = extensionById.get(extension.id as never);
    if (!registered) addIssue(issues, extension.required ? 'error' : 'warning', extension.required ? 'extension.required_missing' : 'extension.unregistered', `extensions.${extension.id}`, `扩展未注册：${extension.id}`);
    else if (registered.version !== extension.version) addIssue(issues, 'error', 'extension.version_mismatch', `extensions.${extension.id}`, `扩展 ${extension.id} 需要版本 ${extension.version}，当前为 ${registered.version}。`);
    else validateExtensionData(extension, registered, issues);
  }
  for (const definition of catalog.configExtensions.filter((item) => item.requiredByDefault)) if (!merged.extensions.some((item) => item.id === definition.id)) addIssue(issues, 'error', 'extension.required_missing', 'extensions', `缺少内容包要求的扩展配置：${definition.id}`);

  const installedPacks = new Map(catalog.packs.map((pack) => [pack.id, pack]));
  validateStableList(merged.dependencies.contentPacks, 'dependencies.contentPacks', issues, true);
  const requested = merged.dependencies.contentPacks.length ? merged.dependencies.contentPacks : catalog.packs;
  const resolvedPacks = requested.flatMap((reference, index) => {
    const installed = installedPacks.get(reference.id as never);
    if (!isContentId(reference.id) || !installed) { addIssue(issues, 'error', 'dependency.missing_pack', `dependencies.contentPacks[${index}]`, `内容包不存在：${reference.id}`); return []; }
    if (installed.version !== reference.version) addIssue(issues, 'error', 'dependency.pack_version_mismatch', `dependencies.contentPacks[${index}]`, `内容包 ${reference.id} 版本不匹配。`);
    if (reference.hash && installed.hash !== reference.hash) addIssue(issues, 'error', 'dependency.pack_hash_mismatch', `dependencies.contentPacks[${index}]`, `内容包 ${reference.id} 哈希不匹配。`);
    if (reference.loadOrder !== undefined && installed.loadOrder !== reference.loadOrder) addIssue(issues, 'error', 'dependency.pack_order_mismatch', `dependencies.contentPacks[${index}]`, `内容包 ${reference.id} 加载顺序不匹配。`);
    return [{ id: installed.id, version: installed.version, hash: installed.hash, loadOrder: installed.loadOrder }];
  });
  if (!isContentId(merged.dependencies.generator.id)) addIssue(issues, 'error', 'dependency.invalid_generator_id', 'dependencies.generator', '生成器 ID 必须是 ContentId。');
  if (merged.dependencies.generator.id !== 'core:continent_v1' || merged.dependencies.generator.version !== '1.0.0') addIssue(issues, 'error', 'dependency.unsupported_generator', 'dependencies.generator', '当前仅支持 core:continent_v1@1.0.0。');

  const errors = issues.filter((item) => item.severity === 'error');
  const warnings = issues.filter((item) => item.severity === 'warning');
  const report: ValidationReport = { valid: errors.length === 0, issues, errors, warnings };
  if (!report.valid) return { report };

  const payload = {
    schemaVersion: 7 as const,
    dependencies: { contentPacks: resolvedPacks, generator: { id: parseContentId(merged.dependencies.generator.id), version: merged.dependencies.generator.version } },
    metadata: { ...merged.metadata, id: parseContentId(merged.metadata.id) },
    randomness: { ...merged.randomness, streams: structuredClone(merged.randomness.streams) },
    chronology: { ...merged.chronology, calendarId: parseContentId(merged.chronology.calendarId) },
    worldStructure: { ...merged.worldStructure, domains: merged.worldStructure.domains.map((domain) => ({ ...domain, id: parseContentId(domain.id), type: parseContentId(domain.type), generatorId: parseContentId(domain.generatorId) })) },
    environment: {
      ...merged.environment, spiritVeinCount, terrainWeights: normalizeDistribution(merged.environment.terrainWeights), baseAura: normalizeDistribution(merged.environment.baseAura), danger: normalizeDistribution(merged.environment.danger),
      prosperity: normalizeDistribution(merged.environment.prosperity), spiritStoneReserve: normalizeDistribution(merged.environment.spiritStoneReserve),
      herbReserve: normalizeDistribution(merged.environment.herbReserve), mineralReserve: normalizeDistribution(merged.environment.mineralReserve),
      spiritVeinLevel: normalizeDistribution(merged.environment.spiritVeinLevel), ecologyRichness: normalizeDistribution(merged.environment.ecologyRichness),
    },
    socialDynamics: structuredClone(merged.socialDynamics),
    characterGeneration: { selectedWorldTagIds: characterGeneration.selectedIds.map(parseContentId), weightOverrides: structuredClone(merged.characterGeneration.weightOverrides), weightTrace: structuredClone(characterGeneration.trace) },
    population: {
      ...merged.population, total: population, settlements,
      races: characterGeneration.distributions.race, occupations: normalizeDistribution(merged.population.occupations),
      socialClasses: normalizeDistribution(merged.population.socialClasses), age: normalizeDistribution(merged.population.age),
      wealth: normalizeDistribution(merged.population.wealth), health: normalizeDistribution(merged.population.health), familySize: normalizeDistribution(merged.population.familySize),
    },
    cultivators: {
      ...merged.cultivators, count: cultivators,
      realmWeights: characterGeneration.distributions.realm, spiritRoots: characterGeneration.distributions['spirit-root'],
      constitutions: characterGeneration.distributions.constitution, personalityTags: characterGeneration.distributions.personality,
      genders: characterGeneration.distributions.gender, goalWeights: characterGeneration.distributions.goal,
      decisionProfileWeights: characterGeneration.distributions['decision-profile'],
      initialTechniques: normalizeDistribution(merged.cultivators.initialTechniques), initialSpells: normalizeDistribution(merged.cultivators.initialSpells),
      initialItems: normalizeDistribution(merged.cultivators.initialItems), aptitude: normalizeDistribution(merged.cultivators.aptitude),
      age: normalizeDistribution(merged.cultivators.age), initialSpiritStones: normalizeDistribution(merged.cultivators.initialSpiritStones),
      initialInjury: normalizeDistribution(merged.cultivators.initialInjury),
    },
    factions: {
      ...merged.factions, typeWeights: normalizeDistribution(merged.factions.typeWeights), level: normalizeDistribution(merged.factions.level),
      policyWeights: normalizeDistribution(merged.factions.policyWeights), initialTreasury: normalizeDistribution(merged.factions.initialTreasury),
      initialMembers: normalizeDistribution(merged.factions.initialMembers), initialInfluence: normalizeDistribution(merged.factions.initialInfluence),
      initialInventory: structuredClone(merged.factions.initialInventory),
      diplomacy: {
        allyRatio: merged.factions.diplomacy.allyRatio ?? 0,
        enemyRatio: merged.factions.diplomacy.enemyRatio ?? 0,
        competitiveRatio: merged.factions.diplomacy.competitiveRatio ?? 0,
        subjectRatio: merged.factions.diplomacy.subjectRatio ?? 0,
      },
    },
    worldContent: { ...structuredClone(merged.worldContent), primaryCurrencyId: merged.worldContent.primaryCurrencyId as ResolvedWorldConfig['worldContent']['primaryCurrencyId'] }, initialRules: structuredClone(merged.initialRules),
    explicitObjects: structuredClone(merged.explicitObjects), extensions: structuredClone(merged.extensions),
  };
  return { report, config: freezeResolvedWorldConfig({ ...payload, provenance, configHash: stableHash(payload) }) };
}

export function validateWorldConfig(source: WorldConfigSource, contentCatalog: ContentCatalog = CORE_CONTENT_CATALOG): ValidationReport {
  return build(source, contentCatalog).report;
}

export function resolveWorldConfig(source: WorldConfigSource = DEFAULT_WORLD_CONFIG_SOURCE, contentCatalog: ContentCatalog = CORE_CONTENT_CATALOG): ResolvedWorldConfig {
  const result = build(source, contentCatalog);
  if (!result.config) throw new ConfigValidationError(result.report);
  return result.config;
}
