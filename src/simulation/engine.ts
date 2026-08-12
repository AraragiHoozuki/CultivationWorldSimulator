import { buildContentCatalog, ContentCatalog, dataPacksFromSnapshot } from '../content/catalog';
import { CORE_CONTENT_CATALOG } from '../content/corePack';
import type { DataPack } from '../content/types';
import { freezeResolvedWorldConfig, resolvedWorldConfigHash, resolveWorldConfig } from '../config/resolver';
import type { WorldConfigSource } from '../config/types';
import { applyResolution, resolveCommand } from './commands';
import type {
  CommandDiagnostic,
  CommandDraft,
  CommandResolution,
  CreatorInterventionCommand,
  CultivatorState,
  FactionState,
  ImportableWorld,
  SerializedWorld,
  WorldCommand,
  WorldSnapshot,
  WorldState,
} from './model';
import { RandomStreams } from './random';
import { createWorldState, ROGUE_FACTION } from './worldFactory';
import { chooseCultivatorDecision } from './decision';
import { detectRuleConflicts } from './rules';

const MONTHS_PER_YEAR = 12;
export type CalculationModule = '推进时间与天道规则' | '环境、旅程与妊娠' | '地点经济与区域聚合' | '势力经营' | '生命周期' | '角色计划与决策' | '债务与关系冲突' | '机缘与战斗' | '月末规则与继承' | '年度家族与人口' | '统计与历史清理';

export class WorldEngine {
  private state: WorldState;
  private streams: RandomStreams;
  private configSource: WorldConfigSource;
  private contentCatalog: ContentCatalog;
  private diagnostics: CommandDiagnostic[] = [];

  constructor(config: WorldConfigSource = {}, serialized?: ImportableWorld, contentCatalog: ContentCatalog = CORE_CONTENT_CATALOG) {
    if (serialized) {
      if (serialized.schemaVersion !== 13) throw new Error('该存档版本暂不受支持，旧版数据已丢弃。');
      if (serialized.randomAlgorithm !== 'xorshift32-v1') throw new Error('该存档随机算法暂不受支持。');
      if (serialized.contentPackSnapshot.hash !== serialized.state.content.hash) throw new Error('存档内容包快照哈希不一致。');
      if (serialized.state.config.schemaVersion !== 7) throw new Error('该存档配置版本暂不受支持，旧版数据已丢弃。');
      if (serialized.state.config.configHash !== resolvedWorldConfigHash(serialized.state.config)) throw new Error('存档解析配置哈希不一致。');
      this.state = structuredClone(serialized.state);
      this.state.config = freezeResolvedWorldConfig(this.state.config);
      this.streams = new RandomStreams(this.state.config.randomness.masterSeed, serialized.randomStreams);
      this.configSource = structuredClone(serialized.configSource);
      this.contentCatalog = contentCatalog;
      return;
    }
    this.configSource = structuredClone(config);
    this.contentCatalog = contentCatalog;
    const finalConfig = resolveWorldConfig(config, contentCatalog);
    this.streams = new RandomStreams(finalConfig.randomness.masterSeed, Object.fromEntries(
      finalConfig.randomness.streams.flatMap((stream) => stream.seed === undefined ? [] : [[stream.id, { state: stream.seed, draws: 0 }]]),
    ));
    this.state = createWorldState(finalConfig, this.streams, contentCatalog);
  }

  advanceMonths(months: number, onProgress?: (completedMonths: number, module: CalculationModule, year: number, month: number) => void): void {
    const count = Math.max(0, Math.floor(months));
    this.state.calculationLock = true;
    try {
      for (let index = 0; index < count; index += 1) this.advanceOneMonth((module) => onProgress?.(index, module, this.state.year, this.state.month));
    onProgress?.(count, '统计与历史清理', this.state.year, this.state.month);
    } finally {
      this.state.calculationLock = false;
    }
  }

  submitCommand(draft: CommandDraft): CommandResolution {
    if (draft.kind === 'creator-intervention') return this.submitIntervention(draft as Omit<CreatorInterventionCommand, 'id' | 'issuedAt'>);
    const command = {
      ...draft,
      id: 'cmd-' + this.state.nextCommandId.toString().padStart(10, '0'),
      issuedAt: { year: this.state.year, month: this.state.month },
    } as WorldCommand;
    const resolution = resolveCommand(command, { state: this.state, streams: this.streams });
    this.diagnostics.push({ commandId: command.id, kind: command.kind, accepted: resolution.accepted, reason: resolution.reason, issues: resolution.validation.issues, ruleId: command.ruleId, ruleExecutionId: command.ruleExecutionId, interventionId: command.interventionId, interventionOperationId: command.interventionOperationId, interventionReason: command.interventionReason });
    this.diagnostics = this.diagnostics.slice(-60);
    if (!resolution.accepted) {
      if (command.ruleExecutionId && command.ruleEffectIndex !== undefined && command.kind !== 'record-rule-effect-result') this.submitCommand({ kind: 'record-rule-effect-result', source: 'system', ruleExecutionId: command.ruleExecutionId, ruleEffectIndex: command.ruleEffectIndex, effectCommandKind: command.kind, accepted: false, effectReason: resolution.reason });
      return resolution;
    }
    resolution.changes.unshift({ entity: 'world', patch: { nextCommandId: this.state.nextCommandId + 1 } });
    const facts = applyResolution(resolution, this.state);
    for (const followUp of resolution.followUps ?? []) this.state.pendingCommands.push({ ...followUp, id: '', issuedAt: { year: this.state.year, month: this.state.month } } as WorldCommand);
    if (command.kind === 'breakthrough' && this.ruleEnabled('core:breakthrough')) this.state.pendingCommands.push({ kind: 'record-builtin-rule-hit', source: 'system', ruleTargetId: 'core:breakthrough', diagnostic: '完成一次合法突破结算', id: '', issuedAt: { year: this.state.year, month: this.state.month } } as WorldCommand);
    if (command.source !== 'system' && this.ruleEnabled('core:command-validation')) this.state.pendingCommands.push({ kind: 'record-builtin-rule-hit', source: 'system', ruleTargetId: 'core:command-validation', diagnostic: `接受命令 ${command.kind}`, id: '', issuedAt: { year: this.state.year, month: this.state.month } } as WorldCommand);
    if (command.ruleExecutionId && command.ruleEffectIndex !== undefined && command.kind !== 'record-rule-effect-result') this.state.pendingCommands.push({ kind: 'record-rule-effect-result', source: 'system', ruleExecutionId: command.ruleExecutionId, ruleEffectIndex: command.ruleEffectIndex, effectCommandKind: command.kind, accepted: true, effectReason: resolution.reason, id: '', issuedAt: { year: this.state.year, month: this.state.month } } as WorldCommand);
    if (facts.length && command.kind !== 'evaluate-rules') this.state.pendingCommands.push({ kind: 'evaluate-rules', source: 'system', triggerEvent: { kind: 'fact', factIds: facts.map((item) => item.id) }, chainDepth: (command.ruleChainDepth ?? 0) + 1, id: '', issuedAt: { year: this.state.year, month: this.state.month } } as WorldCommand);
    while (this.state.pendingCommands.length) { const { id: _id, issuedAt: _issuedAt, ...next } = this.state.pendingCommands.shift()!; this.submitCommand(next as CommandDraft); }
    return resolution;
  }

