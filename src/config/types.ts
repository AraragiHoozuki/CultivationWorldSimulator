import type { ContentId } from './contentId';
import type { CharacterWeightCategory } from '../content/types';

export type Distribution<T> =
  | { kind: 'constant'; value: T }
  | { kind: 'range'; min: T; max: T }
  | { kind: 'weighted'; entries: Array<{ id: string; value: T; weight: number }> };

export type QuantityReference = 'population' | 'area' | 'cultivators' | 'factions';
export type QuantitySpec =
  | { kind: 'absolute'; value: number }
  | { kind: 'per-area'; valuePerUnit: number }
  | { kind: 'per-population'; valuePer: number; populationUnit: number }
  | { kind: 'relative'; reference: QuantityReference; multiplier: number };

export interface ContentRef<TKind extends string = string> {
  id: string;
  kind?: TKind;
  sourcePack?: string;
  version?: string;
}

export interface NamedRandomStreamSpec {
  id: string;
  seed?: number;
}

export interface WorldDomainSpec {
  id: string;
  type: string;
  generatorId: string;
  areaUnits: number;
  regionCount: number;
}

export interface InitialRuleSpec {
  id: string;
  name?: string;
  description?: string;
  enabled: boolean;
  priority?: number;
  scope?: RuleScopeKind;
  trigger?: RuleTriggerSpec;
  conditions?: RuleCondition[];
  effects?: RuleEffect[];
  cooldownMonths?: number;
  maxFiringsPerPeriod?: number;
  builtin?: string;
  parameters?: Record<string, number | string | boolean>;
}

export type RuleScopeKind = 'global' | 'region' | 'location' | 'faction' | 'cultivator';
export type RuleComparison = 'lt' | 'lte' | 'eq' | 'gte' | 'gt';
export type RuleMetricField = string;
export type RuleValue = { kind: 'constant'; value: number | string | boolean } | { kind: 'field'; field: RuleMetricField };
export type RuleTriggerSpec =
  | { kind: 'time'; phase: 'month-start' | 'month-end' | 'year-start'; intervalMonths: number }
  | { kind: 'status'; phase: 'month-end' | 'year-end' }
  | { kind: 'fact'; factKinds: string[]; minimumImportance?: number };
export type RuleCondition =
  | { kind: 'all'; conditions: RuleCondition[] }
  | { kind: 'any'; conditions: RuleCondition[] }
  | { kind: 'not'; condition: RuleCondition }
  | { kind: 'threshold'; field: RuleMetricField; comparison: RuleComparison; value: RuleValue }
  | { kind: 'time-window'; startMonth: number; endMonth: number }
  | { kind: 'fact-count'; factKinds: string[]; withinMonths: number; comparison: RuleComparison; count: number }
  | { kind: 'has-resource'; resourceId: string; comparison: RuleComparison; amount: RuleValue };
export type RuleEffect =
  | { kind: 'adjust-metric'; field: RuleMetricField; delta: RuleValue; minimum?: number; maximum?: number }
  | { kind: 'transfer-resource'; resourceId: string; amount: RuleValue; from: 'scope' | 'world'; to: 'scope' | 'world' }
  | { kind: 'command'; commandKind: string; parameters: Record<string, string | number | boolean> }
  | { kind: 'toggle-rule'; ruleId: string; enabled: boolean };

export interface SocialDynamicsConfig {
  overallDanger: number;
  socialDarwinismProbability: number;
  profitLethalIntentProbability: number;
  conflictFrequency: number;
  cooperationRate: number;
  orderStrength: number;
  wealthInequality: number;
  resourceCompetition: number;
  populationMobility: number;
}

export type CharacterWeightOverrides = Partial<Record<CharacterWeightCategory, Record<string, number>>>;
export interface CharacterWeightTraceEntry {
  contentId: string;
  defaultWeight: number;
  presetWeight?: number;
  tagMultiplier: number;
  socialMultiplier: number;
  playerWeight?: number;
  finalWeight: number;
  normalizedWeight: number;
}

export interface ContentPlacementSpec {
  id: string;
  locationTypeId: string;
  count: QuantitySpec;
  level?: Distribution<number>;
  hiddenRatio?: number;
  resourceWeights?: Distribution<string>;
  ownerPolicy?: 'none' | 'matching-faction' | 'nearest-faction';
}

export interface RegionPopulationWeightSpec {
  id: string;
  regionId: number;
  weight: number;
}

export interface CultivatorRegionPreferenceSpec {
  id: string;
  realmId: string;
  terrainIds: string[];
  weight: number;
}

interface ExplicitObjectBase {
  id: string;
  name?: string;
  regionId?: number;
}

export interface ExplicitRegionSpec extends ExplicitObjectBase {
  kind: 'region';
  terrainId?: string;
  aura?: number;
  danger?: number;
  prosperity?: number;
}

export interface ExplicitFactionSpec extends ExplicitObjectBase {
  kind: 'faction';
  typeId: string;
  treasury?: number;
  policy?: 'cultivation' | 'commerce' | 'expansion' | 'stability';
}

