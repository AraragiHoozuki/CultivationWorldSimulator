import { isContentId, parseContentId, type ContentId } from '../config/contentId';
import { stableHash } from '../utils/stableHash';
import type {
  CatalogIssue,
  CatalogValidationReport,
  ContentCatalogSnapshot,
  ContentDefinitionBase,
  DataPack,
  RegisteredDefinition,
  RegisteredConfigExtension,
  RegisteredCultivationAsset,
  RegisteredGender,
  RegisteredGoal, RegisteredDecisionProfile, RegisteredPlanTemplate, RegisteredOpportunityStage, RegisteredOpportunityType, RegisteredEnvironmentalEvent, RegisteredRuleTemplate,
  RegisteredCultivatorTrait,
  RegisteredFactionType,
  RegisteredLocationType,
  RegisteredPopulationType,
  RegisteredPack, RegisteredWorldTag, RegisteredWorldTagGroup,
  RegisteredRealm,
  RegisteredResource,
  RegisteredTerrain,
} from './types';

const SEMVER_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?$/;

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach((child) => deepFreeze(child));
    Object.freeze(value);
  }
  return value;
}

function issue(issues: CatalogIssue[], severity: CatalogIssue['severity'], code: string, path: string, message: string): void {
  issues.push({ severity, code, path, message });
}

function packHash(pack: DataPack): string {
  const { integrity: _integrity, ...manifest } = pack.manifest;
  return stableHash({ manifest, content: pack.content });
}

function registerDefinitions<T extends ContentDefinitionBase>(
  definitions: readonly T[],
  kind: string,
  packId: ContentId,
  globalIds: Set<string>,
  issues: CatalogIssue[],
): Array<RegisteredDefinition<T>> {
  const namespace = packId.split(':')[0];
  return definitions.flatMap((definition, index) => {
    const path = `${packId}.content.${kind}[${index}]`;
    if (!isContentId(definition.id)) {
      issue(issues, 'error', 'content.invalid_id', `${path}.id`, `内容 ID 非法：${definition.id}`);
      return [];
    }
    if (definition.id.split(':')[0] !== namespace) {
      issue(issues, 'error', 'content.foreign_namespace', `${path}.id`, `内容 ${definition.id} 必须使用数据包命名空间 ${namespace}。`);
    }
    if (globalIds.has(definition.id)) {
      issue(issues, 'error', 'content.duplicate_id', `${path}.id`, `内容 ID 冲突：${definition.id}`);
      return [];
    }
    if (!definition.name.trim()) {
      issue(issues, 'error', 'content.empty_name', `${path}.name`, `内容 ${definition.id} 缺少名称。`);
    }
    globalIds.add(definition.id);
    return [{ ...structuredClone(definition), id: parseContentId(definition.id), sourcePackId: packId }];
  });
}

export class ContentCatalog {
  readonly packs: readonly RegisteredPack[];
  readonly realms: readonly RegisteredRealm[];
  readonly resources: readonly RegisteredResource[];
  readonly factionTypes: readonly RegisteredFactionType[];
  readonly locationTypes: readonly RegisteredLocationType[];
  readonly terrainTypes: readonly RegisteredTerrain[];
  readonly populationTypes: readonly RegisteredPopulationType[];
  readonly cultivatorTraits: readonly RegisteredCultivatorTrait[];
  readonly cultivationAssets: readonly RegisteredCultivationAsset[];
  readonly genders: readonly RegisteredGender[];
  readonly goals: readonly RegisteredGoal[];
  readonly decisionProfiles: readonly RegisteredDecisionProfile[];
  readonly planTemplates: readonly RegisteredPlanTemplate[];
  readonly opportunityStages: readonly RegisteredOpportunityStage[]; readonly opportunityTypes: readonly RegisteredOpportunityType[]; readonly environmentalEvents: readonly RegisteredEnvironmentalEvent[];
  readonly ruleTemplates: readonly RegisteredRuleTemplate[];
  readonly worldTagGroups: readonly RegisteredWorldTagGroup[];
  readonly worldTags: readonly RegisteredWorldTag[];
  readonly configExtensions: readonly RegisteredConfigExtension[];
  readonly hash: string;
  private readonly definitions = new Map<ContentId, ContentDefinitionBase>();