  submitIntervention(draft: Omit<CreatorInterventionCommand, 'id' | 'issuedAt'>): CommandResolution {
    const command = { ...draft, id: `intervention-request-${this.state.nextInterventionId}`, issuedAt: { year: this.state.year, month: this.state.month } } as CreatorInterventionCommand;
    if (this.state.calculationLock) return { command, accepted: false, reason: '世界正在推演，创世者干预仅能在暂停时提交。', validation: { valid: false, issues: [{ code: 'creator.world_busy', message: '世界正在推演，创世者干预仅能在暂停时提交。' }] }, changes: [], facts: [] };
    if (!draft.note.trim() || draft.operations.length === 0) return { command, accepted: false, reason: '干预原因和至少一个操作为必填项。', validation: { valid: false, issues: [{ code: 'creator.empty_intervention', message: '干预原因和至少一个操作为必填项。' }] }, changes: [], facts: [] };
    const before = this.exportWorld();
    const trial = new WorldEngine({}, before, new ContentCatalog(this.contentCatalog.snapshot()));
    const interventionId = `intervention-${this.state.nextInterventionId}`;
    const results = [] as import('./model').InterventionOperationResult[];
    const commandIds: string[] = []; const createdPrivateAssetIds: string[] = [];
    for (let index = 0; index < draft.operations.length; index += 1) {
      const operation = structuredClone(draft.operations[index]!) as typeof draft.operations[number];
      if (operation.kind === 'creator-grant-private-asset' && operation.privateAssetId.startsWith('$created:')) {
        const createdIndex = Number(operation.privateAssetId.slice('$created:'.length));
        operation.privateAssetId = createdPrivateAssetIds[createdIndex] ?? operation.privateAssetId;
      }
      const operationId = `${interventionId}:op-${index + 1}`;
      const result = trial.submitCommand({ ...operation, source: 'creator', interventionId, interventionOperationId: operationId, interventionReason: draft.note } as CommandDraft);
      const operationWorld = result.accepted ? trial.exportWorld() : undefined;
      const factIdsForOperation = operationWorld?.state.facts.filter((fact) => fact.interventionOperationId === operationId).map((fact) => fact.id) ?? [];
      results.push({ operationId, commandKind: operation.kind, accepted: result.accepted, reason: result.reason, commandId: result.accepted ? result.command.id : undefined, factIds: factIdsForOperation });
      if (!result.accepted) return { command, accepted: false, reason: `第 ${index + 1} 项干预无效：${result.reason}`, validation: result.validation, changes: [], facts: [] };
      commandIds.push(result.command.id);
      if (operation.kind === 'creator-create-private-asset') createdPrivateAssetIds.push(`private:${before.state.nextPrivateAssetId + createdPrivateAssetIds.length}`);
    }
    const trialWorld = trial.exportWorld();
    const factIds = trialWorld.state.facts.filter((fact) => fact.interventionId === interventionId).map((fact) => fact.id);
    for (const sourceCommandId of trialWorld.state.facts.filter((fact) => fact.interventionId === interventionId).map((fact) => fact.sourceCommandId)) if (!commandIds.includes(sourceCommandId)) commandIds.push(sourceCommandId);
    trialWorld.state.interventions.push({ id: interventionId, issuedAt: command.issuedAt, category: draft.category, note: draft.note.trim(), status: 'completed', targetRefs: structuredClone(draft.targetRefs), operationResults: results, commandIds, factIds, createdPrivateAssetIds });
    trialWorld.state.nextInterventionId += 1;
    this.state = structuredClone(trialWorld.state);
    this.state.config = freezeResolvedWorldConfig(this.state.config);
    this.streams = new RandomStreams(this.state.config.randomness.masterSeed, trialWorld.randomStreams);
    this.diagnostics.push({ commandId: command.id, kind: command.kind, accepted: true, reason: `完成 ${draft.operations.length} 项原子干预`, issues: [], interventionId, interventionReason: draft.note });
    return { command, accepted: true, reason: `完成 ${draft.operations.length} 项原子干预`, validation: { valid: true, issues: [] }, changes: [], facts: [] };
  }

  resolve(command:
    | { type: 'cultivator-action'; cultivatorId: number; action: 'cultivate' | 'trade' | 'travel' | 'recover'; destinationLocationId?: string }
    | { type: 'toggle-focus'; cultivatorId: number }
  ): CommandResolution {
    if (command.type === 'toggle-focus') return this.toggleFocus(command.cultivatorId);
    const actor = this.state.cultivators.find((item) => item.id === command.cultivatorId);
    const actorPosition = actor?.position;
    const currentLocation = actorPosition?.kind === 'location' ? this.state.locations.find((item) => item.id === actorPosition.locationId) : undefined;
    if (command.action === 'travel') {
      return this.submitCommand({ kind: 'travel', source: 'player', actorId: command.cultivatorId, destinationLocationId: command.destinationLocationId ?? currentLocation?.id ?? '', reason: '玩家发起旅行' });
    }
    if (command.action === 'trade') {
      return this.submitCommand({ kind: 'trade', source: 'player', actorId: command.cultivatorId, locationId: currentLocation?.id, resourceId: this.state.content.resources.find((item) => item.category === 'herb')?.id ?? this.state.config.worldContent.primaryCurrencyId, amount: 1, reason: '玩家发起交易' });
    }
    return this.submitCommand({ kind: command.action, source: 'player', actorId: command.cultivatorId, locationId: currentLocation?.id, reason: '玩家发起行动' });
  }

