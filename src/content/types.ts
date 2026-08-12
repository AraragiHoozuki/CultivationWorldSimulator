import type { ContentId } from '../config/contentId';

export interface DataPackDependency {
  id: string;
  version: string;
}

export interface DataPackManifest {
  schemaVersion: 6;
  id: string;
  name: string;
  version: string;
  loadOrder: number;
  description?: string;
  dependencies?: DataPackDependency[];
  integrity?: string;
}

export interface ContentDefinitionBase {
  id: string;
  name: string;
  description?: string;
}

export interface RealmDefinition extends ContentDefinitionBase {
  initialWeight: number;
  rank: number;
  progressRequired: number;
  baseCultivationGain: number;
  preparationTarget: number;
  lifespanBonusYears: number;
  breakthroughDifficulty: number;
  cultivationDifficulty?: number;
  auraCost?: number;
}

export interface ResourceDefinition extends ContentDefinitionBase {
  category: 'currency' | 'herb' | 'ore' | 'artifact' | 'knowledge';
  baseValue: number;
  renewable: boolean;
  productionRate?: number;
  regenerationRate?: number;
  consumptionRate?: number;
  marketPriceWeight?: number;
  terrainModifiers?: Partial<Record<string, number>>;
  cultivationPower?: number;
  breakthroughPower?: number;
  recoveryPower?: number;
}

export interface TerrainDefinition extends ContentDefinitionBase {
  movementCost: number;
  habitability: number;
  dangerModifier: number;
}

export interface PopulationTypeDefinition extends ContentDefinitionBase {
  category: 'race' | 'occupation' | 'social-class';
  initialWeight?: number;
}

export interface CultivatorTraitDefinition extends ContentDefinitionBase {
  category: 'spirit-root' | 'constitution' | 'personality';
  initialWeight: number;
  cultivationModifier?: number;
  breakthroughModifier?: number;
  recoveryModifier?: number;
  fertilityModifier?: number;
  inheritanceWeight?: number;
  autonomy?: number;
  obedience?: number;
  sociability?: number;
  grudge?: number;
  aggression?: number;
  provocation?: number;
  cruelty?: number;
  honor?: number;
  greed?: number;
  socialDarwinismAffinity?: number;
}

export interface GoalDefinition extends ContentDefinitionBase {
  initialWeight: number;
  utilityWeights: { survival: number; cultivation: number; safety: number; wealth: number; status: number; relationship: number; goal: number };
}

export interface DecisionProfileDefinition extends ContentDefinitionBase {
  initialWeight: number;
  riskAversion: number;
  relationshipSensitivity: number;
  planSwitchCost: number;
  minimumAcceptedScore: number;
}

export interface PlanTemplateStepDefinition {
  id: string;
  action: string;
  condition?: string;
  alternativeAction?: string;
}

export interface PlanTemplateDefinition extends ContentDefinitionBase {
  category: 'breakthrough' | 'recovery' | 'relocation' | 'wealth' | 'faction' | 'relationship';
  goalIds: string[];
  steps: PlanTemplateStepDefinition[];
  timeoutMonths: number;
  retryLimit: number;
}

export interface CultivationAssetDefinition extends ContentDefinitionBase {
  category: 'technique' | 'spell' | 'item';
  cultivationMultiplier?: number;
  breakthroughMultiplier?: number;
  auraEfficiency?: number;
  compatibleSpiritRootIds?: string[];
  minimumRealmRank?: number;
  learningMonths?: number;
  learningCost?: number;
  minimumMastery?: number;
  inheritable?: boolean;
}

export interface GenderDefinition extends ContentDefinitionBase {
  initialWeight: number;
  canGestate: boolean;
  canImpregnate: boolean;
  fertilityModifier: number;
  minParentAgeYears: number;
  maxParentAgeYears: number;
}

export interface FactionTypeDefinition extends ContentDefinitionBase {
  governance: 'hierarchy' | 'family' | 'council' | 'independent';
  recruitmentBias: number;
  memberUpkeep?: number;
  cultivationSupport?: number;
  orderPreference?: number;
  violenceTolerance?: number;
}