  constructor(snapshot: ContentCatalogSnapshot) {
    const frozen = deepFreeze(structuredClone(snapshot));
    this.packs = frozen.packs;
    this.realms = frozen.realms;
    this.resources = frozen.resources;
    this.factionTypes = frozen.factionTypes;
    this.locationTypes = frozen.locationTypes;
    this.terrainTypes = frozen.terrainTypes;
    this.populationTypes = frozen.populationTypes;
    this.cultivatorTraits = frozen.cultivatorTraits;
    this.cultivationAssets = frozen.cultivationAssets;
    this.genders = frozen.genders;
    this.goals = frozen.goals;
    this.decisionProfiles = frozen.decisionProfiles;
    this.planTemplates = frozen.planTemplates;
    this.opportunityStages = frozen.opportunityStages; this.opportunityTypes = frozen.opportunityTypes; this.environmentalEvents = frozen.environmentalEvents;
    this.ruleTemplates = frozen.ruleTemplates;
    this.worldTagGroups = frozen.worldTagGroups;
    this.worldTags = frozen.worldTags;
    this.configExtensions = frozen.configExtensions;
    this.hash = frozen.hash;
    [...this.realms, ...this.resources, ...this.factionTypes, ...this.locationTypes, ...this.terrainTypes, ...this.populationTypes, ...this.cultivatorTraits, ...this.cultivationAssets, ...this.genders, ...this.goals, ...this.decisionProfiles, ...this.planTemplates, ...this.opportunityStages, ...this.opportunityTypes, ...this.environmentalEvents, ...this.ruleTemplates, ...this.worldTagGroups, ...this.worldTags, ...this.configExtensions]
      .forEach((definition) => this.definitions.set(definition.id, definition));
  }

  get<T extends ContentDefinitionBase>(id: ContentId): T | undefined {
    return this.definitions.get(id) as T | undefined;
  }

  has(id: string): boolean {
    return isContentId(id) && this.definitions.has(id);
  }

  snapshot(): ContentCatalogSnapshot {
    return structuredClone({
      hash: this.hash,
      packs: this.packs,
      realms: this.realms,
      resources: this.resources,
      factionTypes: this.factionTypes,
      locationTypes: this.locationTypes,
      terrainTypes: this.terrainTypes,
      populationTypes: this.populationTypes,
      cultivatorTraits: this.cultivatorTraits,
      cultivationAssets: this.cultivationAssets,
      genders: this.genders,
      goals: this.goals, decisionProfiles: this.decisionProfiles, planTemplates: this.planTemplates,
      opportunityStages: this.opportunityStages, opportunityTypes: this.opportunityTypes, environmentalEvents: this.environmentalEvents, ruleTemplates: this.ruleTemplates,
      configExtensions: this.configExtensions,
      worldTagGroups: this.worldTagGroups, worldTags: this.worldTags,
    });
  }
}