  toggleFocus(cultivatorId: number): CommandResolution {
    return this.submitCommand({ kind: 'toggle-focus', source: 'player', actorId: cultivatorId, reason: '玩家修改重点观察标记' });
  }

  snapshot(running = false, speed: WorldSnapshot['speed'] = 0): WorldSnapshot {
    const living = this.state.cultivators.filter((item) => item.alive);
    const realms = this.state.content.realms;
    const regionById = new Map(this.state.regions.map((item) => [item.id, item]));
    const realmCounts = realms.map((_, realm) => living.filter((item) => item.realm === realm).length);
    const averageAura = this.state.regions.reduce((sum, item) => sum + item.aura, 0) / Math.max(1, this.state.regions.length);
    const controlledFactionIds = new Set(this.state.regions.map((item) => item.controllingFactionId));
    const currency = this.state.config.worldContent.primaryCurrencyId;
    return {
      summary: {
        worldName: this.state.config.metadata.name, configId: this.state.config.metadata.id, configHash: this.state.config.configHash,
        seed: this.state.config.randomness.masterSeed, primaryCurrencyId: currency, year: this.state.year, month: this.state.month, elapsedMonths: this.state.elapsedMonths,
        mortalPopulation: this.state.mortalPopulation, livingCultivators: living.length, focusedCultivators: living.filter((item) => item.focus).length,
        spiritualStones: this.state.locations.reduce((sum, item) => sum + (item.inventory[currency] ?? 0), 0), averageAura: Math.round(averageAura * 10) / 10,
        activeFactions: this.state.factions.filter((item) => item.members > 0 || controlledFactionIds.has(item.id)).length,
        totalFactionTreasury: this.state.factions.reduce((sum, item) => sum + (item.inventory[currency] ?? 0), 0),
        quarterlyTrade: this.state.regions.reduce((sum, item) => sum + Math.round(item.quarterlyYield * item.marketActivity / 100), 0),
        realmNames: realms.map((item) => item.name), realmCounts, minimumRecognizedFamilyMembers: this.state.config.cultivators.minimumRecognizedFamilyMembers, familyAbsorptionStrengthGap: this.state.config.cultivators.familyAbsorptionStrengthGap,
      },
      content: this.contentCatalog.snapshot(), continents: structuredClone(this.state.continents), regions: structuredClone(this.state.regions), locations: structuredClone(this.state.locations), journeys: structuredClone(this.state.journeys), locationKnowledge: structuredClone(this.state.locationKnowledge), factions: structuredClone(this.state.factions),
      cultivators: this.state.cultivators.map((item) => {
        const position = item.position;
        const trip = position.kind === 'journey' ? this.state.journeys.find((candidate) => candidate.id === position.journeyId) : undefined;
        const place = position.kind === 'location' ? this.state.locations.find((candidate) => candidate.id === position.locationId) : this.state.locations.find((candidate) => candidate.id === trip?.destinationLocationId);
        const member = this.state.familyMembers.find((candidate) => candidate.id === item.familyMemberId); const family = this.state.families.find((candidate) => candidate.id === member?.familyId); const recognizedFamily = family && family.memberIds.filter((id) => !this.state.familyMembers.find((candidate) => candidate.id === id)?.deathDate).length >= this.state.config.cultivators.minimumRecognizedFamilyMembers ? family : undefined;
        return ({ id: item.id, name: item.name, realm: realms[item.realm]?.name ?? realms[0]?.name ?? '未知境界', realmIndex: item.realm,
        progress: Math.min(100, Math.round(item.progress / 10)), breakthroughPreparation: item.breakthroughPreparation,
        aptitude: item.aptitude, age: Math.floor(item.ageMonths / MONTHS_PER_YEAR), lifespan: Math.floor(item.lifespanMonths / MONTHS_PER_YEAR),
        regionId: place?.regionId ?? -1, regionName: regionById.get(place?.regionId ?? -1)?.name ?? '旅途中', faction: item.faction, alive: item.alive,
        focus: item.focus, health: item.health, injury: item.injury, influence: item.influence, assets: structuredClone(item.assets), goal: item.goal, goalId: item.goalId, decisionProfileId: item.decisionProfileId, currentPlanId: item.currentPlanId, lastDecisionBreakdown: item.lastDecisionBreakdown ? structuredClone(item.lastDecisionBreakdown) : undefined, familyLoyalty: member?.familyLoyalty ?? 70,
        position: structuredClone(position), locationId: position.kind === 'location' ? position.locationId : undefined,
        locationName: position.kind === 'location' ? place?.name ?? '未知地点' : '旅途中', journey: trip ? structuredClone(trip) : undefined,
        currentAction: item.currentAction, actionMonths: item.actionMonths, actionReason: item.actionReason, experiences: structuredClone(item.experiences.slice().reverse()), genderId: item.genderId, raceId: item.raceId, personalityTagId: item.personalityTagId, familyMemberId: item.familyMemberId, familyId: recognizedFamily?.id, familyName: recognizedFamily?.name, spiritRootId: item.spiritRootId, constitutionIds: structuredClone(item.constitutionIds), spellId: item.spellId, items: structuredClone(item.items), equippedItemId: item.equippedItemId, baseLifespan: Math.floor(item.baseLifespanMonths / MONTHS_PER_YEAR), techniques: structuredClone(item.techniques), mainTechniqueId: item.mainTechniqueId, techniqueStudy: item.techniqueStudy ? structuredClone(item.techniqueStudy) : undefined, legacyDiscipleMemberId: item.legacyDiscipleMemberId, activePlannerUntilMonth: item.activePlannerUntilMonth, shortTermGoal: item.shortTermGoal ? structuredClone(item.shortTermGoal) : undefined, lastBreakthrough: item.lastBreakthrough ? structuredClone(item.lastBreakthrough) : undefined, renown: item.renown, infamy: item.infamy, combatPolicy: structuredClone(item.combatPolicy), currentCombatId: item.currentCombatId, currentExpeditionTeamId: item.currentExpeditionTeamId,
      }); }),
      families: structuredClone(this.state.families), familyMembers: structuredClone(this.state.familyMembers), partnerships: structuredClone(this.state.partnerships), pregnancies: structuredClone(this.state.pregnancies), relations: structuredClone(this.state.relations), plans: structuredClone(this.state.plans), courtships: structuredClone(this.state.courtships), betrothals: structuredClone(this.state.betrothals), debts: structuredClone(this.state.debts),
      opportunities: structuredClone(this.state.opportunities), opportunityKnowledge: structuredClone(this.state.opportunityKnowledge), expeditionTeams: structuredClone(this.state.expeditionTeams), combats: structuredClone(this.state.combats), environmentalEvents: structuredClone(this.state.environmentalEvents), reputationKnowledge: structuredClone(this.state.reputationKnowledge), interventions: structuredClone(this.state.interventions.slice().reverse()), privateAssets: structuredClone(this.state.privateAssets), calculationLock: this.state.calculationLock, statisticsHistory: structuredClone(this.state.statisticsHistory),
      recentFacts: structuredClone(this.state.facts.filter((item) => item.chronicle.scope === 'world' && item.importance >= 2).reverse()),
      chronicleFacts: structuredClone(this.state.facts.filter((item) => item.kind !== 'combat' && (item.chronicle.scope === 'world' && item.importance >= 2 || ['marriage', 'discipleship', 'exploration', 'opportunity', 'technique', 'breakthrough', 'death'].includes(item.kind))).reverse()),
      locationFacts: structuredClone(this.state.facts.filter((item) => item.locationId).slice(-500).reverse()),
      factionFacts: structuredClone(this.state.facts.filter((item) => item.factionIds.length > 0).slice(-500).reverse()),
      familyFacts: structuredClone(this.state.facts.filter((item) => item.familyIds.length > 0).slice(-500).reverse()),
      rules: structuredClone(this.state.rules), ruleDefinitions: structuredClone(this.state.worldRules.rules), ruleHitLogs: structuredClone(this.state.worldRules.hitLogs.slice().reverse()), ruleConflicts: detectRuleConflicts(this.state.worldRules.rules.map((item) => item.definition)), ruleExecutionOrder: this.state.worldRules.rules.slice().sort((a, b) => b.definition.priority - a.definition.priority || a.definition.id.localeCompare(b.definition.id)).map((item) => item.definition.id), diagnostics: structuredClone(this.diagnostics.slice().reverse()), running, speed,
    };
  }

