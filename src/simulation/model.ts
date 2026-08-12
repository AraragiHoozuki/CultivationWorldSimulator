import type { ResolvedWorldConfig, RuleCondition, RuleEffect, RuleScopeKind, RuleTriggerSpec, WorldConfigSource } from '../config/types';
import type { ContentCatalogSnapshot, DataPack } from '../content/types';

export type SimulationSpeed = 0 | 1 | 4 | 12 | 60;
export type FactionPolicy = 'cultivation' | 'commerce' | 'expansion' | 'stability';
export type CultivatorGoal = 'advance' | 'wealth' | 'safety' | 'influence';
export type UtilityDimension = 'survival' | 'cultivation' | 'safety' | 'wealth' | 'status' | 'relationship' | 'goal';
export type CultivatorAction =
  | 'cultivate'
  | 'breakthrough'
  | 'trade'
  | 'travel'
  | 'recover'
  | 'explore'
  | 'join-faction'
  | 'leave-faction'
  | 'learn-technique'
  | 'transmit-technique'
  | 'family';

export interface ActionScoreBreakdown {
  action: string;
  commandKind: string;
  dimensions: Record<UtilityDimension, number>;
  risk: number; timeCost: number; resourceCost: number; switchCost: number; relationshipCost: number;
  total: number; accepted: boolean; reason: string; vetoReasons: string[];
}

export interface DecisionBreakdown { decidedAtMonth: number; winner?: string; winnerReason: string; candidates: ActionScoreBreakdown[]; }
export type CommandSource = 'cultivator' | 'faction' | 'system' | 'rule' | 'player' | 'creator';
export type FactImportance = 1 | 2 | 3;
export type FactCategory = 'ordinary' | 'important' | 'system';
export type FactScope = 'personal' | 'faction' | 'region' | 'world';
export type FactKind =
  | 'world'
  | 'cultivation'
  | 'breakthrough'
  | 'death'
  | 'trade'
  | 'travel'
  | 'recruitment'
  | 'faction'
  | 'expansion'
  | 'combat'
  | 'succession'
  | 'resource'
  | 'diagnostic'
  | 'intervention'
  | 'birth'
  | 'marriage'
  | 'awakening'
  | 'technique'
  | 'inheritance'
  | 'discipleship'
  | 'family'
  | 'relationship'
  | 'debt' | 'opportunity' | 'exploration' | 'provocation' | 'reputation' | 'disaster' | 'anomaly';

export interface WorldDate {
  year: number;
  month: number;
}

export type ResourceStock = Record<string, number>;

export interface ResourceFlow {
  resources: ResourceStock;
  aura: number;
}

export interface ContinentState {
  id: string;
  name: string;
  domainType: string;
  areaUnits: number;
  regionIds: number[];
}

export type LocationVisibility = 'public' | 'hidden';

export interface ResourceNodeState {
  id: string;
  resourceId: string;
  reserve: number;
  capacity: number;
  regenerationRate: number;
  extractionRate: number;
}

export interface LocationState {
  id: string;
  sourceObjectId?: string;
  typeId: string;
  category: 'settlement' | 'faction' | 'commerce' | 'resource' | 'exploration';
  continentId: string;
  regionId: number;
  x: number;
  y: number;
  level: number;
  name: string;
  ownerFactionId?: string;
  visibility: LocationVisibility;
  danger: number;
  prosperity: number;
  auraModifier: number;
  population: number;
  inventory: ResourceStock;
  marketActivity: number;
  resourceNodes: ResourceNodeState[];
  discoveryDifficulty: number;
  rewardBudget: number;
  exhaustedUntilMonth?: number;
  lastProduction: ResourceStock;
  lastConsumption: ResourceStock;
  lastNet: ResourceStock;
}

export type CultivatorPosition =
  | { kind: 'location'; locationId: string }
  | { kind: 'journey'; journeyId: string };

export interface JourneyState {
  id: string;
  cultivatorId: number;
  originLocationId: string;
  destinationLocationId: string;
  regionPath: number[];
  totalMonths: number;
  remainingMonths: number;
  pathDanger: number;
  riskModifier: number;
  startedAt: WorldDate;
  lastIncident?: string;
}

export interface LocationKnowledgeState {
  locationId: string;
  cultivatorIds: number[];
  factionIds: string[];
  discoveredAt: WorldDate;
}

export type OpportunityStatus = 'hidden' | 'discovered' | 'recruiting' | 'active' | 'contested' | 'distributing' | 'resolved' | 'expired';
export interface OpportunityStageState { stageId: string; progressRequired: number; progress: number; completed: boolean; }
export interface OpportunityState { id: string; typeId: string; locationId: string; regionId: number; status: OpportunityStatus; createdAt: WorldDate; expiresAt: WorldDate; discoveryDifficulty: number; requirements: { minimumRealmRank: number; traitIds: string[]; resources: ResourceStock; minimumTeamSize: number }; stages: OpportunityStageState[]; currentStage: number; progress: number; capacity: number; rewardPool: { resources: ResourceStock; techniqueIds: string[]; cultivationProgress: number; breakthroughPreparation: number; resourceNodeResourceId?: string; resourceNodeCapacity: number }; participantIds: number[]; teamIds: string[]; contestedBy: string[]; exhaustedUntilMonth?: number; }
export interface OpportunityKnowledgeState { opportunityId: string; cultivatorIds: number[]; teamIds: string[]; factionIds: string[]; discoveredAt: WorldDate; }
export interface ExpeditionContributionState { cultivatorId: number; accepted: boolean; exploration: number; combat: number; resources: ResourceStock; }
export interface ExpeditionTeamState { id: string; opportunityId: string; leaderId: number; assemblyLocationId: string; members: ExpeditionContributionState[]; distribution: 'contribution'; createdAt: WorldDate; expiresAt: WorldDate; status: 'forming' | 'assembling' | 'active' | 'completed' | 'disbanded'; }
export type CombatPosture = 'avoid' | 'restrained' | 'contest' | 'lethal';
export interface CombatSideState { id: 'a' | 'b'; participantIds: number[]; intent: CombatPosture; morale: number; retreatRequested: boolean; }
export interface CombatEncounterState { id: string; locationId: string; regionId: number; cause: string; opportunityId?: string; sides: [CombatSideState, CombatSideState]; round: number; startedAt: WorldDate; resolvedAt?: WorldDate; status: 'active' | 'resolved'; winnerSideId?: 'a' | 'b'; pursuitCount: number; lastSummary: string; }
export interface EnvironmentalEventState { id: string; typeId: string; category: 'disaster' | 'anomaly'; regionId: number; locationId?: string; intensity: number; startedAt: WorldDate; remainingMonths: number; status: 'active' | 'resolved'; permanentApplied: boolean; }
export interface ReputationKnowledgeState { subjectId: number; cultivatorIds: number[]; factionIds: string[]; knownRenown: number; knownInfamy: number; updatedAt: WorldDate; }