export interface OpportunityRequirementDefinition { minimumRealmRank?: number; traitIds?: string[]; resources?: Record<string, number>; minimumTeamSize?: number; terrainIds?: string[]; locationTypeIds?: string[]; activeMonths?: number[]; }
export interface OpportunityRewardDefinition { resources?: Record<string, number>; techniqueIds?: string[]; cultivationProgress?: number; breakthroughPreparation?: number; resourceNodeResourceId?: string; resourceNodeCapacity?: number; }
export interface OpportunityStageDefinition extends ContentDefinitionBase { difficulty: number; progressRequired: number; danger: number; }
export interface OpportunityTypeDefinition extends ContentDefinitionBase { locationTypeIds: string[]; stageIds: string[]; discoveryDifficulty: number; capacity: number; recruitmentMonths: number; durationMonths: number; spawnWeight: number; minimumLevel: number; requirements?: OpportunityRequirementDefinition; rewards: OpportunityRewardDefinition; worldImportanceRank?: number; }
export interface EnvironmentalEventDefinition extends ContentDefinitionBase { category: 'disaster' | 'anomaly'; regionWide: boolean; durationMonths: number; spawnWeight: number; minimumSensitivity: number; monthlyAuraDelta: number; monthlyDangerDelta: number; monthlyProsperityDelta: number; monthlyPopulationRate: number; permanentNodeCapacityDelta: number; createResourceId?: string; worldImportanceThreshold: number; }
export interface RuleTemplateDefinition extends ContentDefinitionBase { priority: number; scope: RuleScopeKind; trigger: RuleTriggerSpec; conditions: RuleCondition[]; effects: RuleEffect[]; cooldownMonths: number; maxFiringsPerPeriod: number; }

export type CharacterWeightCategory = 'realm' | 'race' | 'gender' | 'spirit-root' | 'constitution' | 'personality' | 'goal' | 'decision-profile';
export type SocialDynamicsField = 'overallDanger' | 'socialDarwinismProbability' | 'profitLethalIntentProbability' | 'conflictFrequency' | 'cooperationRate' | 'orderStrength' | 'wealthInequality' | 'resourceCompetition' | 'populationMobility';
export interface WorldTagGroupDefinition extends ContentDefinitionBase { selection: 'single' | 'multiple'; defaultTagId?: string; }
export interface WorldTagWeightEffect { category: CharacterWeightCategory; contentId: string; multiplier: number; }
export interface WorldTagSocialEffect { field: SocialDynamicsField; multiplier?: number; delta?: number; }
export interface WorldTagDefinition extends ContentDefinitionBase { groupId: string; weightEffects: WorldTagWeightEffect[]; socialEffects: WorldTagSocialEffect[]; }

export interface LocationTypeDefinition extends ContentDefinitionBase {
  category: 'settlement' | 'faction' | 'commerce' | 'resource' | 'exploration';
  baseDanger: number;
  defaultVisibility?: 'public' | 'hidden';
  discoveryDifficulty?: number;
  travelRiskModifier?: number;
  controlWeight?: number;
  productionModifier?: number;
  prosperityCoefficient?: number;
  dangerCoefficient?: number;
}

export interface ConfigExtensionDefinition extends ContentDefinitionBase {
  version: string;
  requiredByDefault?: boolean;
  schema?: {
    properties: Record<string, { type: 'string' | 'number' | 'boolean' | 'object' | 'array'; required?: boolean; minimum?: number; maximum?: number }>;
    allowUnknown?: boolean;
  };
}

export interface DataPackContent {
  realms?: RealmDefinition[];
  resources?: ResourceDefinition[];
  factionTypes?: FactionTypeDefinition[];
  locationTypes?: LocationTypeDefinition[];
  terrainTypes?: TerrainDefinition[];
  populationTypes?: PopulationTypeDefinition[];
  cultivatorTraits?: CultivatorTraitDefinition[];
  cultivationAssets?: CultivationAssetDefinition[];
  genders?: GenderDefinition[];
  goals?: GoalDefinition[];
  decisionProfiles?: DecisionProfileDefinition[];
  planTemplates?: PlanTemplateDefinition[];
  opportunityStages?: OpportunityStageDefinition[];
  opportunityTypes?: OpportunityTypeDefinition[];
  environmentalEvents?: EnvironmentalEventDefinition[];
  ruleTemplates?: RuleTemplateDefinition[];
  worldTagGroups?: WorldTagGroupDefinition[];
  worldTags?: WorldTagDefinition[];
  configExtensions?: ConfigExtensionDefinition[];
}