  exportWorld(): SerializedWorld {
    return {
      schemaVersion: 13, randomAlgorithm: 'xorshift32-v1', randomStreams: this.streams.exportSnapshots(),
      configSource: structuredClone(this.configSource),
      contentPackSnapshot: { hash: this.state.content.hash, packs: this.state.content.packs.map((pack) => ({ id: pack.id, version: pack.version, hash: pack.hash })) },
      state: structuredClone(this.state),
    };
  }

  updateContentPack(editedPack: DataPack): void {
    const packs = dataPacksFromSnapshot(this.contentCatalog.snapshot());
    const index = packs.findIndex((pack) => pack.manifest.id === editedPack.manifest.id);
    const nextPacks = index < 0 ? [...packs, structuredClone(editedPack)] : packs.map((pack, packIndex) => packIndex === index ? structuredClone(editedPack) : pack);
    const nextCatalog = buildContentCatalog(nextPacks);
    this.contentCatalog = nextCatalog;
  }

  removeContentPack(packId: string): void {
    if (packId === 'core:base') throw new Error('核心数据包不能删除。');
    const packs = dataPacksFromSnapshot(this.contentCatalog.snapshot());
    if (!packs.some((pack) => pack.manifest.id === packId)) throw new Error('未找到数据包 ' + packId + '。');
    this.contentCatalog = buildContentCatalog(packs.filter((pack) => pack.manifest.id !== packId));
  }

  contentCatalogSnapshot() {
    return this.contentCatalog.snapshot();
  }