export interface ExplicitCultivatorSpec extends ExplicitObjectBase {
  kind: 'cultivator';
  realmId?: string;
  raceId?: string;
  spiritRootId?: string;
  constitutionId?: string;
  constitutionIds?: string[];
  personalityTagId?: string;
  genderId?: string;
  techniqueId?: string;
  spellId?: string;
  itemId?: string;
  aptitude?: number;
  ageYears?: number;
  factionId?: string;
  spiritStones?: number;
}

export interface ExplicitContentObjectSpec extends ExplicitObjectBase {
  kind: 'location';
  locationTypeId: string;
  level?: number;
}

export type ExplicitObjectSpec =
  | ExplicitRegionSpec
  | ExplicitFactionSpec
  | ExplicitCultivatorSpec
  | ExplicitContentObjectSpec;

export interface ExtensionBlock {
  id: string;
  version: string;
  required?: boolean;
  data: unknown;
}

export interface WorldConfigValues {
  dependencies?: {
    contentPacks?: Array<{ id: string; version: string; hash?: string; loadOrder?: number }>;
    generator?: { id: string; version: string };
  };
  metadata?: {
    id?: string;
    name?: string;
    description?: string;
    tags?: string[];
  };
  randomness?: {
    masterSeed?: number;
    algorithmVersion?: 'xorshift32-v1';
    streams?: NamedRandomStreamSpec[];
  };
  chronology?: {
    calendarId?: string;
    initialYear?: number;
    initialMonth?: number;
    eraLabel?: string;
  };
  worldStructure?: {
    continentCount?: number;
    regionCount?: number;
    areaUnits?: number;
    domains?: WorldDomainSpec[];
    connectivity?: number;
    barrierDensity?: number;
    baseMovementCost?: number;
  };
  environment?: {
    terrainWeights?: Distribution<string>;
    baseAura?: Distribution<number>;
    auraVariation?: number;
    auraConcentration?: number;
    danger?: Distribution<number>;
    prosperity?: Distribution<number>;
    spiritStoneReserve?: Distribution<number>;
    herbReserve?: Distribution<number>;
    mineralReserve?: Distribution<number>;
    resourceDensity?: number;
    spiritVeinCount?: QuantitySpec;
    spiritVeinLevel?: Distribution<number>;
    ecologyRichness?: Distribution<number>;
    disasterSensitivity?: number;
  };
  socialDynamics?: Partial<SocialDynamicsConfig>;
  characterGeneration?: {
    selectedWorldTagIds?: string[];
    weightOverrides?: CharacterWeightOverrides;
  };
  population?: {
    total?: QuantitySpec;
    settlements?: QuantitySpec;
    races?: Distribution<string>;
    occupations?: Distribution<string>;
    socialClasses?: Distribution<string>;
    age?: Distribution<number>;
    wealth?: Distribution<number>;
    health?: Distribution<number>;
    habitabilityInfluence?: number;
    familySize?: Distribution<number>;
    relationshipDensity?: number;
    talentDiscoveryRatio?: number;
    regionWeights?: RegionPopulationWeightSpec[];
  };
  cultivators?: {
    count?: QuantitySpec;
    realmWeights?: Distribution<string>;
    spiritRoots?: Distribution<string>;
    constitutions?: Distribution<string>;
    personalityTags?: Distribution<string>;
    genders?: Distribution<string>;
    goalWeights?: Distribution<string>;
    decisionProfileWeights?: Distribution<string>;
    initialTechniques?: Distribution<string>;
    initialSpells?: Distribution<string>;
    initialItems?: Distribution<string>;
    aptitude?: Distribution<number>;
    age?: Distribution<number>;
    independentRatio?: number;
    initialSpiritStones?: Distribution<number>;
    initialInjury?: Distribution<number>;
    masterDiscipleDensity?: number;
    allyDensity?: number;
    enemyDensity?: number;
    regionPreferences?: CultivatorRegionPreferenceSpec[];
    kinshipLimitGenerations?: number;
    awakeningMinAgeYears?: number;
    awakeningMaxAgeYears?: number;
    pregnancyMonths?: number;
    annualPartnershipChance?: number;
    annualConceptionChance?: number;
    minimumRecognizedFamilyMembers?: number;
    familyAbsorptionStrengthGap?: number;
  };
  factions?: {
    count?: number;
    typeWeights?: Distribution<string>;
    level?: Distribution<number>;
    policyWeights?: Distribution<'cultivation' | 'commerce' | 'expansion' | 'stability'>;
    leaderSelection?: 'realm-influence' | 'realm-aptitude' | 'influence';
    initialTreasury?: Distribution<number>;
    initialMembers?: Distribution<number>;
    initialInfluence?: Distribution<number>;
    initialInventory?: Record<string, number>;
    relationDensity?: number;
    diplomacy?: { allyRatio?: number; enemyRatio?: number; competitiveRatio?: number; subjectRatio?: number };
  };
  worldContent?: { primaryCurrencyId?: string; placements?: ContentPlacementSpec[]; initialOpportunityDensity?: number; opportunityTypeWeights?: Distribution<string> };
  initialRules?: InitialRuleSpec[];
  explicitObjects?: ExplicitObjectSpec[];
  extensions?: ExtensionBlock[];
}