export interface RegionState {
  id: number;
  sourceObjectId?: string;
  name: string;
  terrainId: string;
  terrain: string;
  x: number;
  y: number;
  polygon: readonly (readonly [number, number])[];
  adjacentRegionIds: number[];
  movementCost: number;
  spiritVeinCount: number;
  spiritVeinLevel: number;
  ecologyRichness: number;
  disasterSensitivity: number;
  aura: number;
  auraReserve: number;
  auraCapacity: number;
  danger: number;
  prosperity: number;
  population: number;
  continentId: string;
  controllingFactionId?: string;
  resourceReserves: ResourceStock;
  quarterlyYield: number;
  marketActivity: number;
  resources: ResourceStock;
  lastProduction: ResourceFlow;
  lastConsumption: ResourceFlow;
  lastNet: ResourceFlow;
}

export interface FactionState {
  id: string;
  sourceObjectId?: string;
  name: string;
  typeId: string;
  governance: 'hierarchy' | 'family' | 'council' | 'independent';
  level: number;
  policy: FactionPolicy;
  inventory: ResourceStock;
  headquartersLocationId?: string;
  influence: number;
  members: number;
  leaderId?: number;
  deficitMonths: number;
  lastIncome: number;
  lastExpense: number;
  lastAction: string;
}

export interface TechniqueKnowledgeState {
  techniqueId: string;
  mastery: number;
  sourceMemberId?: string;
  acquiredAt: WorldDate;
  inherited: boolean;
}

export interface TechniqueStudyState {
  techniqueId: string;
  monthsCompleted: number;
}

export interface BreakthroughBreakdown {
  preparation: number;
  aptitudeTraits: number;
  technique: number;
  environment: number;
  resources: number;
  conditionSupport: number;
  difficulty: number;
  randomShift: number;
  score: number;
  outcome: 'great-success' | 'success' | 'failure' | 'backlash';
}

export interface FamilyState {
  id: string;
  name: string;
  surname: string;
  headMemberId: string;
  homeLocationId: string;
  memberIds: string[];
  prestige: number;
  peakPrestige: number;
  foundedAt: WorldDate;
  parentFamilyId?: string;
}

export interface FamilyMemberState {
  id: string;
  familyId: string;
  name: string;
  genderId: string;
  raceId: string;
  spiritRootId: string;
  constitutionIds: string[];
  potentialAptitude: number;
  birthDate: WorldDate;
  deathDate?: WorldDate;
  locationId: string;
  parentIds: string[];
  cultivatorId?: number;
  inheritedAssets?: ResourceStock;
  familyLoyalty?: number;
}

export interface ItemHoldingState {
  itemId: string;
  quantity: number;
  acquiredAt: WorldDate;
  sourceInterventionId?: string;
}

export interface ShortTermGoalState {
  goalId: string;
  targetId?: number | string;
  targetKind?: 'cultivator' | 'faction' | 'location' | 'opportunity';
  issuedAt: WorldDate;
  expiresAt: WorldDate;
  previousGoalId: string;
  status: 'active' | 'completed' | 'expired' | 'cancelled';
}

export interface WorldPrivateAssetState {
  id: string;
  category: 'technique' | 'item';
  name: string;
  description?: string;
  cultivationMultiplier: number;
  breakthroughMultiplier: number;
  auraEfficiency: number;
  compatibleSpiritRootIds: string[];
  minimumRealmRank: number;
  inheritable: boolean;
  createdByInterventionId: string;
  createdAt: WorldDate;
}

export interface PartnershipState {
  id: string;
  leftMemberId: string;
  rightMemberId: string;
  formedAt: WorldDate;
  endedAt?: WorldDate;
}

export interface PregnancyState {
  id: string;
  gestatingMemberId: string;
  otherParentMemberId: string;
  familyId: string;
  locationId: string;
  remainingMonths: number;
  conceivedAt: WorldDate;
}

export interface CultivatorState {
  id: number;
  sourceObjectId?: string;
  name: string;
  raceId: string;
  spiritRootId: string;
  constitutionIds: string[];
  personalityTagId: string;
  genderId: string;
  familyMemberId: string;
  techniques: TechniqueKnowledgeState[];
  mainTechniqueId: string;
  techniqueStudy?: TechniqueStudyState;
  lastTechniqueSwitchMonth?: number;
  legacyDiscipleMemberId?: string;
  spellId: string;
  items: ItemHoldingState[];
  equippedItemId?: string;
  realm: number;
  progress: number;
  breakthroughPreparation: number;
  aptitude: number;
  ageMonths: number;
  lifespanMonths: number;
  baseLifespanMonths: number;
  position: CultivatorPosition;
  faction: string;
  alive: boolean;
  focus: boolean;
  health: number;
  injury: number;
  assets: ResourceStock;
  influence: number;
  goal: CultivatorGoal;
  goalId: string;
  decisionProfileId: string;
  activePlannerUntilMonth: number;
  currentPlanId?: string;
  shortTermGoal?: ShortTermGoalState;
  lastDecisionBreakdown?: DecisionBreakdown;
  currentAction: CultivatorAction;
  actionMonths: number;
  actionReason: string;
  experiences: WorldFact[];
  lastBreakthrough?: BreakthroughBreakdown;
  renown: number; infamy: number; combatPolicy: { posture: CombatPosture; retreatHealthThreshold: number }; currentCombatId?: string; currentExpeditionTeamId?: string;
}

export type InterventionTargetKind = 'cultivator' | 'family' | 'faction' | 'region' | 'location' | 'opportunity' | 'rule' | 'asset';
export interface InterventionTargetRef { kind: InterventionTargetKind; id: number | string; name?: string; }
export interface InterventionOperationResult { operationId: string; commandKind: string; accepted: boolean; reason: string; commandId?: string; factIds: number[]; }
export interface InterventionRecord {
  id: string;
  issuedAt: WorldDate;
  category: string;
  note: string;
  status: 'completed' | 'partially-rejected' | 'rejected';
  targetRefs: InterventionTargetRef[];
  operationResults: InterventionOperationResult[];
  commandIds: string[];
  factIds: number[];
  createdPrivateAssetIds: string[];
}

export type RelationKind = 'master' | 'disciple' | 'peer' | 'ally' | 'enemy' | 'faction' | 'partner' | 'parent' | 'child';

export interface WorldRelation {
  id: string;
  leftId?: number; rightId?: number;
  leftToRight?: number; rightToLeft?: number;
  labels?: RelationKind[];
  /** Legacy projection retained for existing relationship views. */
  kind?: RelationKind; fromId?: number | string; toId?: number | string; strength?: number;
  createdAt: WorldDate;
  lastChangedAt?: WorldDate;
  lastReason?: string;
  positiveInteractionCount?: number;
}