  private advanceOneMonth(onModule?: (module: CalculationModule) => void): void {
    const travellingAtStart = new Set(this.state.journeys.map((trip) => trip.cultivatorId));
    onModule?.('推进时间与天道规则');
    this.submitCommand({ kind: 'advance-time', source: 'system', reason: '月度推进' });
    this.submitCommand({ kind: 'evaluate-rules', source: 'system', triggerEvent: { kind: 'time', phase: 'month-start' }, chainDepth: 0, reason: '月初天道规则检查' });
    onModule?.('环境、旅程与妊娠');
    if (this.state.elapsedMonths % 6 === 0) { const place = this.state.locations.find((item) => this.state.content.opportunityTypes.some((type) => type.locationTypeIds.includes(item.typeId)) && !this.state.opportunities.some((opportunity) => opportunity.locationId === item.id && !['resolved', 'expired'].includes(opportunity.status))); const type = place ? this.state.content.opportunityTypes.find((item) => item.locationTypeIds.includes(place.typeId)) : undefined; if (place && type) this.submitCommand({ kind: 'spawn-opportunity', source: 'system', typeId: type.id, locationId: place.id, hidden: true, reason: '天地环境孕育新机缘' }); }
    if (this.state.elapsedMonths % 24 === 0 && !this.state.environmentalEvents.some((item) => item.status === 'active')) { const area = [...this.state.regions].sort((a, b) => b.disasterSensitivity - a.disasterSensitivity || a.id - b.id)[0]; const type = this.state.content.environmentalEvents[(this.state.elapsedMonths / 24) % Math.max(1, this.state.content.environmentalEvents.length)]; if (area && type) this.submitCommand({ kind: 'spawn-environmental-event', source: 'system', typeId: type.id, regionId: area.id, intensity: Math.max(0.5, area.disasterSensitivity), reason: '区域环境触发灾害或异变' }); }
    for (const event of [...this.state.environmentalEvents].filter((item) => item.status === 'active')) this.submitCommand({ kind: 'advance-environmental-event', source: 'system', environmentEventId: event.id, reason: '推进环境事件' });
    for (const trip of [...this.state.journeys]) this.submitCommand({ kind: 'advance-journey', source: 'system', actorId: trip.cultivatorId, journeyId: trip.id, reason: '推进月度旅程' });
    for (const pregnancy of [...this.state.pregnancies]) this.submitCommand({ kind: 'advance-pregnancy', source: 'system', pregnancyId: pregnancy.id, reason: '推进月度妊娠' });
    onModule?.('地点经济与区域聚合');
    if (this.ruleEnabled('core:regional-economy')) {
      this.submitCommand({ kind: 'record-builtin-rule-hit', source: 'system', ruleTargetId: 'core:regional-economy', diagnostic: '执行月度地点经济与区域聚合' });
      for (const item of this.state.locations) this.submitCommand({ kind: 'location-economy', source: 'system', locationId: item.id, reason: '地点月度经济结算' });
      for (const item of this.state.regions) this.submitCommand({ kind: 'region-aggregate', source: 'system', regionId: item.id, reason: '刷新区域地点聚合' });
    }
    onModule?.('势力经营');
    for (const faction of this.state.factions.filter((item) => item.governance !== 'independent')) {
      const policy = faction.deficitMonths >= 3 ? 'stability' : faction.policy;
      this.submitCommand({ kind: 'faction-operate', source: 'faction', actorId: faction.id, policy, reason: faction.deficitMonths >= 3 ? '连续赤字，转向稳定经营' : '势力月度经营' });
      this.submitFactionDecision(faction);
    }
    onModule?.('生命周期');
    const livingAtStart = this.state.cultivators.filter((item) => item.alive);
    for (const item of livingAtStart) this.submitCommand({ kind: 'lifecycle', source: 'system', actorId: item.id, reason: '月度生命周期结算' });
    onModule?.('角色计划与决策');
    for (const item of livingAtStart) {
      const current = this.state.cultivators.find((candidate) => candidate.id === item.id);
      if (current?.alive && current.position.kind === 'location' && !current.currentCombatId && !current.currentExpeditionTeamId && !travellingAtStart.has(current.id) && this.shouldDecide(current)) { const draft = this.chooseCultivatorCommand(current); const resolution = this.submitCommand(draft); if (draft.trackingPlanId) this.submitCommand({ kind: 'advance-plan', source: 'system', actorId: current.id, planId: draft.trackingPlanId, succeeded: resolution.accepted && draft.kind === draft.trackingPlanAction, failureReason: resolution.accepted && draft.kind !== draft.trackingPlanAction ? '未找到当前计划步骤的合法行动' : resolution.accepted ? undefined : resolution.reason, reason: '记录计划步骤执行结果' }); }
    }
    onModule?.('债务与关系冲突');
    this.submitCommand({ kind: 'debt-cycle', source: 'system', reason: '月度债务到期检查' });
    this.resolveOpportunityAndConflictDecisions();
    onModule?.('机缘与战斗');
    for (const opportunity of [...this.state.opportunities].filter((item) => ['active', 'contested'].includes(item.status))) this.submitCommand({ kind: 'advance-opportunity', source: 'system', opportunityId: opportunity.id, reason: '推进机缘探索' });
    for (const combat of [...this.state.combats].filter((item) => item.status === 'active')) this.submitCommand({ kind: 'advance-combat', source: 'system', combatId: combat.id, reason: '推进战斗交锋' });
    onModule?.('月末规则与继承');
    this.submitCommand({ kind: 'evaluate-rules', source: 'system', triggerEvent: { kind: 'status', phase: 'month-end' }, chainDepth: 0, reason: '月末状态规则检查' });
    this.submitCommand({ kind: 'evaluate-rules', source: 'system', triggerEvent: { kind: 'time', phase: 'month-end' }, chainDepth: 0, reason: '月末时间规则检查' });
    this.resolveSuccessions();
    onModule?.('年度家族与人口');
    if (this.state.month === 1) { this.submitCommand({ kind: 'evaluate-rules', source: 'system', triggerEvent: { kind: 'time', phase: 'year-start' }, chainDepth: 0, reason: '年初天道规则检查' }); this.formAnnualRelationshipInteractions(); this.submitCommand({ kind: 'family-cycle', source: 'system', reason: '年度家族周期' }); }
    if (this.state.month === 1 && this.ruleEnabled('core:mortal-cycle')) { this.submitCommand({ kind: 'record-builtin-rule-hit', source: 'system', ruleTargetId: 'core:mortal-cycle', diagnostic: '执行年度凡俗人口结算' }); this.submitCommand({ kind: 'population-cycle', source: 'system', reason: '年度人口结算' }); }
    onModule?.('统计与历史清理');
    this.submitCommand({ kind: 'record-statistics', source: 'system', reason: '记录月末世界统计' });
    this.submitCommand({ kind: 'prune-history', source: 'system', reason: '清理超过保留期限的历史记录' });
  }

  private ruleEnabled(ruleId: string): boolean {
    return this.state.worldRules.rules.find((item) => item.definition.id === ruleId)?.definition.enabled ?? false;
  }