export function dataPacksFromSnapshot(snapshot: ContentCatalogSnapshot): DataPack[] {
  return snapshot.packs.map((pack) => ({
    manifest: {
      schemaVersion: 6,
      id: pack.id,
      name: pack.name,
      version: pack.version,
      loadOrder: pack.loadOrder,
      description: pack.description,
      dependencies: pack.dependencies.map((dependency) => ({ ...dependency })),
    },
    content: {
      realms: snapshot.realms
        .filter((definition) => definition.sourcePackId === pack.id)
        .map(({ sourcePackId: _sourcePackId, ...definition }) => definition),
      resources: snapshot.resources
        .filter((definition) => definition.sourcePackId === pack.id)
        .map(({ sourcePackId: _sourcePackId, ...definition }) => definition),
      factionTypes: snapshot.factionTypes
        .filter((definition) => definition.sourcePackId === pack.id)
        .map(({ sourcePackId: _sourcePackId, ...definition }) => definition),
      locationTypes: snapshot.locationTypes
        .filter((definition) => definition.sourcePackId === pack.id)
        .map(({ sourcePackId: _sourcePackId, ...definition }) => definition),
      terrainTypes: snapshot.terrainTypes.filter((definition) => definition.sourcePackId === pack.id).map(({ sourcePackId: _sourcePackId, ...definition }) => definition),
      populationTypes: snapshot.populationTypes.filter((definition) => definition.sourcePackId === pack.id).map(({ sourcePackId: _sourcePackId, ...definition }) => definition),
      cultivatorTraits: snapshot.cultivatorTraits.filter((definition) => definition.sourcePackId === pack.id).map(({ sourcePackId: _sourcePackId, ...definition }) => definition),
      cultivationAssets: snapshot.cultivationAssets.filter((definition) => definition.sourcePackId === pack.id).map(({ sourcePackId: _sourcePackId, ...definition }) => definition),
      genders: snapshot.genders.filter((definition) => definition.sourcePackId === pack.id).map(({ sourcePackId: _sourcePackId, ...definition }) => definition),
      goals: snapshot.goals.filter((definition) => definition.sourcePackId === pack.id).map(({ sourcePackId: _sourcePackId, ...definition }) => definition),
      decisionProfiles: snapshot.decisionProfiles.filter((definition) => definition.sourcePackId === pack.id).map(({ sourcePackId: _sourcePackId, ...definition }) => definition),
      planTemplates: snapshot.planTemplates.filter((definition) => definition.sourcePackId === pack.id).map(({ sourcePackId: _sourcePackId, ...definition }) => definition),
      opportunityStages: snapshot.opportunityStages.filter((definition) => definition.sourcePackId === pack.id).map(({ sourcePackId: _sourcePackId, ...definition }) => definition),
      opportunityTypes: snapshot.opportunityTypes.filter((definition) => definition.sourcePackId === pack.id).map(({ sourcePackId: _sourcePackId, ...definition }) => definition),
      environmentalEvents: snapshot.environmentalEvents.filter((definition) => definition.sourcePackId === pack.id).map(({ sourcePackId: _sourcePackId, ...definition }) => definition),
      ruleTemplates: snapshot.ruleTemplates.filter((definition) => definition.sourcePackId === pack.id).map(({ sourcePackId: _sourcePackId, ...definition }) => definition),
      configExtensions: snapshot.configExtensions
        .filter((definition) => definition.sourcePackId === pack.id)
        .map(({ sourcePackId: _sourcePackId, ...definition }) => definition),
      worldTagGroups: snapshot.worldTagGroups.filter((definition) => definition.sourcePackId === pack.id).map(({ sourcePackId: _sourcePackId, ...definition }) => definition),
      worldTags: snapshot.worldTags.filter((definition) => definition.sourcePackId === pack.id).map(({ sourcePackId: _sourcePackId, ...definition }) => definition),
    },
  }));
}

export class CatalogValidationError extends Error {
  constructor(public readonly report: CatalogValidationReport) {
    super(report.errors.map((item) => item.message).join('；'));
    this.name = 'CatalogValidationError';
  }
}