export type PlanStatus = 'active' | 'paused' | 'completed' | 'failed' | 'cancelled';
export interface CultivatorPlanStepState { id: string; action: string; command?: CommandDraft; prerequisite: string; completion: string; alternativeAction?: string; retries: number; lastFailure?: string; }
export interface CultivatorPlanState { id: string; actorId: number; templateId: string; status: PlanStatus; createdAt: WorldDate; expiresAt: WorldDate; currentStepIndex: number; steps: CultivatorPlanStepState[]; statusReason: string; }
export interface CourtshipState { id: string; leftId: number; rightId: number; startedAt: WorldDate; positiveInteractionCount: number; lastInteractionAt: WorldDate; status: 'active' | 'rejected' | 'completed' | 'cancelled'; }
export interface BetrothalState { id: string; leftId: number; rightId: number; leftFamilyId: string; rightFamilyId: string; arrangerFamilyIds: string[]; leftHeadApproved: boolean; rightHeadApproved: boolean; leftAccepted: boolean; rightAccepted: boolean; forced: boolean; meetingLocationId: string; expiresAt: WorldDate; status: 'pending' | 'approved' | 'completed' | 'rejected' | 'cancelled'; authority: number; resistance: number; }
export interface DebtState { id: string; creditorId: number; debtorId: number; resourceId: string; principal: number; balance: number; issuedAt: WorldDate; dueAt: WorldDate; status: 'active' | 'overdue' | 'forgiven' | 'paid' | 'uncollectible'; }

export interface NumericChange {
  field: string;
  before: number;
  after: number;
  delta: number;
}

export interface WorldFact {
  id: number;
  year: number;
  month: number;
  kind: FactKind;
  category: FactCategory;
  importance: FactImportance;
  title: string;
  detail: string;
  actorId?: number | string;
  targetId?: number | string;
  participantIds: Array<number | string>;
  factionIds: string[];
  familyIds: string[];
  regionId?: number;
  locationId?: string;
  journeyId?: string;
  opportunityId?: string; combatId?: string; expeditionTeamId?: string; environmentEventId?: string;
  sourceCommandId: string;
  ruleId?: string;
  ruleExecutionId?: string;
  ruleChainDepth?: number;
  ruleEffectIndex?: number;
  interventionId?: string;
  interventionOperationId?: string;
  interventionReason?: string;
  reason: string;
  changes: NumericChange[];
  chronicle: { scope: FactScope; titleKey: string; descriptionKey: string; data: Record<string, string | number> };
}

export interface RuleSummary {
  id: string;
  name: string;
  scope: string;
  trigger: string;
  enabled: boolean;
  hitCount: number;
  lastDiagnostic?: string;
}

export interface RuleDefinition {
  id: string; name: string; description?: string; enabled: boolean; priority: number;
  scope: RuleScopeKind; trigger: RuleTriggerSpec; conditions: RuleCondition[]; effects: RuleEffect[];
  cooldownMonths: number; maxFiringsPerPeriod: number; builtin?: string;
}
export interface RuleRuntimeState { definition: RuleDefinition; hitCount: number; lastHitAt?: WorldDate; lastDiagnostic?: string; periodMonth: number; periodHits: number; }
export interface RuleConditionResult { label: string; passed: boolean; actual?: string | number; }
export interface RuleEffectResult { commandKind: string; accepted: boolean; reason: string; }
export interface RuleHitLog { id: number; executionId: string; ruleId: string; triggeredAt: WorldDate; trigger: string; scopeKind: RuleScopeKind; scopeId?: number | string; conditionResults: RuleConditionResult[]; effectResults: RuleEffectResult[]; }
export interface RuleConflict { severity: 'error' | 'warning'; code: string; ruleIds: string[]; message: string; }
export interface WorldRulesState { rules: RuleRuntimeState[]; hitLogs: RuleHitLog[]; nextExecutionId: number; totalHits: number; effectsThisMonth: number; effectBudgetMonth: number; }

export interface SettlementState {
  lastEconomyMonth: number;
  lastFactionMonth: number;
  lastCultivatorMonth: number;
  unarchivedOrdinaryFacts: number;
  archivedFactCounts: Partial<Record<FactKind, number>>;
}

export interface PopulationCompositionEntry {
  contentId: string;
  count: number;
}

export interface PopulationCompositionState {
  races: PopulationCompositionEntry[];
  occupations: PopulationCompositionEntry[];
  socialClasses: PopulationCompositionEntry[];
}

export interface WorldStatisticsSample {
  year: number;
  month: number;
  elapsedMonths: number;
  realmCounts: Record<string, number>;
  metrics: {
    mortalPopulation: number;
    livingCultivators: number;
    averageAura: number;
    averageDanger: number;
    averageProsperity: number;
    circulatingCurrency: number;
    factionCurrency: number;
    activeFactions: number;
    activeCombats: number;
    activeOpportunities: number;
  };
}

export interface WorldState {
  config: ResolvedWorldConfig;
  content: ContentCatalogSnapshot;
  contentSnapshotHash: string;
  year: number;
  month: number;
  elapsedMonths: number;
  mortalPopulation: number;
  populationComposition: PopulationCompositionState;
  continents: ContinentState[];
  regions: RegionState[];
  locations: LocationState[];
  journeys: JourneyState[];
  locationKnowledge: LocationKnowledgeState[];
  factions: FactionState[];
  cultivators: CultivatorState[];
  families: FamilyState[];
  familyMembers: FamilyMemberState[];
  partnerships: PartnershipState[];
  pregnancies: PregnancyState[];
  relations: WorldRelation[];
  plans: CultivatorPlanState[];
  courtships: CourtshipState[];
  betrothals: BetrothalState[];
  debts: DebtState[];
  opportunities: OpportunityState[]; opportunityKnowledge: OpportunityKnowledgeState[]; expeditionTeams: ExpeditionTeamState[]; combats: CombatEncounterState[]; environmentalEvents: EnvironmentalEventState[]; reputationKnowledge: ReputationKnowledgeState[];
  statisticsHistory: WorldStatisticsSample[];
  facts: WorldFact[];
  rules: RuleSummary[];
  worldRules: WorldRulesState;
  interventions: InterventionRecord[];
  privateAssets: WorldPrivateAssetState[];
  calculationLock: boolean;
  pendingCommands: WorldCommand[];
  nextCultivatorId: number;
  nextCommandId: number;
  nextFactId: number;
  nextJourneyId: number;
  nextFamilyId: number;
  nextFamilyMemberId: number;
  nextPartnershipId: number;
  nextPregnancyId: number;
  nextPlanId: number; nextCourtshipId: number; nextBetrothalId: number; nextDebtId: number; nextOpportunityId: number; nextExpeditionTeamId: number; nextCombatId: number; nextEnvironmentalEventId: number; nextInterventionId: number; nextPrivateAssetId: number; nextLocationId: number;
  settlement: SettlementState;
}