  private resolveOpportunityAndConflictDecisions(): void {
    for (const place of this.state.locations) {
      const present = this.state.cultivators.filter((item) => item.alive && !item.currentCombatId && item.position.kind === 'location' && item.position.locationId === place.id).sort((a, b) => a.id - b.id);
      const searcher = present.find((item) => this.state.opportunities.some((opportunity) => opportunity.locationId === place.id && opportunity.status === 'hidden'));
      if (searcher && (searcher.id + this.state.elapsedMonths) % 6 === 0) this.submitCommand({ kind: 'search-opportunity', source: 'cultivator', actorId: searcher.id, reason: '察觉地点中的异常线索' });
      const entrant = present.find((item) => !item.currentExpeditionTeamId && this.state.opportunities.some((opportunity) => opportunity.locationId === place.id && ['discovered', 'recruiting'].includes(opportunity.status) && this.state.opportunityKnowledge.find((knowledge) => knowledge.opportunityId === opportunity.id)?.cultivatorIds.includes(item.id)));
      const entrantOpportunity = entrant ? this.state.opportunities.find((opportunity) => opportunity.locationId === place.id && ['discovered', 'recruiting'].includes(opportunity.status)) : undefined;
      if (entrant && entrantOpportunity) this.submitCommand({ kind: 'enter-opportunity', source: 'cultivator', actorId: entrant.id, opportunityId: entrantOpportunity.id, reason: '主动进入已知机缘' });
      const limit = Math.min(8, Math.ceil(present.length / 12));
      const offset = present.length ? this.state.elapsedMonths % present.length : 0;
      const candidates = [...present.slice(offset), ...present.slice(0, offset)];
      for (let index = 0; index < limit && index * 2 + 1 < candidates.length; index += 1) {
        const actor = candidates[index * 2]!; const target = candidates[index * 2 + 1]!;
        const trait = this.state.content.cultivatorTraits.find((item) => item.id === actor.personalityTagId);
        const relation = this.state.relations.find((item) => item.leftId === Math.min(actor.id, target.id) && item.rightId === Math.max(actor.id, target.id));
        const hostility = Math.max(0, -(relation?.leftId === actor.id ? relation.leftToRight ?? 0 : relation?.rightToLeft ?? 0));
        const social = this.state.config.socialDynamics; const affinity = trait?.socialDarwinismAffinity ?? 0;
        const socialPressure = social.socialDarwinismProbability * affinity;
        const aggression = Math.min(1, (trait?.aggression ?? 0) + socialPressure * 0.18);
        const cruelty = Math.min(1, (trait?.cruelty ?? 0) + socialPressure * 0.25);
        const provocation = Math.min(1, (trait?.provocation ?? 0) + socialPressure * 0.12);
        const score = provocation * 45 + aggression * 35 + hostility * 0.35 + socialPressure * 20 - Math.max(0, target.realm - actor.realm) * 18;
        const provokeThreshold = 35 - social.conflictFrequency * 10; const attackThreshold = 60 - social.conflictFrequency * 25;
        if (score >= provokeThreshold) this.submitCommand({ kind: 'provoke', source: 'cultivator', actorId: actor.id, targetId: target.id, reason: '性格、社会风气与既有矛盾触发挑衅' });
        if (score >= attackThreshold && !actor.currentCombatId && !target.currentCombatId) {
          const actorStrength = (actor.realm + 1) * 100 + actor.aptitude + actor.health; const targetStrength = (target.realm + 1) * 100 + target.aptitude + target.health; const currency = this.state.config.worldContent.primaryCurrencyId;
          const profitable = (target.assets[currency] ?? 0) > (actor.assets[currency] ?? 0) && actorStrength >= targetStrength * 1.25; const profitLethal = profitable && aggression >= 0.7 && cruelty >= 0.5 && this.streams.get('conflict').chance(social.profitLethalIntentProbability);
          const naturallyLethal = cruelty >= 0.85 && aggression >= 0.7;
          this.submitCommand({ kind: 'combat', source: 'cultivator', actorId: actor.id, targetId: target.id, cause: profitable ? '利益冲突升级' : '日常冲突升级', intent: profitLethal || naturallyLethal ? 'lethal' : 'restrained', reason: profitLethal ? '利益、实力优势与致死倾向共同驱动' : '挑衅升级为战斗' });
        }
      }
    }
  }

  private shouldDecide(item: CultivatorState): boolean {
    const urgent = item.progress >= 1_000 || item.injury >= 20 || item.health < 65 || item.lifespanMonths - item.ageMonths < 60 || item.focus;
    return urgent || (item.id + this.state.elapsedMonths) % 3 === 0;
  }

  private chooseCultivatorCommand(item: CultivatorState): CommandDraft {
    const active = this.isActivePlanner(item);
    let plan = item.currentPlanId ? this.state.plans.find((candidate) => candidate.id === item.currentPlanId && ['active','paused'].includes(candidate.status)) : undefined;
    if (active && !plan) { const template = this.selectPlanTemplate(item); if (template) { this.submitCommand({ kind: 'create-plan', source: 'system', actorId: item.id, templateId: template.id, reason: '动态活跃集创建模板计划' }); plan = item.currentPlanId ? this.state.plans.find((candidate) => candidate.id === item.currentPlanId) : undefined; } }
    const emergency = item.injury >= 20 || item.health < 65; const preferred = emergency ? 'recover' : plan?.steps[plan.currentStepIndex]?.action;
    if (plan && emergency) plan = undefined;
    const decision = chooseCultivatorDecision(this.state, item, preferred);
    if (plan && plan.status === 'active') return { ...decision.draft, trackingPlanId: plan.id, trackingPlanAction: plan.steps[plan.currentStepIndex]?.action };
    return decision.draft;
  }

  private isActivePlanner(item: CultivatorState): boolean {
    if (item.focus || item.realm >= 4 || this.state.factions.some((faction) => faction.leaderId === item.id)) return true;
    const recent = this.state.facts.some((fact) => fact.importance >= 3 && fact.participantIds.includes(item.id) && (this.state.year - fact.year) * 12 + this.state.month - fact.month <= 24);
    if (!recent && item.activePlannerUntilMonth < this.state.elapsedMonths) return false;
    const eligible = this.state.cultivators.filter((candidate) => candidate.alive && !candidate.focus && (candidate.realm >= 4 || this.state.factions.some((faction) => faction.leaderId === candidate.id) || candidate.activePlannerUntilMonth >= this.state.elapsedMonths)).sort((a,b) => b.realm - a.realm || b.influence - a.influence || a.id - b.id).slice(0, 256);
    return eligible.some((candidate) => candidate.id === item.id);
  }

  private selectPlanTemplate(item: CultivatorState) {
    const category = item.injury >= 20 || item.health < 65 ? 'recovery' : item.progress >= (this.state.content.realms[item.realm]?.progressRequired ?? 1000) * 0.8 ? 'breakthrough' : item.goalId === 'core:wealth' ? 'wealth' : item.goalId === 'core:safety' ? 'relocation' : item.goalId === 'core:influence' ? 'faction' : item.goalId === 'core:relationship' ? 'relationship' : 'breakthrough';
    return this.state.content.planTemplates.filter((template) => template.category === category).sort((a,b) => a.id.localeCompare(b.id))[0];
  }