export function inspectDataPacks(inputPacks: readonly DataPack[]): {
  report: CatalogValidationReport;
  snapshot?: ContentCatalogSnapshot;
} {
  const issues: CatalogIssue[] = [];
  const globalIds = new Set<string>();
  const packIds = new Set<string>();
  const packs: RegisteredPack[] = [];
  const realms: RegisteredRealm[] = [];
  const resources: RegisteredResource[] = [];
  const factionTypes: RegisteredFactionType[] = [];
  const locationTypes: RegisteredLocationType[] = [];
  const terrainTypes: RegisteredTerrain[] = [];
  const populationTypes: RegisteredPopulationType[] = [];
  const cultivatorTraits: RegisteredCultivatorTrait[] = [];
  const cultivationAssets: RegisteredCultivationAsset[] = [];
  const genders: RegisteredGender[] = [];
  const goals: RegisteredGoal[] = [];
  const decisionProfiles: RegisteredDecisionProfile[] = [];
  const planTemplates: RegisteredPlanTemplate[] = [];
  const opportunityStages: RegisteredOpportunityStage[] = []; const opportunityTypes: RegisteredOpportunityType[] = []; const environmentalEvents: RegisteredEnvironmentalEvent[] = [];
  const ruleTemplates: RegisteredRuleTemplate[] = [];
  const configExtensions: RegisteredConfigExtension[] = [];
  const worldTagGroups: RegisteredWorldTagGroup[] = [];
  const worldTags: RegisteredWorldTag[] = [];

  const orderedPacks = [...inputPacks].sort((left, right) =>
    left.manifest.loadOrder - right.manifest.loadOrder || left.manifest.id.localeCompare(right.manifest.id),
  );

  for (const pack of orderedPacks) {
    const { manifest } = pack;
    const path = `packs.${manifest.id}`;
    if (manifest.schemaVersion !== 6) {
      issue(issues, 'error', 'pack.unsupported_schema', `${path}.schemaVersion`, `数据包 ${manifest.id} 的 Schema 版本不受支持。`);
    }
    if (!isContentId(manifest.id)) {
      issue(issues, 'error', 'pack.invalid_id', `${path}.id`, `数据包 ID 非法：${manifest.id}`);
      continue;
    }
    if (packIds.has(manifest.id)) {
      issue(issues, 'error', 'pack.duplicate_id', `${path}.id`, `数据包 ID 重复：${manifest.id}`);
      continue;
    }
    packIds.add(manifest.id);
    if (!SEMVER_PATTERN.test(manifest.version)) {
      issue(issues, 'error', 'pack.invalid_version', `${path}.version`, `数据包 ${manifest.id} 必须使用语义化版本。`);
    }
    if (!Number.isInteger(manifest.loadOrder)) {
      issue(issues, 'error', 'pack.invalid_load_order', `${path}.loadOrder`, `数据包 ${manifest.id} 的加载顺序必须是整数。`);
    }
    const computedHash = packHash(pack);
    if (manifest.integrity && manifest.integrity !== computedHash) {
      issue(issues, 'error', 'pack.integrity_mismatch', `${path}.integrity`, `数据包 ${manifest.id} 的完整性哈希不匹配。`);
    }
    const dependencies = (manifest.dependencies ?? []).flatMap((dependency, index) => {
      if (!isContentId(dependency.id)) {
        issue(issues, 'error', 'pack.invalid_dependency_id', `${path}.dependencies[${index}]`, `依赖 ID 非法：${dependency.id}`);
        return [];
      }
      return [{ id: parseContentId(dependency.id), version: dependency.version }];
    });
    const packId = parseContentId(manifest.id);
    const packRealms = registerDefinitions(pack.content.realms ?? [], 'realms', packId, globalIds, issues) as RegisteredRealm[];
    const packResources = registerDefinitions(pack.content.resources ?? [], 'resources', packId, globalIds, issues) as RegisteredResource[];
    const packFactionTypes = registerDefinitions(pack.content.factionTypes ?? [], 'factionTypes', packId, globalIds, issues) as RegisteredFactionType[];
    const packLocationTypes = registerDefinitions(pack.content.locationTypes ?? [], 'locationTypes', packId, globalIds, issues) as RegisteredLocationType[];
    const packConfigExtensions = registerDefinitions(pack.content.configExtensions ?? [], 'configExtensions', packId, globalIds, issues) as RegisteredConfigExtension[];
    const packTerrainTypes = registerDefinitions(pack.content.terrainTypes ?? [], 'terrainTypes', packId, globalIds, issues) as RegisteredTerrain[];
    const packPopulationTypes = registerDefinitions(pack.content.populationTypes ?? [], 'populationTypes', packId, globalIds, issues) as RegisteredPopulationType[];
    const packCultivatorTraits = registerDefinitions(pack.content.cultivatorTraits ?? [], 'cultivatorTraits', packId, globalIds, issues) as RegisteredCultivatorTrait[];
    const packCultivationAssets = registerDefinitions(pack.content.cultivationAssets ?? [], 'cultivationAssets', packId, globalIds, issues) as RegisteredCultivationAsset[];
    const packGenders = registerDefinitions(pack.content.genders ?? [], 'genders', packId, globalIds, issues) as RegisteredGender[];
    const packGoals = registerDefinitions(pack.content.goals ?? [], 'goals', packId, globalIds, issues) as RegisteredGoal[];
    const packDecisionProfiles = registerDefinitions(pack.content.decisionProfiles ?? [], 'decisionProfiles', packId, globalIds, issues) as RegisteredDecisionProfile[];
    const packPlanTemplates = registerDefinitions(pack.content.planTemplates ?? [], 'planTemplates', packId, globalIds, issues) as RegisteredPlanTemplate[];
    const packOpportunityStages = registerDefinitions(pack.content.opportunityStages ?? [], 'opportunityStages', packId, globalIds, issues) as RegisteredOpportunityStage[];
    const packOpportunityTypes = registerDefinitions(pack.content.opportunityTypes ?? [], 'opportunityTypes', packId, globalIds, issues) as RegisteredOpportunityType[];
    const packEnvironmentalEvents = registerDefinitions(pack.content.environmentalEvents ?? [], 'environmentalEvents', packId, globalIds, issues) as RegisteredEnvironmentalEvent[];
    const packRuleTemplates = registerDefinitions(pack.content.ruleTemplates ?? [], 'ruleTemplates', packId, globalIds, issues) as RegisteredRuleTemplate[];
    const packWorldTagGroups = registerDefinitions(pack.content.worldTagGroups ?? [], 'worldTagGroups', packId, globalIds, issues) as RegisteredWorldTagGroup[];
    const packWorldTags = registerDefinitions(pack.content.worldTags ?? [], 'worldTags', packId, globalIds, issues) as RegisteredWorldTag[];
    realms.push(...packRealms);
    resources.push(...packResources);
    factionTypes.push(...packFactionTypes);
    locationTypes.push(...packLocationTypes);
    configExtensions.push(...packConfigExtensions);
    terrainTypes.push(...packTerrainTypes);
    populationTypes.push(...packPopulationTypes);
    cultivatorTraits.push(...packCultivatorTraits);
    cultivationAssets.push(...packCultivationAssets);
    genders.push(...packGenders);
    goals.push(...packGoals); decisionProfiles.push(...packDecisionProfiles); planTemplates.push(...packPlanTemplates);
    opportunityStages.push(...packOpportunityStages); opportunityTypes.push(...packOpportunityTypes); environmentalEvents.push(...packEnvironmentalEvents);
    ruleTemplates.push(...packRuleTemplates);
    worldTagGroups.push(...packWorldTagGroups); worldTags.push(...packWorldTags);
    packs.push({
      id: packId,
      name: manifest.name,
      version: manifest.version,
      loadOrder: manifest.loadOrder,
      description: manifest.description ?? '',
      hash: computedHash,
      dependencies,
      counts: {
        realms: packRealms.length,
        resources: packResources.length,
        factionTypes: packFactionTypes.length,
        locationTypes: packLocationTypes.length,
        terrainTypes: packTerrainTypes.length,
        populationTypes: packPopulationTypes.length,
        cultivatorTraits: packCultivatorTraits.length,
        cultivationAssets: packCultivationAssets.length,
        genders: packGenders.length,
        goals: packGoals.length, decisionProfiles: packDecisionProfiles.length, planTemplates: packPlanTemplates.length,
        opportunityStages: packOpportunityStages.length, opportunityTypes: packOpportunityTypes.length, environmentalEvents: packEnvironmentalEvents.length, ruleTemplates: packRuleTemplates.length,
        configExtensions: packConfigExtensions.length,
        worldTagGroups: packWorldTagGroups.length, worldTags: packWorldTags.length,
      },
    });
  }

  const packById = new Map(packs.map((pack) => [pack.id, pack]));
  for (const pack of packs) {
    for (const dependency of pack.dependencies) {
      const installed = packById.get(dependency.id);
      if (!installed) {
        issue(issues, 'error', 'pack.missing_dependency', `${pack.id}.dependencies`, `数据包 ${pack.id} 缺少依赖 ${dependency.id}。`);
      } else if (installed.version !== dependency.version) {
        issue(issues, 'error', 'pack.dependency_version_mismatch', `${pack.id}.dependencies`, `依赖 ${dependency.id} 需要 ${dependency.version}，当前为 ${installed.version}。`);
      } else if (installed.loadOrder >= pack.loadOrder) {
        issue(issues, 'error', 'pack.invalid_dependency_order', `${pack.id}.loadOrder`, `依赖 ${dependency.id} 必须先于 ${pack.id} 加载。`);
      }
    }
  }

  const realmRanks = new Set<number>();
  for (const realm of realms) {
    if (!Number.isFinite(realm.initialWeight) || realm.initialWeight < 0) issue(issues, 'error', 'weight.invalid', realm.id, `境界 ${realm.id} 的初始权重必须是非负有限数。`);
    if (!Number.isInteger(realm.rank) || realm.rank < 0) {
      issue(issues, 'error', 'realm.invalid_rank', realm.id, `境界 ${realm.id} 的层级必须是非负整数。`);
    } else if (realmRanks.has(realm.rank)) {
      issue(issues, 'error', 'realm.duplicate_rank', realm.id, `境界层级冲突：${realm.rank}。`);
    }
    realmRanks.add(realm.rank);
    if (realm.breakthroughDifficulty <= 0 || realm.breakthroughDifficulty > 10) {
      issue(issues, 'error', 'realm.invalid_difficulty', realm.id, `境界 ${realm.id} 的突破难度必须位于 0 到 10 之间。`);
    }
    if (realm.progressRequired <= 0 || realm.baseCultivationGain < 0 || realm.preparationTarget < 0) issue(issues, 'error', 'realm.invalid_cultivation_values', realm.id, `境界 ${realm.id} 的进度需求必须为正数，修炼增益和准备目标不能为负数。`);
  }
  for (const gender of genders) {
    if (!Number.isFinite(gender.initialWeight) || gender.initialWeight < 0) issue(issues, 'error', 'weight.invalid', gender.id, `性别 ${gender.id} 的初始权重必须是非负有限数。`);
    if (gender.fertilityModifier < 0 || gender.minParentAgeYears < 0 || gender.maxParentAgeYears < gender.minParentAgeYears) issue(issues, 'error', 'gender.invalid_fertility', gender.id, `性别 ${gender.id} 的生育参数不合法。`);
  }
  if (!genders.some((item) => item.canGestate)) issue(issues, 'error', 'catalog.no_gestating_gender', 'content.genders', '内容目录至少需要一个可姊娠的性别定义。');
  if (!genders.some((item) => item.canImpregnate)) issue(issues, 'error', 'catalog.no_impregnating_gender', 'content.genders', '内容目录至少需要一个可授孕的性别定义。');
  for (const definition of [...cultivatorTraits, ...goals, ...decisionProfiles]) if (!Number.isFinite(definition.initialWeight) || definition.initialWeight < 0) issue(issues, 'error', 'weight.invalid', definition.id, `内容 ${definition.id} 的初始权重必须是非负有限数。`);
  for (const definition of populationTypes.filter((item) => item.category === 'race')) if (!Number.isFinite(definition.initialWeight) || (definition.initialWeight ?? -1) < 0) issue(issues, 'error', 'weight.invalid', definition.id, `种族 ${definition.id} 的初始权重必须是非负有限数。`);
  const tagGroupIds = new Set<string>(worldTagGroups.map((item) => item.id));
  const tagIds = new Set<string>(worldTags.map((item) => item.id));
  const categoryIds = new Map<string, Set<string>>([
    ['realm', new Set(realms.map((item) => item.id))], ['race', new Set(populationTypes.filter((item) => item.category === 'race').map((item) => item.id))],
    ['gender', new Set(genders.map((item) => item.id))], ['spirit-root', new Set(cultivatorTraits.filter((item) => item.category === 'spirit-root').map((item) => item.id))],
    ['constitution', new Set(cultivatorTraits.filter((item) => item.category === 'constitution').map((item) => item.id))], ['personality', new Set(cultivatorTraits.filter((item) => item.category === 'personality').map((item) => item.id))],
    ['goal', new Set(goals.map((item) => item.id))], ['decision-profile', new Set(decisionProfiles.map((item) => item.id))],
  ]);
  for (const group of worldTagGroups) if (group.defaultTagId && !tagIds.has(group.defaultTagId)) issue(issues, 'error', 'world_tag.unknown_default', group.id, `词条组 ${group.id} 的默认词条不存在。`);
  for (const tag of worldTags) {
    if (!tagGroupIds.has(tag.groupId)) issue(issues, 'error', 'world_tag.unknown_group', tag.id, `世界词条 ${tag.id} 引用了不存在的分组。`);
    for (const effect of tag.weightEffects) {
      if (!Number.isFinite(effect.multiplier) || effect.multiplier < 0 || effect.multiplier > 10) issue(issues, 'error', 'world_tag.invalid_multiplier', tag.id, `世界词条 ${tag.id} 的人物权重倍率必须位于 0 到 10。`);
      if (!categoryIds.get(effect.category)?.has(effect.contentId)) issue(issues, 'error', 'world_tag.invalid_target', tag.id, `世界词条 ${tag.id} 的人物权重目标不存在或类别不匹配：${effect.contentId}。`);
    }
    for (const effect of tag.socialEffects) if ((effect.multiplier !== undefined && (!Number.isFinite(effect.multiplier) || effect.multiplier < 0 || effect.multiplier > 10)) || (effect.delta !== undefined && !Number.isFinite(effect.delta))) issue(issues, 'error', 'world_tag.invalid_social_effect', tag.id, `世界词条 ${tag.id} 的社会参数效果不合法。`);
  }
  for (const extension of configExtensions) {
    if (!SEMVER_PATTERN.test(extension.version)) issue(issues, 'error', 'extension.invalid_version', extension.id, `配置扩展 ${extension.id} 必须使用语义化版本。`);
  }

  if (realms.length === 0) issue(issues, 'error', 'catalog.no_realms', 'content.realms', '内容目录至少需要一个境界。');
  if (factionTypes.length === 0) issue(issues, 'error', 'catalog.no_faction_types', 'content.factionTypes', '内容目录至少需要一个势力类型。');

  realms.sort((left, right) => left.rank - right.rank || left.id.localeCompare(right.id));
  const errors = issues.filter((item) => item.severity === 'error');
  const warnings = issues.filter((item) => item.severity === 'warning');
  const report: CatalogValidationReport = { valid: errors.length === 0, issues, errors, warnings };
  if (!report.valid) return { report };

  const payload = { packs, realms, resources, factionTypes, locationTypes, terrainTypes, populationTypes, cultivatorTraits, cultivationAssets, genders, goals, decisionProfiles, planTemplates, opportunityStages, opportunityTypes, environmentalEvents, ruleTemplates, worldTagGroups, worldTags, configExtensions };
  return {
    report,
    snapshot: deepFreeze({ hash: stableHash(payload), ...payload }),
  };
}

export function buildContentCatalog(packs: readonly DataPack[]): ContentCatalog {
  const result = inspectDataPacks(packs);
  if (!result.snapshot) throw new CatalogValidationError(result.report);
  return new ContentCatalog(result.snapshot);
}