export interface CommandBase {
  id: string;
  kind: string;
  issuedAt: WorldDate;
  source: CommandSource;
  actorId?: number | string;
  targetId?: number | string;
  regionId?: number;
  locationId?: string;
  journeyId?: string;
  reason?: string;
  decisionBreakdown?: DecisionBreakdown;
  trackingPlanId?: string;
  trackingPlanAction?: string;
  ruleId?: string;
  ruleExecutionId?: string;
  ruleChainDepth?: number;
  ruleEffectIndex?: number;
  interventionId?: string;
  interventionOperationId?: string;
  interventionReason?: string;
}

export interface CultivateCommand extends CommandBase { kind: 'cultivate'; actorId: number; resourceInvestment?: number; }
export interface BreakthroughCommand extends CommandBase { kind: 'breakthrough'; actorId: number; resourceInvestment?: number; }
export interface TravelCommand extends CommandBase { kind: 'travel'; actorId: number; destinationLocationId: string; }
export interface AdvanceJourneyCommand extends CommandBase { kind: 'advance-journey'; source: 'system'; actorId: number; journeyId: string; }
export interface SearchLocationCommand extends CommandBase { kind: 'search-location'; actorId: number; }
export interface TradeCommand extends CommandBase { kind: 'trade'; actorId: number; resourceId: string; amount: number; }
export interface RecoverCommand extends CommandBase { kind: 'recover'; actorId: number; }
export interface JoinFactionCommand extends CommandBase { kind: 'join-faction'; actorId: number; factionId: string; }
export interface LeaveFactionCommand extends CommandBase { kind: 'leave-faction'; actorId: number; factionId: string; }
export interface FactionRecruitCommand extends CommandBase { kind: 'faction-recruit'; actorId: string; targetId: number; }
export interface FactionOperateCommand extends CommandBase { kind: 'faction-operate'; actorId: string; policy: FactionPolicy; regionId?: number; }
export interface FactionExpandCommand extends CommandBase { kind: 'faction-expand'; actorId: string; regionId: number; }
export interface CombatCommand extends CommandBase { kind: 'combat'; actorId: number; targetId: number; participantIds?: number[]; cause?: string; intent?: CombatPosture; opportunityId?: string; }
export interface SuccessionCommand extends CommandBase { kind: 'succession'; actorId: string; targetId: number; formerLeaderId?: number; }
export interface ExploreCommand extends CommandBase { kind: 'explore'; actorId: number; }
export interface SearchOpportunityCommand extends CommandBase { kind: 'search-opportunity'; actorId: number; }
export interface CreateExpeditionTeamCommand extends CommandBase { kind: 'create-expedition-team'; actorId: number; opportunityId: string; }
export interface InviteExpeditionMemberCommand extends CommandBase { kind: 'invite-expedition-member'; actorId: number; targetId: number; expeditionTeamId: string; }
export interface LeaveExpeditionTeamCommand extends CommandBase { kind: 'leave-expedition-team'; actorId: number; expeditionTeamId: string; }
export interface EnterOpportunityCommand extends CommandBase { kind: 'enter-opportunity'; actorId: number; opportunityId: string; expeditionTeamId?: string; }
export interface AdvanceOpportunityCommand extends CommandBase { kind: 'advance-opportunity'; source: 'system'; opportunityId: string; }
export interface ContestOpportunityCommand extends CommandBase { kind: 'contest-opportunity'; actorId: number; targetId: number; opportunityId: string; }
export interface ResolveOpportunityRewardsCommand extends CommandBase { kind: 'resolve-opportunity-rewards'; source: 'system' | 'rule'; opportunityId: string; }
export interface ProvokeCommand extends CommandBase { kind: 'provoke'; actorId: number; targetId: number; }
export interface JoinCombatCommand extends CommandBase { kind: 'join-combat'; actorId: number; combatId: string; sideId: 'a' | 'b'; }
export interface SetCombatIntentCommand extends CommandBase { kind: 'set-combat-intent'; actorId: number; combatId: string; intent: CombatPosture; }
export interface AdvanceCombatCommand extends CommandBase { kind: 'advance-combat'; source: 'system'; combatId: string; }
export interface WithdrawCombatCommand extends CommandBase { kind: 'withdraw-combat'; actorId: number; combatId: string; }
export interface ResolveCombatCommand extends CommandBase { kind: 'resolve-combat'; source: 'system' | 'rule'; combatId: string; winnerSideId?: 'a' | 'b'; }
export interface SetCombatPolicyCommand extends CommandBase { kind: 'set-combat-policy'; source: 'player' | 'cultivator'; actorId: number; posture: CombatPosture; retreatHealthThreshold: number; }
export interface SpawnOpportunityCommand extends CommandBase { kind: 'spawn-opportunity'; source: 'system' | 'rule' | 'creator'; typeId: string; locationId: string; hidden?: boolean; }
export interface SpawnEnvironmentalEventCommand extends CommandBase { kind: 'spawn-environmental-event'; source: 'system' | 'rule' | 'creator'; typeId: string; regionId: number; locationId?: string; intensity?: number; }
export interface AdvanceEnvironmentalEventCommand extends CommandBase { kind: 'advance-environmental-event'; source: 'system'; environmentEventId: string; }
export interface FactionClaimLocationCommand extends CommandBase { kind: 'faction-claim-location'; actorId: string; locationId: string; }
export interface AdvanceTimeCommand extends CommandBase { kind: 'advance-time'; source: 'system'; }
export interface PruneHistoryCommand extends CommandBase { kind: 'prune-history'; source: 'system'; }
export interface RecordStatisticsCommand extends CommandBase { kind: 'record-statistics'; source: 'system'; }
export interface LocationEconomyCommand extends CommandBase { kind: 'location-economy'; source: 'system'; locationId: string; }
export interface RegionAggregateCommand extends CommandBase { kind: 'region-aggregate'; source: 'system'; regionId: number; }
export interface PopulationCycleCommand extends CommandBase { kind: 'population-cycle'; source: 'system'; }
export interface LifecycleCommand extends CommandBase { kind: 'lifecycle'; source: 'system'; actorId: number; }
export interface ToggleFocusCommand extends CommandBase { kind: 'toggle-focus'; source: 'player'; actorId: number; }
export interface LearnTechniqueCommand extends CommandBase { kind: 'learn-technique'; actorId: number; techniqueId: string; }
export interface SwitchTechniqueCommand extends CommandBase { kind: 'switch-technique'; actorId: number; techniqueId: string; }
export interface AcceptDiscipleCommand extends CommandBase { kind: 'accept-disciple'; actorId: number; targetId: number; }
export interface TransmitTechniqueCommand extends CommandBase { kind: 'transmit-technique'; actorId: number; targetId: number; techniqueId: string; }
export interface DesignateLegacyDiscipleCommand extends CommandBase { kind: 'designate-legacy-disciple'; actorId: number; targetId: number; }
export interface FormPartnershipCommand extends CommandBase { kind: 'form-partnership'; actorId: number; targetId: number; betrothalId?: string; }
export interface SetCultivatorGoalCommand extends CommandBase { kind: 'set-cultivator-goal'; source: 'player'; actorId: number; goalId: string; }
export interface CancelPlanCommand extends CommandBase { kind: 'cancel-plan'; source: 'player' | 'cultivator' | 'rule'; actorId: number; planId: string; }
export interface ReplanCommand extends CommandBase { kind: 'replan'; source: 'player' | 'cultivator' | 'rule'; actorId: number; }
export interface BefriendCommand extends CommandBase { kind: 'befriend'; actorId: number; targetId: number; }
export interface ProposeAllianceCommand extends CommandBase { kind: 'propose-alliance'; actorId: number; targetId: number; }
export interface EndAllianceCommand extends CommandBase { kind: 'end-alliance'; actorId: number; targetId: number; }
export interface DeclareEnemyCommand extends CommandBase { kind: 'declare-enemy'; actorId: number; targetId: number; }
export interface BeginCourtshipCommand extends CommandBase { kind: 'begin-courtship'; actorId: number; targetId: number; }
export interface ProposePartnershipCommand extends CommandBase { kind: 'propose-partnership'; actorId: number; targetId: number; }
export interface ArrangePartnershipCommand extends CommandBase { kind: 'arrange-partnership'; actorId: number; targetId: number; otherId: number; }
export interface ApproveBetrothalCommand extends CommandBase { kind: 'approve-betrothal'; actorId: number; betrothalId: string; }
export interface LeaveFamilyCommand extends CommandBase { kind: 'leave-family'; actorId: number; }
export interface FoundFamilyCommand extends CommandBase { kind: 'found-family'; actorId: number; name?: string; }
export interface RequestLoanCommand extends CommandBase { kind: 'request-loan'; actorId: number; targetId: number; resourceId: string; amount: number; }
export interface RepayDebtCommand extends CommandBase { kind: 'repay-debt'; actorId: number; debtId: string; amount: number; }
export interface ForgiveDebtCommand extends CommandBase { kind: 'forgive-debt'; actorId: number; debtId: string; }
export interface AdjustRelationshipCommand extends CommandBase { kind: 'adjust-relationship'; source: 'system' | 'rule'; actorId: number; targetId: number; actorDelta: number; targetDelta: number; positiveInteraction?: boolean; relationshipReason: string; }
export interface DebtCycleCommand extends CommandBase { kind: 'debt-cycle'; source: 'system'; }
export interface AdvancePlanCommand extends CommandBase { kind: 'advance-plan'; source: 'system' | 'rule'; actorId: number; planId: string; succeeded: boolean; failureReason?: string; }
export interface CreatePlanCommand extends CommandBase { kind: 'create-plan'; source: 'system' | 'rule' | 'cultivator'; actorId: number; templateId: string; }
export interface ConceiveCommand extends CommandBase { kind: 'conceive'; source: 'system' | 'rule'; actorId: number; targetId: number; familyId: string; }
export interface AdvancePregnancyCommand extends CommandBase { kind: 'advance-pregnancy'; source: 'system'; pregnancyId: string; }
export interface BirthCommand extends CommandBase { kind: 'birth'; source: 'system'; pregnancyId: string; }
export interface AwakenCultivatorCommand extends CommandBase { kind: 'awaken-cultivator'; source: 'system' | 'rule'; familyMemberId: string; }
export interface DeathCommand extends CommandBase { kind: 'death'; actorId: number; cause: string; combatId?: string; }
export interface SettleEstateCommand extends CommandBase { kind: 'settle-estate'; source: 'system' | 'rule'; actorId: number; }
export interface FamilyCycleCommand extends CommandBase { kind: 'family-cycle'; source: 'system'; }
export type RuleTriggerEvent =
  | { kind: 'time'; phase: 'month-start' | 'month-end' | 'year-start' }
  | { kind: 'status'; phase: 'month-end' | 'year-end' }
  | { kind: 'fact'; factIds: number[] };