  private submitFactionDecision(faction: FactionState): void {
    const currency = this.state.config.worldContent.primaryCurrencyId;
    if ((faction.inventory[currency] ?? 0) < 2_000 || !faction.headquartersLocationId) return;
    const recruit = this.state.cultivators.filter((item) => item.alive && item.faction === ROGUE_FACTION).sort((left, right) => right.aptitude - left.aptitude || right.realm - left.realm || left.id - right.id)[0];
    if (recruit && faction.members < Math.max(8, Math.floor((faction.inventory[currency] ?? 0) / 2_000))) {
      this.submitCommand({ kind: 'faction-recruit', source: 'faction', actorId: faction.id, targetId: recruit.id, reason: '成员规模不足，招募高资质散修' });
      return;
    }
    if (faction.policy !== 'expansion' || (faction.inventory[currency] ?? 0) < 60_000) return;
    const knowledge = new Set(this.state.locationKnowledge.filter((item) => item.factionIds.includes(faction.id)).map((item) => item.locationId));
    const target = this.state.locations.filter((item) => item.ownerFactionId !== faction.id && (item.visibility === 'public' || knowledge.has(item.id)) && faction.members >= item.level * 5 && (faction.inventory[currency] ?? 0) >= item.level * 5_000).sort((left, right) => left.level - right.level || left.id.localeCompare(right.id))[0];
    if (target) this.submitCommand({ kind: 'faction-claim-location', source: 'faction', actorId: faction.id, locationId: target.id, reason: '扩张政策驱动地点占领' });
  }

  private resolveSuccessions(): void {
    for (const faction of this.state.factions.filter((item) => item.governance !== 'independent')) {
      if (faction.leaderId && this.state.cultivators.find((item) => item.id === faction.leaderId)?.alive) continue;
      const successor = this.state.cultivators.filter((item) => item.alive && item.faction === faction.name).sort((left, right) => right.realm - left.realm || right.influence - left.influence || right.aptitude - left.aptitude || left.id - right.id)[0];
      if (successor) this.submitCommand({ kind: 'succession', source: 'rule', actorId: faction.id, targetId: successor.id, formerLeaderId: faction.leaderId, reason: '领袖空缺触发继承规则' });
    }
  }

  private formAnnualRelationshipInteractions(): void {
    this.advanceBetrothals();

    const partnered = new Set(this.state.partnerships.filter((item) => !item.endedAt).flatMap((item) => [item.leftMemberId, item.rightMemberId]));
    const used = new Set<number>();

    for (const courtship of [...this.state.courtships].filter((item) => item.status === 'active').sort((left, right) => left.id.localeCompare(right.id))) {
      const left = this.state.cultivators.find((item) => item.id === courtship.leftId);
      const right = this.state.cultivators.find((item) => item.id === courtship.rightId);
      if (!left?.alive || !right?.alive || partnered.has(left.familyMemberId) || partnered.has(right.familyMemberId) || left.position.kind !== 'location' || right.position.kind !== 'location' || left.position.locationId !== right.position.locationId) continue;
      const relation = this.relationBetween(left.id, right.id);
      const courtshipMonths = this.worldMonth() - (courtship.startedAt.year * 12 + courtship.startedAt.month - 1);
      const ready = courtshipMonths >= 12 && (relation?.leftToRight ?? 0) >= 60 && (relation?.rightToLeft ?? 0) >= 60 && (relation?.positiveInteractionCount ?? 0) >= 3;
      const result = this.submitCommand(ready
        ? { kind: 'propose-partnership', source: 'cultivator', actorId: left.id, targetId: right.id, reason: '求偶条件成熟，提出结为伴侣' }
        : { kind: 'befriend', source: 'cultivator', actorId: left.id, targetId: right.id, reason: '年度求偶互动，继续增进关系' });
      if (result.accepted) { used.add(left.id); used.add(right.id); }
    }

    this.formAnnualArrangedPartnerships(partnered, used);

    const activeCourtshipActors = new Set(this.state.courtships.filter((item) => item.status === 'active').flatMap((item) => [item.leftId, item.rightId]));
    const activeBetrothalActors = new Set(this.state.betrothals.filter((item) => ['pending', 'approved'].includes(item.status)).flatMap((item) => [item.leftId, item.rightId]));
    const candidates = this.state.cultivators.filter((item) => item.alive && item.position.kind === 'location' && !partnered.has(item.familyMemberId) && !activeCourtshipActors.has(item.id) && !activeBetrothalActors.has(item.id)).sort((left, right) => left.id - right.id);
    const random = this.streams.get('family-matchmaking');
    const chance = Math.max(0, Math.min(1, this.state.config.cultivators.annualPartnershipChance ?? 0.04));
    for (const left of candidates) {
      if (used.has(left.id)) continue;
      const right = candidates.filter((item) => !used.has(item.id) && item.id !== left.id && this.canPair(left, item)).sort((a, b) => this.relationshipSuitability(left, b) - this.relationshipSuitability(left, a) || a.id - b.id)[0];
      if (!right) continue;
      if (!random.chance(chance)) continue;
      const result = this.submitCommand({ kind: 'begin-courtship', source: 'rule', actorId: left.id, targetId: right.id, reason: '年度家庭周期触发接触与求偶评估' });
      if (result.accepted) { used.add(left.id); used.add(right.id); }
    }
  }