export type ConfigListPath =
  | 'dependencies.contentPacks'
  | 'randomness.streams'
  | 'worldStructure.domains'
  | 'population.regionWeights'
  | 'cultivators.regionPreferences'
  | 'worldContent.placements'
  | 'initialRules'
  | 'explicitObjects'
  | 'extensions';

interface ConfigListElementMap {
  'dependencies.contentPacks': { id: string; version: string; hash?: string; loadOrder?: number };
  'randomness.streams': NamedRandomStreamSpec;
  'worldStructure.domains': WorldDomainSpec;
  'population.regionWeights': RegionPopulationWeightSpec;
  'cultivators.regionPreferences': CultivatorRegionPreferenceSpec;
  'worldContent.placements': ContentPlacementSpec;
  initialRules: InitialRuleSpec;
  explicitObjects: ExplicitObjectSpec;
  extensions: ExtensionBlock;
}

export type ConfigListOperation = {
  [P in ConfigListPath]: {
    path: P;
    op: 'add' | 'remove' | 'replace' | 'merge';
    id: string;
    value?: ConfigListElementMap[P];
  }
}[ConfigListPath];

export interface ConfigLayer {
  id: string;
  order: number;
  kind: 'preset' | 'theme' | 'player' | 'local-object';
  source?: string;
  overrides?: WorldConfigValues;
  operations?: ConfigListOperation[];
}

export interface WorldConfigSource extends WorldConfigValues {
  schemaVersion?: 7;
  basePresetId?: string;
  layers?: ConfigLayer[];
}

export interface ResolvedContentRef<TKind extends string = string> {
  readonly id: ContentId;
  readonly kind?: TKind;
  readonly sourcePack?: ContentId;
  readonly version?: string;
}

export interface ResolvedWorldConfig {
  readonly schemaVersion: 7;
  readonly dependencies: {
    readonly contentPacks: ReadonlyArray<{ id: ContentId; version: string; hash: string; loadOrder: number }>;
    readonly generator: { id: ContentId; version: string };
  };
  readonly metadata: { readonly id: ContentId; readonly name: string; readonly description: string; readonly tags: readonly string[] };
  readonly randomness: {
    readonly masterSeed: number;
    readonly algorithmVersion: 'xorshift32-v1';
    readonly streams: ReadonlyArray<{ id: string; seed?: number }>;
  };
  readonly chronology: { readonly calendarId: ContentId; readonly initialYear: number; readonly initialMonth: number; readonly eraLabel: string };
  readonly worldStructure: {
    readonly continentCount: number; readonly regionCount: number; readonly areaUnits: number;
    readonly domains: ReadonlyArray<{ id: ContentId; type: ContentId; generatorId: ContentId; areaUnits: number; regionCount: number }>;
    readonly connectivity: number; readonly barrierDensity: number; readonly baseMovementCost: number;
  };
  readonly environment: Omit<Required<NonNullable<WorldConfigValues['environment']>>, 'spiritVeinCount'> & { readonly spiritVeinCount: number };
  readonly socialDynamics: Readonly<SocialDynamicsConfig>;
  readonly characterGeneration: {
    readonly selectedWorldTagIds: readonly ContentId[];
    readonly weightOverrides: Readonly<CharacterWeightOverrides>;
    readonly weightTrace: Readonly<Record<CharacterWeightCategory, readonly CharacterWeightTraceEntry[]>>;
  };
  readonly population: Omit<Required<NonNullable<WorldConfigValues['population']>>, 'total' | 'settlements'> & { readonly total: number; readonly settlements: number };
  readonly cultivators: Omit<Required<NonNullable<WorldConfigValues['cultivators']>>, 'count'> & { readonly count: number };
  readonly factions: Omit<Required<NonNullable<WorldConfigValues['factions']>>, 'initialInventory' | 'diplomacy'> & {
    readonly initialInventory: Readonly<Record<string, number>>;
    readonly diplomacy: { readonly allyRatio: number; readonly enemyRatio: number; readonly competitiveRatio: number; readonly subjectRatio: number };
  };
  readonly worldContent: { readonly primaryCurrencyId: ContentId; readonly placements: readonly ContentPlacementSpec[]; readonly initialOpportunityDensity: number; readonly opportunityTypeWeights: Distribution<string> };
  readonly initialRules: readonly InitialRuleSpec[];
  readonly explicitObjects: readonly ExplicitObjectSpec[];
  readonly extensions: readonly ExtensionBlock[];
  readonly provenance: Readonly<Record<string, string>>;
  readonly configHash: string;
}

export interface ConfigIssue {
  severity: 'error' | 'warning';
  code: string;
  path: string;
  message: string;
  suggestion?: string;
}

export interface ValidationReport {
  valid: boolean;
  issues: ConfigIssue[];
  errors: ConfigIssue[];
  warnings: ConfigIssue[];
}