export interface CreateRuleCommand extends CommandBase { kind: 'create-rule'; source: 'player' | 'creator'; definition: RuleDefinition; }
export interface UpdateRuleCommand extends CommandBase { kind: 'update-rule'; source: 'player'; definition: RuleDefinition; }
export interface DeleteRuleCommand extends CommandBase { kind: 'delete-rule'; source: 'player'; ruleTargetId: string; }
export interface ToggleRuleCommand extends CommandBase { kind: 'toggle-rule'; source: 'player' | 'rule'; ruleTargetId: string; enabled: boolean; }
export interface EvaluateRulesCommand extends CommandBase { kind: 'evaluate-rules'; source: 'system'; triggerEvent: RuleTriggerEvent; chainDepth?: number; }
export interface RuleAdjustMetricCommand extends CommandBase { kind: 'rule-adjust-metric'; source: 'rule'; scopeKind: RuleScopeKind; scopeId?: number | string; field: string; delta: number; minimum?: number; maximum?: number; }
export interface RuleTransferResourceCommand extends CommandBase { kind: 'rule-transfer-resource'; source: 'rule'; scopeKind: RuleScopeKind; scopeId?: number | string; resourceId: string; amount: number; direction: 'to-scope' | 'from-scope'; }
export interface RecordRuleEffectResultCommand extends CommandBase { kind: 'record-rule-effect-result'; source: 'system'; ruleExecutionId: string; ruleEffectIndex: number; effectCommandKind: string; accepted: boolean; effectReason: string; }
export interface RecordBuiltinRuleHitCommand extends CommandBase { kind: 'record-builtin-rule-hit'; source: 'system'; ruleTargetId: string; diagnostic?: string; }