  private formAnnualArrangedPartnerships(partnered: Set<string>, used: Set<number>): void {
    const random = this.streams.get('family-arrangement');
    const chance = Math.max(0, Math.min(1, this.state.config.cultivators.annualPartnershipChance ?? 0.04));
    const activeCourtshipActors = new Set(this.state.courtships.filter((item) => item.status === 'active').flatMap((item) => [item.leftId, item.rightId]));
    const activeBetrothalActors = new Set(this.state.betrothals.filter((item) => ['pending', 'approved'].includes(item.status)).flatMap((item) => [item.leftId, item.rightId]));
    for (const family of [...this.state.families].sort((left, right) => right.prestige - left.prestige || left.id.localeCompare(right.id))) {
      const head = this.state.familyMembers.find((item) => item.id === family.headMemberId)?.cultivatorId;
      const arranger = head === undefined ? undefined : this.state.cultivators.find((item) => item.id === head && item.alive);
      if (!arranger || !random.chance(chance)) continue;
      const own = family.memberIds.map((id) => this.state.familyMembers.find((item) => item.id === id)?.cultivatorId).map((id) => id === undefined ? undefined : this.state.cultivators.find((item) => item.id === id)).filter((item): item is CultivatorState => Boolean(item?.alive && !used.has(item.id) && !partnered.has(item.familyMemberId) && !activeCourtshipActors.has(item.id) && !activeBetrothalActors.has(item.id))).sort((left, right) => right.influence - left.influence || right.realm - left.realm || left.id - right.id);
      const proposed = own[0];
      if (!proposed) continue;
      const other = this.state.cultivators.filter((item) => item.alive && !used.has(item.id) && !partnered.has(item.familyMemberId) && !activeCourtshipActors.has(item.id) && !activeBetrothalActors.has(item.id) && this.memberFamilyId(item) !== family.id && this.canPair(proposed, item) && Boolean(this.familyHeadActor(this.memberFamilyId(item)))).sort((left, right) => this.relationshipSuitability(proposed, right) - this.relationshipSuitability(proposed, left) || right.influence - left.influence || left.id - right.id)[0];
      if (!other) continue;
      const arranged = this.submitCommand({ kind: 'arrange-partnership', source: 'rule', actorId: arranger.id, targetId: proposed.id, otherId: other.id, reason: '家主依据家族利益安排婚配' });
      if (!arranged.accepted) continue;
      used.add(proposed.id); used.add(other.id);
      const betrothal = [...this.state.betrothals].reverse().find((item) => item.leftId === proposed.id && item.rightId === other.id && item.status === 'pending');
      const otherHead = betrothal ? this.familyHeadActor(betrothal.rightFamilyId) : undefined;
      if (betrothal && otherHead) this.submitCommand({ kind: 'approve-betrothal', source: 'rule', actorId: otherHead.id, betrothalId: betrothal.id, reason: '另一方家主评估并批准订婚' });
    }
  }

  private advanceBetrothals(): void {
    for (const current of [...this.state.betrothals].filter((item) => ['pending', 'approved'].includes(item.status)).sort((left, right) => left.id.localeCompare(right.id))) {
      const leftHead = this.familyHeadActor(current.leftFamilyId);
      const rightHead = this.familyHeadActor(current.rightFamilyId);
      if (!current.leftHeadApproved && leftHead) this.submitCommand({ kind: 'approve-betrothal', source: 'rule', actorId: leftHead.id, betrothalId: current.id, reason: '家主年度复核订婚' });
      const afterLeft = this.state.betrothals.find((item) => item.id === current.id);
      if (afterLeft && !afterLeft.rightHeadApproved && rightHead) this.submitCommand({ kind: 'approve-betrothal', source: 'rule', actorId: rightHead.id, betrothalId: current.id, reason: '家主年度复核订婚' });
      const approved = this.state.betrothals.find((item) => item.id === current.id);
      const left = approved ? this.state.cultivators.find((item) => item.id === approved.leftId) : undefined;
      const right = approved ? this.state.cultivators.find((item) => item.id === approved.rightId) : undefined;
      if (approved?.status === 'approved' && left?.position.kind === 'location' && right?.position.kind === 'location' && left.position.locationId === right.position.locationId && leftHead) this.submitCommand({ kind: 'approve-betrothal', source: 'rule', actorId: leftHead.id, betrothalId: approved.id, reason: '订婚双方已经会面，完成婚配' });
    }
  }

  private canPair(left: CultivatorState, right: CultivatorState): boolean {
    if (!left.alive || !right.alive || left.position.kind !== 'location' || right.position.kind !== 'location' || left.position.locationId !== right.position.locationId) return false;
    const leftGender = this.state.content.genders.find((item) => item.id === left.genderId);
    const rightGender = this.state.content.genders.find((item) => item.id === right.genderId);
    if (!(leftGender?.canGestate && rightGender?.canImpregnate) && !(rightGender?.canGestate && leftGender?.canImpregnate)) return false;
    if (![ [left, leftGender], [right, rightGender] ].every(([person, gender]) => { const actor = person as CultivatorState; const definition = gender as typeof leftGender; const age = actor.ageMonths / 12; return Boolean(definition && age >= definition.minParentAgeYears && age <= definition.maxParentAgeYears); })) return false;
    return !this.relatedWithin(left.familyMemberId, right.familyMemberId, this.state.config.cultivators.kinshipLimitGenerations);
  }

  private relatedWithin(leftMemberId: string, rightMemberId: string, depth: number): boolean {
    if (leftMemberId === rightMemberId) return true;
    const ancestors = (memberId: string) => { const result = new Set<string>(); let frontier = [memberId]; for (let level = 0; level < depth; level += 1) { frontier = frontier.flatMap((id) => this.state.familyMembers.find((item) => item.id === id)?.parentIds ?? []).filter((id) => !result.has(id)); frontier.forEach((id) => result.add(id)); } return result; };
    const left = ancestors(leftMemberId); const right = ancestors(rightMemberId);
    return left.has(rightMemberId) || right.has(leftMemberId) || [...left].some((id) => right.has(id));
  }

  private relationBetween(leftId: number, rightId: number) { return this.state.relations.find((item) => item.leftId === Math.min(leftId, rightId) && item.rightId === Math.max(leftId, rightId)); }
  private relationshipSuitability(left: CultivatorState, right: CultivatorState): number { const relation = this.relationBetween(left.id, right.id); return (relation?.leftToRight ?? 0) + (relation?.rightToLeft ?? 0) + (left.faction === right.faction ? 20 : 0) + (left.goalId === right.goalId ? 10 : 0); }
  private memberFamilyId(actor: CultivatorState): string | undefined { return this.state.familyMembers.find((item) => item.id === actor.familyMemberId)?.familyId; }
  private familyHeadActor(familyId: string | undefined): CultivatorState | undefined { const family = this.state.families.find((item) => item.id === familyId); const actorId = this.state.familyMembers.find((item) => item.id === family?.headMemberId)?.cultivatorId; return actorId === undefined ? undefined : this.state.cultivators.find((item) => item.id === actorId && item.alive); }
  private worldMonth(): number { return this.state.year * 12 + this.state.month - 1; }
}