export interface DataPack {
  manifest: DataPackManifest;
  content: DataPackContent;
}

export type RegisteredDefinition<T extends ContentDefinitionBase> = Omit<T, 'id'> & {
  id: ContentId;
  sourcePackId: ContentId;
};

export type RegisteredRealm = RegisteredDefinition<RealmDefinition>;
export type RegisteredResource = RegisteredDefinition<ResourceDefinition>;
export type RegisteredFactionType = RegisteredDefinition<FactionTypeDefinition>;
export type RegisteredLocationType = RegisteredDefinition<LocationTypeDefinition>;
export type RegisteredTerrain = RegisteredDefinition<TerrainDefinition>;
export type RegisteredPopulationType = RegisteredDefinition<PopulationTypeDefinition>;
export type RegisteredCultivatorTrait = RegisteredDefinition<CultivatorTraitDefinition>;
export type RegisteredCultivationAsset = RegisteredDefinition<CultivationAssetDefinition>;
export type RegisteredGender = RegisteredDefinition<GenderDefinition>;
export type RegisteredGoal = RegisteredDefinition<GoalDefinition>;
export type RegisteredDecisionProfile = RegisteredDefinition<DecisionProfileDefinition>;
export type RegisteredPlanTemplate = RegisteredDefinition<PlanTemplateDefinition>;
export type RegisteredOpportunityStage = RegisteredDefinition<OpportunityStageDefinition>;
export type RegisteredOpportunityType = RegisteredDefinition<OpportunityTypeDefinition>;
export type RegisteredEnvironmentalEvent = RegisteredDefinition<EnvironmentalEventDefinition>;
export type RegisteredRuleTemplate = RegisteredDefinition<RuleTemplateDefinition>;
export type RegisteredWorldTagGroup = RegisteredDefinition<WorldTagGroupDefinition>;
export type RegisteredWorldTag = RegisteredDefinition<WorldTagDefinition>;
export type RegisteredConfigExtension = RegisteredDefinition<ConfigExtensionDefinition>;

export interface RegisteredPack {
  id: ContentId;
  name: string;
  version: string;
  loadOrder: number;
  description: string;
  hash: string;
  dependencies: Array<{ id: ContentId; version: string }>;
  counts: {
    realms: number;
    resources: number;
    factionTypes: number;
    locationTypes: number;
    terrainTypes: number;
    populationTypes: number;
    cultivatorTraits: number;
    cultivationAssets: number;
    genders: number;
    goals: number;
    decisionProfiles: number;
    planTemplates: number;
    opportunityStages: number; opportunityTypes: number; environmentalEvents: number; ruleTemplates: number;
    worldTagGroups: number; worldTags: number;
    configExtensions: number;
  };
}

export interface ContentCatalogSnapshot {
  hash: string;
  packs: readonly RegisteredPack[];
  realms: readonly RegisteredRealm[];
  resources: readonly RegisteredResource[];
  factionTypes: readonly RegisteredFactionType[];
  locationTypes: readonly RegisteredLocationType[];
  terrainTypes: readonly RegisteredTerrain[];
  populationTypes: readonly RegisteredPopulationType[];
  cultivatorTraits: readonly RegisteredCultivatorTrait[];
  cultivationAssets: readonly RegisteredCultivationAsset[];
  genders: readonly RegisteredGender[];
  goals: readonly RegisteredGoal[];
  decisionProfiles: readonly RegisteredDecisionProfile[];
  planTemplates: readonly RegisteredPlanTemplate[];
  opportunityStages: readonly RegisteredOpportunityStage[];
  opportunityTypes: readonly RegisteredOpportunityType[];
  environmentalEvents: readonly RegisteredEnvironmentalEvent[];
  ruleTemplates: readonly RegisteredRuleTemplate[];
  worldTagGroups: readonly RegisteredWorldTagGroup[];
  worldTags: readonly RegisteredWorldTag[];
  configExtensions: readonly RegisteredConfigExtension[];
}

export interface CatalogIssue {
  severity: 'error' | 'warning';
  code: string;
  path: string;
  message: string;
}

export interface CatalogValidationReport {
  valid: boolean;
  issues: CatalogIssue[];
  errors: CatalogIssue[];
  warnings: CatalogIssue[];
}
import type { RuleCondition, RuleEffect, RuleScopeKind, RuleTriggerSpec } from '../config/types';