export type CreatorCultivatorMetric = 'health' | 'injury' | 'progress' | 'breakthroughPreparation' | 'ageMonths' | 'baseLifespanMonths' | 'realm' | 'aptitude' | 'renown' | 'infamy' | 'influence';
export type CreatorCultivatorContentField = 'raceId' | 'spiritRootId' | 'personalityTagId' | 'genderId' | 'goalId' | 'decisionProfileId';
export type CreatorLocationMetric = 'population' | 'danger' | 'prosperity' | 'auraModifier' | 'marketActivity';
export type CreatorFactionMetric = 'influence' | 'policy';
export type CreatorRegionMetric = 'aura' | 'danger' | 'prosperity' | 'ecologyRichness';
export interface CreatorAdjustCultivatorCommand extends CommandBase { kind: 'creator-adjust-cultivator'; source: 'creator'; actorId: number; field: CreatorCultivatorMetric | CreatorCultivatorContentField; value: number | string; }
export interface CreatorAdjustLocationCommand extends CommandBase { kind: 'creator-adjust-location'; source: 'creator'; locationId: string; field: CreatorLocationMetric; value: number; }
export interface CreatorAdjustFactionCommand extends CommandBase { kind: 'creator-adjust-faction'; source: 'creator'; actorId: string; field: CreatorFactionMetric; value: number | FactionPolicy; }
export interface CreatorAdjustRegionCommand extends CommandBase { kind: 'creator-adjust-region'; source: 'creator'; regionId: number; field: CreatorRegionMetric; value: number; }
export interface CreatorGrantResourceCommand extends CommandBase { kind: 'creator-grant-resource'; source: 'creator'; targetKind: 'cultivator' | 'location' | 'faction'; targetId: number | string; resourceId: string; amount: number; }
export interface CreatorGrantItemCommand extends CommandBase { kind: 'creator-grant-item'; source: 'creator'; actorId: number; itemId: string; quantity: number; equip?: boolean; }
export interface CreatorCreatePrivateAssetCommand extends CommandBase { kind: 'creator-create-private-asset'; source: 'creator'; asset: Omit<WorldPrivateAssetState, 'id' | 'createdByInterventionId' | 'createdAt'>; }
export interface CreatorGrantPrivateAssetCommand extends CommandBase { kind: 'creator-grant-private-asset'; source: 'creator'; actorId: number; privateAssetId: string; quantity?: number; equip?: boolean; }
export interface CreatorModifyConstitutionsCommand extends CommandBase { kind: 'creator-modify-constitutions'; source: 'creator'; actorId: number; constitutionIds: string[]; }
export interface CreatorAdjustRelationshipCommand extends CommandBase { kind: 'creator-adjust-relationship'; source: 'creator'; actorId: number; targetId: number; actorValue: number; targetValue: number; relationshipReason: string; }
export interface CreatorRelocateCultivatorCommand extends CommandBase { kind: 'creator-relocate-cultivator'; source: 'creator'; actorId: number; destinationLocationId: string; }
export interface CreatorAssignShortTermGoalCommand extends CommandBase { kind: 'creator-assign-short-term-goal'; source: 'creator'; actorId: number; goalId: string; durationMonths: number; targetKind?: ShortTermGoalState['targetKind']; goalTargetId?: number | string; }
export type CreatorChoiceKind = 'befriend' | 'alliance' | 'enemy' | 'courtship' | 'loan' | 'expedition-invite' | 'betrothal-approval' | 'combat-intent' | 'combat-withdraw';
export interface CreatorResolveChoiceCommand extends CommandBase { kind: 'creator-resolve-choice'; source: 'creator'; actorId: number; targetId?: number; choiceKind: CreatorChoiceKind; choiceId?: string; accepted: boolean; resourceId?: string; amount?: number; intent?: CombatPosture; }
export interface CreatorCreateLocationCommand extends CommandBase { kind: 'creator-create-location'; source: 'creator'; regionId: number; typeId: string; name: string; level: number; x?: number; y?: number; visibility?: LocationVisibility; danger?: number; rewardBudget?: number; }

type CreatorOperation<T extends CommandBase> = Omit<T, 'id' | 'issuedAt' | 'source' | 'interventionId' | 'interventionOperationId' | 'interventionReason'>;
export type CreatorOperationDraft =
  | CreatorOperation<CreatorAdjustCultivatorCommand>
  | CreatorOperation<CreatorAdjustLocationCommand>
  | CreatorOperation<CreatorAdjustFactionCommand>
  | CreatorOperation<CreatorAdjustRegionCommand>
  | CreatorOperation<CreatorGrantResourceCommand>
  | CreatorOperation<CreatorGrantItemCommand>
  | CreatorOperation<CreatorCreatePrivateAssetCommand>
  | CreatorOperation<CreatorGrantPrivateAssetCommand>
  | CreatorOperation<CreatorModifyConstitutionsCommand>
  | CreatorOperation<CreatorAdjustRelationshipCommand>
  | CreatorOperation<CreatorRelocateCultivatorCommand>
  | CreatorOperation<CreatorAssignShortTermGoalCommand>
  | CreatorOperation<CreatorResolveChoiceCommand>
  | CreatorOperation<CreatorCreateLocationCommand>
  | CreatorOperation<SpawnOpportunityCommand>
  | CreatorOperation<SpawnEnvironmentalEventCommand>
  | CreatorOperation<CreateRuleCommand>;
export interface CreatorInterventionCommand extends CommandBase { kind: 'creator-intervention'; source: 'creator'; category: string; note: string; operations: CreatorOperationDraft[]; targetRefs: InterventionTargetRef[]; }

export type WorldCommand =
  | CultivateCommand
  | BreakthroughCommand
  | TravelCommand
  | AdvanceJourneyCommand
  | SearchLocationCommand
  | TradeCommand
  | RecoverCommand
  | JoinFactionCommand
  | LeaveFactionCommand
  | FactionRecruitCommand
  | FactionOperateCommand
  | FactionExpandCommand
  | CombatCommand
  | SuccessionCommand
  | ExploreCommand
  | SearchOpportunityCommand | CreateExpeditionTeamCommand | InviteExpeditionMemberCommand | LeaveExpeditionTeamCommand | EnterOpportunityCommand | AdvanceOpportunityCommand | ContestOpportunityCommand | ResolveOpportunityRewardsCommand
  | ProvokeCommand | JoinCombatCommand | SetCombatIntentCommand | AdvanceCombatCommand | WithdrawCombatCommand | ResolveCombatCommand | SetCombatPolicyCommand | SpawnOpportunityCommand | SpawnEnvironmentalEventCommand | AdvanceEnvironmentalEventCommand
  | FactionClaimLocationCommand
  | AdvanceTimeCommand
  | PruneHistoryCommand
  | RecordStatisticsCommand
  | LocationEconomyCommand
  | RegionAggregateCommand
  | PopulationCycleCommand
  | LifecycleCommand
  | ToggleFocusCommand
  | LearnTechniqueCommand
  | SwitchTechniqueCommand
  | AcceptDiscipleCommand
  | TransmitTechniqueCommand
  | DesignateLegacyDiscipleCommand
  | FormPartnershipCommand
  | ConceiveCommand
  | AdvancePregnancyCommand
  | BirthCommand
  | AwakenCultivatorCommand
  | DeathCommand
  | SettleEstateCommand
  | FamilyCycleCommand | SetCultivatorGoalCommand | CancelPlanCommand | ReplanCommand | BefriendCommand
  | ProposeAllianceCommand | EndAllianceCommand | DeclareEnemyCommand | BeginCourtshipCommand
  | ProposePartnershipCommand | ArrangePartnershipCommand | ApproveBetrothalCommand
  | LeaveFamilyCommand | FoundFamilyCommand | RequestLoanCommand | RepayDebtCommand
  | ForgiveDebtCommand | AdjustRelationshipCommand | DebtCycleCommand | AdvancePlanCommand | CreatePlanCommand
  | CreateRuleCommand | UpdateRuleCommand | DeleteRuleCommand | ToggleRuleCommand | EvaluateRulesCommand | RuleAdjustMetricCommand | RuleTransferResourceCommand | RecordRuleEffectResultCommand | RecordBuiltinRuleHitCommand
  | CreatorAdjustCultivatorCommand | CreatorAdjustLocationCommand | CreatorAdjustFactionCommand | CreatorAdjustRegionCommand
  | CreatorGrantResourceCommand | CreatorGrantItemCommand | CreatorCreatePrivateAssetCommand | CreatorGrantPrivateAssetCommand
  | CreatorModifyConstitutionsCommand | CreatorAdjustRelationshipCommand | CreatorRelocateCultivatorCommand
  | CreatorAssignShortTermGoalCommand | CreatorResolveChoiceCommand | CreatorCreateLocationCommand | CreatorInterventionCommand;

export type CommandDraft = WorldCommand extends infer Command
  ? Command extends WorldCommand ? Omit<Command, 'id' | 'issuedAt'> : never
  : never;

export interface CommandValidationIssue {
  code: string;
  message: string;
  field?: string;
}

export interface CommandValidationResult {
  valid: boolean;
  issues: CommandValidationIssue[];
}

export type StateChange =
  | { entity: 'world'; patch: Partial<Pick<WorldState, 'year' | 'month' | 'elapsedMonths' | 'mortalPopulation' | 'populationComposition' | 'nextCultivatorId' | 'nextCommandId' | 'nextJourneyId' | 'nextFamilyId' | 'nextFamilyMemberId' | 'nextPartnershipId' | 'nextPregnancyId' | 'nextPlanId' | 'nextCourtshipId' | 'nextBetrothalId' | 'nextDebtId' | 'nextOpportunityId' | 'nextExpeditionTeamId' | 'nextCombatId' | 'nextEnvironmentalEventId' | 'nextInterventionId' | 'nextPrivateAssetId' | 'nextLocationId' | 'calculationLock'>> }
  | { entity: 'settlement'; patch: Partial<SettlementState> }
  | { entity: 'region'; id: number; patch: Partial<RegionState> }
  | { entity: 'location'; id: string; patch: Partial<LocationState> }
  | { entity: 'faction'; id: string; patch: Partial<FactionState> }
  | { entity: 'cultivator'; id: number; patch: Partial<CultivatorState> }
  | { entity: 'rule'; id: string; patch: Partial<RuleSummary> }
  | { entity: 'world-rules'; patch: Partial<Omit<WorldRulesState, 'rules' | 'hitLogs'>> }
  | { entity: 'world-rule'; action: 'add' | 'remove' | 'replace'; id?: string; value?: RuleRuntimeState }
  | { entity: 'rule-hit-log'; action: 'add' | 'replace'; value: RuleHitLog }
  | { entity: 'rule-hit-log-result'; executionId: string; effectIndex: number; value: RuleEffectResult }
  | { entity: 'facts'; action: 'remove'; ids: number[] }
  | { entity: 'statistics'; action: 'record'; value: WorldStatisticsSample }
  | { entity: 'cultivators'; action: 'add'; value: CultivatorState }
  | { entity: 'relations'; action: 'add' | 'remove'; value: WorldRelation }
  | { entity: 'journeys'; action: 'add' | 'remove'; value: JourneyState }
  | { entity: 'knowledge'; action: 'upsert'; value: LocationKnowledgeState }
  | { entity: 'families'; action: 'add' | 'remove'; value: FamilyState }
  | { entity: 'family'; id: string; patch: Partial<FamilyState> }
  | { entity: 'family-members'; action: 'add'; value: FamilyMemberState }
  | { entity: 'family-member'; id: string; patch: Partial<FamilyMemberState> }
  | { entity: 'partnerships'; action: 'add' | 'remove'; value: PartnershipState }
  | { entity: 'partnership'; id: string; patch: Partial<PartnershipState> }
  | { entity: 'pregnancies'; action: 'add' | 'remove'; value: PregnancyState }
  | { entity: 'pregnancy'; id: string; patch: Partial<PregnancyState> }
  | { entity: 'relation'; action: 'upsert'; value: WorldRelation }
  | { entity: 'plans'; action: 'add' | 'remove'; value: CultivatorPlanState }
  | { entity: 'plan'; id: string; patch: Partial<CultivatorPlanState> }
  | { entity: 'courtships'; action: 'add' | 'remove'; value: CourtshipState }
  | { entity: 'courtship'; id: string; patch: Partial<CourtshipState> }
  | { entity: 'betrothals'; action: 'add' | 'remove'; value: BetrothalState }
  | { entity: 'betrothal'; id: string; patch: Partial<BetrothalState> }
  | { entity: 'debts'; action: 'add' | 'remove'; value: DebtState }
  | { entity: 'debt'; id: string; patch: Partial<DebtState> }
  | { entity: 'opportunities'; action: 'add'; value: OpportunityState }
  | { entity: 'opportunity'; id: string; patch: Partial<OpportunityState> }
  | { entity: 'opportunity-knowledge'; action: 'upsert'; value: OpportunityKnowledgeState }
  | { entity: 'expedition-teams'; action: 'add' | 'remove'; value: ExpeditionTeamState }
  | { entity: 'expedition-team'; id: string; patch: Partial<ExpeditionTeamState> }
  | { entity: 'combats'; action: 'add' | 'remove'; value: CombatEncounterState }
  | { entity: 'combat'; id: string; patch: Partial<CombatEncounterState> }
  | { entity: 'environmental-events'; action: 'add'; value: EnvironmentalEventState }
  | { entity: 'environmental-event'; id: string; patch: Partial<EnvironmentalEventState> }
  | { entity: 'reputation-knowledge'; action: 'upsert'; value: ReputationKnowledgeState }
  | { entity: 'locations'; action: 'add'; value: LocationState }
  | { entity: 'private-assets'; action: 'add'; value: WorldPrivateAssetState }
  | { entity: 'interventions'; action: 'add'; value: InterventionRecord };

export interface FactDraft {
  kind: FactKind;
  category: FactCategory;
  importance: FactImportance;
  title: string;
  detail: string;
  actorId?: number | string;
  targetId?: number | string;
  participantIds?: Array<number | string>;
  factionIds?: string[];
  familyIds?: string[];
  regionId?: number;
  locationId?: string;
  journeyId?: string;
  opportunityId?: string; combatId?: string; expeditionTeamId?: string; environmentEventId?: string;
  reason: string;
  changes?: NumericChange[];
  chronicle?: Partial<WorldFact['chronicle']>;
}

export interface CommandResolution {
  command: WorldCommand;
  accepted: boolean;
  reason: string;
  validation: CommandValidationResult;
  changes: StateChange[];
  facts: FactDraft[];
  followUps?: CommandDraft[];
}

export interface WorldSummary {
  worldName: string;
  configId: string;
  configHash: string;
  seed: number;
  primaryCurrencyId: string;
  year: number;
  month: number;
  elapsedMonths: number;
  mortalPopulation: number;
  livingCultivators: number;
  focusedCultivators: number;
  spiritualStones: number;
  averageAura: number;
  activeFactions: number;
  totalFactionTreasury: number;
  quarterlyTrade: number;
  realmNames: string[];
  realmCounts: number[];
  minimumRecognizedFamilyMembers: number;
  familyAbsorptionStrengthGap: number;
}

export interface CultivatorSummary {
  id: number;
  name: string;
  realm: string;
  realmIndex: number;
  progress: number;
  breakthroughPreparation: number;
  aptitude: number;
  age: number;
  lifespan: number;
  regionId: number;
  regionName: string;
  faction: string;
  alive: boolean;
  focus: boolean;
  health: number;
  injury: number;
  influence: number;
  position: CultivatorPosition;
  locationId?: string;
  locationName: string;
  journey?: JourneyState;
  assets: ResourceStock;
  goal: CultivatorGoal;
  goalId: string;
  decisionProfileId: string;
  currentPlanId?: string;
  shortTermGoal?: ShortTermGoalState;
  lastDecisionBreakdown?: DecisionBreakdown;
  familyLoyalty: number;
  currentAction: CultivatorAction;
  actionReason: string;
  experiences: WorldFact[];
  genderId: string;
  raceId: string;
  personalityTagId: string;
  familyMemberId: string;
  familyId?: string;
  familyName?: string;
  spiritRootId: string;
  constitutionIds: string[];
  spellId: string;
  items: ItemHoldingState[];
  equippedItemId?: string;
  baseLifespan: number;
  techniques: TechniqueKnowledgeState[];
  mainTechniqueId: string;
  techniqueStudy?: TechniqueStudyState;
  legacyDiscipleMemberId?: string;
  activePlannerUntilMonth: number;
  actionMonths: number;
  lastBreakthrough?: BreakthroughBreakdown;
  renown: number;
  infamy: number;
  combatPolicy: { posture: CombatPosture; retreatHealthThreshold: number };
  currentCombatId?: string;
  currentExpeditionTeamId?: string;
}

export interface CommandDiagnostic {
  commandId: string;
  kind: WorldCommand['kind'];
  accepted: boolean;
  reason: string;
  issues: CommandValidationIssue[];
  ruleId?: string;
  ruleExecutionId?: string;
  interventionId?: string;
  interventionOperationId?: string;
  interventionReason?: string;
}

export interface WorldSnapshot {
  summary: WorldSummary;
  content: ContentCatalogSnapshot;
  regions: RegionState[];
  continents: ContinentState[];
  locations: LocationState[];
  journeys: JourneyState[];
  locationKnowledge: LocationKnowledgeState[];
  factions: FactionState[];
  cultivators: CultivatorSummary[];
  families: FamilyState[];
  familyMembers: FamilyMemberState[];
  partnerships: PartnershipState[];
  pregnancies: PregnancyState[];
  relations: WorldRelation[];
  plans: CultivatorPlanState[];
  courtships: CourtshipState[];
  betrothals: BetrothalState[];
  debts: DebtState[];
  opportunities: OpportunityState[]; opportunityKnowledge: OpportunityKnowledgeState[]; expeditionTeams: ExpeditionTeamState[]; combats: CombatEncounterState[]; environmentalEvents: EnvironmentalEventState[]; reputationKnowledge: ReputationKnowledgeState[];
  interventions: InterventionRecord[];
  privateAssets: WorldPrivateAssetState[];
  calculationLock: boolean;
  statisticsHistory: WorldStatisticsSample[];
  recentFacts: WorldFact[];
  chronicleFacts: WorldFact[];
  locationFacts: WorldFact[];
  factionFacts: WorldFact[];
  familyFacts: WorldFact[];
  rules: RuleSummary[];
  ruleDefinitions: RuleRuntimeState[];
  ruleHitLogs: RuleHitLog[];
  ruleConflicts: RuleConflict[];
  ruleExecutionOrder: string[];
  diagnostics: CommandDiagnostic[];
  running: boolean;
  speed: SimulationSpeed;
}

export interface SerializedWorld {
  schemaVersion: 13;
  randomAlgorithm: 'xorshift32-v1';
  randomStreams: Record<string, { state: number; draws: number }>;
  configSource: WorldConfigSource;
  contentPackSnapshot: { hash: string; packs: Array<{ id: string; version: string; hash: string }> };
  state: WorldState;
}

export type ImportableWorld = SerializedWorld;

export interface CalculationProgress {
  totalMonths: number;
  completedMonths: number;
  percent: number;
  module: string;
  year: number;
  month: number;
}

export type WorkerRequest =
  | { type: 'initialize'; config?: WorldConfigSource; contentPacks?: DataPack[] }
  | { type: 'create-world'; config: WorldConfigSource }
  | { type: 'set-speed'; speed: SimulationSpeed }
  | { type: 'step' }
  | { type: 'advance-months'; months: 1 | 12 | 120 | 1200 }
  | { type: 'toggle-focus'; cultivatorId: number }
  | { type: 'submit-command'; command: CommandDraft }
  | { type: 'request-export'; requestId: string }
  | { type: 'update-content-pack'; requestId: string; pack: DataPack }
  | { type: 'remove-content-pack'; requestId: string; packId: string }
  | { type: 'import-world'; world: ImportableWorld };

export type WorkerResponse =
  | { type: 'snapshot'; snapshot: WorldSnapshot }
  | { type: 'export-result'; requestId: string; world: SerializedWorld }
  | { type: 'content-pack-result'; requestId: string; error?: string }
  | { type: 'calculation-state'; calculating: boolean; months?: number; progress?: CalculationProgress }
  | { type: 'error'; message: string };
