import { sampleDistribution } from '../config/distribution';
import type { ExplicitContentObjectSpec, ExplicitCultivatorSpec, ResolvedWorldConfig } from '../config/types';
import type { ContentCatalog } from '../content/catalog';
import type { RegisteredCultivatorTrait, RegisteredFactionType, RegisteredRealm } from '../content/types';
import type { ContinentState, CultivatorState, FactionState, FamilyMemberState, FamilyState, LocationState, RegionState, ResourceFlow, ResourceStock, RuleRuntimeState, WorldRelation, WorldState } from './model';
import { RandomStreams } from './random';

const REGION_BLUEPRINTS = [
  { name: '朔风原', terrain: '寒原', x: 168, y: 132, polygon: [[70, 74], [215, 55], [280, 135], [228, 222], [92, 206]] },
  { name: '栖霞岭', terrain: '山岭', x: 360, y: 126, polygon: [[215, 55], [412, 48], [468, 137], [404, 214], [280, 135]] },
  { name: '云泽', terrain: '湖泽', x: 568, y: 125, polygon: [[412, 48], [625, 62], [680, 147], [605, 218], [468, 137]] },
  { name: '东溟岸', terrain: '海岸', x: 780, y: 156, polygon: [[625, 62], [842, 96], [912, 190], [810, 252], [680, 147]] },
  { name: '天衡川', terrain: '河谷', x: 250, y: 320, polygon: [[92, 206], [228, 222], [404, 214], [386, 355], [250, 421], [102, 360]] },
  { name: '中州', terrain: '沃野', x: 492, y: 330, polygon: [[404, 214], [605, 218], [666, 340], [578, 446], [386, 355]] },
  { name: '烬沙海', terrain: '荒漠', x: 738, y: 352, polygon: [[605, 218], [810, 252], [892, 368], [790, 470], [666, 340]] },
  { name: '青岚谷', terrain: '雨林', x: 200, y: 512, polygon: [[102, 360], [250, 421], [386, 355], [402, 510], [300, 590], [112, 560]] },
  { name: '南离群山', terrain: '火山', x: 505, y: 535, polygon: [[386, 355], [578, 446], [666, 340], [692, 530], [552, 615], [402, 510]] },
  { name: '归墟海眼', terrain: '群岛', x: 782, y: 540, polygon: [[666, 340], [790, 470], [892, 368], [924, 540], [820, 618], [692, 530]] },
] as const;

const FACTION_NAMES = [
  '太玄门', '青霄剑宗', '丹霞谷', '万宝商盟', '归元世家', '沧澜宗', '赤霄宫', '百草山',
  '星罗阁', '问剑台', '玄阴教', '天机院', '金阙盟', '玉衡世家', '九嶷宗', '长生观',
  '伏龙寺', '镜湖山庄', '无相门', '北辰殿', '流云谷', '万象楼', '镇岳宗', '灵虚宫',
  '海月岛', '司天监', '扶摇门', '紫府宗', '洞真院',
] as const;
export const ROGUE_FACTION = '无门散修';
const FAMILY_NAMES = ['沈', '顾', '苏', '林', '陆', '谢', '宁', '楚', '叶', '裴', '许', '白', '江', '闻', '洛', '萧'];
const GIVEN_NAMES = ['玄', '清', '昭', '云', '微', '照', '川', '衡', '渊', '尘', '星', '月', '砚', '霜', '岚', '禾', '朔', '遥', '真', '宁'];
const SECOND_NAMES = ['之', '若', '长', '景', '无', '知', '问', '怀', '归', '见', '明', '安', '止', '临', '初', '元'];
const FACTION_POLICIES = ['cultivation', 'commerce', 'expansion', 'stability'] as const;
const ZERO_FLOW: ResourceFlow = { resources: {}, aura: 0 };

function factionTypeForName(name: string, types: readonly RegisteredFactionType[]): RegisteredFactionType {
  const governance = name.includes('世家') ? 'family' : name.includes('商') || name.includes('楼') ? 'council' : 'hierarchy';
  return types.find((type) => type.governance === governance)
    ?? types.find((type) => type.governance !== 'independent')
    ?? types[0]!;
}

function createFactions(config: ResolvedWorldConfig, contentCatalog: ContentCatalog, streams: RandomStreams): FactionState[] {
  const random = streams.get('faction-generation');
  const explicit = config.explicitObjects.filter((item) => item.kind === 'faction');
  const organizations = FACTION_NAMES.slice(0, Math.max(0, config.factions.count - 1)).map((defaultName, index) => {
    const blueprint = explicit[index];
    const typeId = blueprint?.typeId ?? sampleDistribution(config.factions.typeWeights, random);
    const factionType = contentCatalog.factionTypes.find((type) => type.id === typeId) ?? factionTypeForName(defaultName, contentCatalog.factionTypes);
    const name = blueprint?.name ?? defaultName;
    return {
      id: blueprint?.id ?? `core:faction_${(index + 1).toString().padStart(2, '0')}`, sourceObjectId: blueprint?.id,
      name, typeId: factionType.id, governance: factionType.governance, level: Math.round(sampleDistribution(config.factions.level, random)),
      policy: blueprint?.policy ?? sampleDistribution(config.factions.policyWeights, random),
      inventory: { ...config.factions.initialInventory, [config.worldContent.primaryCurrencyId]: blueprint?.treasury ?? Math.round(sampleDistribution(config.factions.initialTreasury, random)) }, influence: Math.round(sampleDistribution(config.factions.initialInfluence, random)),
      members: Math.round(sampleDistribution(config.factions.initialMembers, random)), deficitMonths: 0, lastIncome: 0, lastExpense: 0,
      lastAction: '整顿内务',
    };
  });
  const independentType = contentCatalog.factionTypes.find((type) => type.governance === 'independent')
    ?? contentCatalog.factionTypes[0]!;
  return [...organizations, {
    id: 'core:independent', name: ROGUE_FACTION, typeId: independentType.id, governance: independentType.governance,
    level: 0, policy: 'stability', inventory: {}, influence: 12,
    members: 0, deficitMonths: 0, lastIncome: 0, lastExpense: 0, lastAction: '各自修行',
  }];
}

function adjacencyFor(index: number, count: number, maxDistance: number): number[] {
  const origin = REGION_BLUEPRINTS[index]!;
  return REGION_BLUEPRINTS.slice(0, count)
    .map((candidate, candidateIndex) => ({
      id: candidateIndex + 1,
      distance: Math.hypot(candidate.x - origin.x, candidate.y - origin.y),
    }))
    .filter((candidate) => candidate.id !== index + 1 && candidate.distance <= maxDistance)
    .sort((left, right) => left.distance - right.distance || left.id - right.id)
    .map((candidate) => candidate.id);
}

function createRegions(config: ResolvedWorldConfig, factions: readonly FactionState[], contentCatalog: ContentCatalog, streams: RandomStreams): RegionState[] {
  const random = streams.get('world-generation');
  const blueprints = REGION_BLUEPRINTS.slice(0, config.worldStructure.regionCount);
  const explicit = config.explicitObjects.filter((item) => item.kind === 'region');
  const explicitByRegion = new Map(explicit.map((item, index) => [item.regionId ?? index + 1, item]));
  const terrainIds = blueprints.map((_, index) => explicitByRegion.get(index + 1)?.terrainId ?? sampleDistribution(config.environment.terrainWeights, random));
  const terrainDefinitions = terrainIds.map((id) => contentCatalog.terrainTypes.find((item) => item.id === id)!);
  let previousAura: number | undefined;
  const environments = blueprints.map((_, index) => {
    const blueprint = explicitByRegion.get(index + 1);
    const sampledAura = sampleDistribution(config.environment.baseAura, random) + (random.nextFloat() * 2 - 1) * config.environment.auraVariation;
    const clusteredAura = previousAura === undefined ? sampledAura : sampledAura * (1 - config.environment.auraConcentration) + previousAura * config.environment.auraConcentration;
    const aura = blueprint?.aura ?? clusteredAura;
    previousAura = aura;
    return {
      aura: Math.round(Math.max(0, Math.min(100, aura))),
      danger: Math.round(blueprint?.danger ?? Math.max(0, Math.min(100, sampleDistribution(config.environment.danger, random) + (terrainDefinitions[index]?.dangerModifier ?? 0) * 100 + (config.socialDynamics.overallDanger - 50) * 0.8))),
      prosperity: Math.round(blueprint?.prosperity ?? sampleDistribution(config.environment.prosperity, random)),
      ecologyRichness: Math.round(sampleDistribution(config.environment.ecologyRichness, random)),
    };
  });
  const configuredPopulationWeights = new Map(config.population.regionWeights.map((item) => [item.regionId, item.weight]));
  const populationWeights = environments.map((environment, index) =>
    (0.25 + (environment.prosperity / 100) * config.population.habitabilityInfluence + random.nextFloat() * (1 - config.population.habitabilityInfluence))
      * (terrainDefinitions[index]?.habitability ?? 1) * (configuredPopulationWeights.get(index + 1) ?? 1),
  );
  const weightTotal = populationWeights.reduce((sum, value) => sum + value, 0);
  const veinCounts = blueprints.map(() => Math.floor(config.environment.spiritVeinCount / Math.max(1, blueprints.length)));
  const veinRemainder = config.environment.spiritVeinCount - veinCounts.reduce((sum, value) => sum + value, 0);
  const auraOrder = environments.map((environment, index) => ({ index, aura: environment.aura })).sort((left, right) => right.aura - left.aura || left.index - right.index);
  for (let index = 0; index < veinRemainder; index += 1) {
    const target = auraOrder[index % auraOrder.length]!.index;
    veinCounts[target] = (veinCounts[target] ?? 0) + 1;
  }
  const primaryContinentId = config.worldStructure.domains[0]?.id ?? 'world:primary_continent';
  return blueprints.map((blueprint, index) => {
    const object = explicitByRegion.get(index + 1);
    const environment = environments[index]!;
    const terrain = terrainDefinitions[index]!;
    const spiritVeinCount = veinCounts[index] ?? 0;
    const spiritVeinLevel = spiritVeinCount > 0 ? Math.round(sampleDistribution(config.environment.spiritVeinLevel, random)) : 0;
    const auraCapacity = Math.round((80_000 + environment.aura * 1_800) * (1 + spiritVeinCount * spiritVeinLevel * 0.03));
    const density = config.environment.resourceDensity;
    const maxDistance = 210 + config.worldStructure.connectivity * 135 - config.worldStructure.barrierDensity * 40;
    return {
      id: index + 1, sourceObjectId: object?.id, name: object?.name ?? blueprint.name, terrainId: terrain.id, terrain: terrain.name,
      x: blueprint.x, y: blueprint.y, polygon: blueprint.polygon,
      adjacentRegionIds: adjacencyFor(index, blueprints.length, maxDistance), movementCost: Math.round(config.worldStructure.baseMovementCost * terrain.movementCost * (1 + environment.danger / 200) * 100) / 100,
      spiritVeinCount, spiritVeinLevel, ecologyRichness: environment.ecologyRichness, disasterSensitivity: config.environment.disasterSensitivity,
      aura: environment.aura, auraCapacity,
      auraReserve: Math.min(auraCapacity, 48_000 + environment.aura * 1_250 + spiritVeinCount * spiritVeinLevel * 1_500), danger: environment.danger, prosperity: environment.prosperity,
      continentId: primaryContinentId, population: Math.round(config.population.total * ((populationWeights[index] ?? 1) / weightTotal)),
      controllingFactionId: undefined,
      resourceReserves: {
        'core:spirit_stone': Math.round(sampleDistribution(config.environment.spiritStoneReserve, random) * density),
        'core:spirit_herb': Math.round(sampleDistribution(config.environment.herbReserve, random) * density * (0.5 + environment.ecologyRichness / 100)),
        'core:spirit_ore': Math.round(sampleDistribution(config.environment.mineralReserve, random) * density),
      },
      quarterlyYield: Math.round((2_400 + random.nextFloat() * 11_100) * density),
      marketActivity: Math.round(24 + environment.prosperity * 0.7),
      resources: {},
      lastProduction: { ...ZERO_FLOW }, lastConsumption: { ...ZERO_FLOW }, lastNet: { ...ZERO_FLOW },
    };
  });
}

function placementCount(config: ResolvedWorldConfig, specification: ResolvedWorldConfig['worldContent']['placements'][number]['count']): number {
  if (specification.kind === 'absolute') return Math.round(specification.value);
  if (specification.kind === 'per-area') return Math.round(specification.valuePerUnit * config.worldStructure.areaUnits);
  if (specification.kind === 'per-population') return Math.round(config.population.total / specification.populationUnit * specification.valuePer);
  const base = specification.reference === 'population' ? config.population.total
    : specification.reference === 'cultivators' ? config.cultivators.count
      : specification.reference === 'factions' ? config.factions.count : config.worldStructure.areaUnits;
  return Math.round(base * specification.multiplier);
}

function pointInPolygon(x: number, y: number, polygon: readonly (readonly [number, number])[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const [xi, yi] = polygon[i]!;
    const [xj, yj] = polygon[j]!;
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function locationPoint(region: RegionState, random: ReturnType<RandomStreams['get']>): { x: number; y: number } {
  const xs = region.polygon.map((point) => point[0]);
  const ys = region.polygon.map((point) => point[1]);
  const minX = Math.min(...xs); const maxX = Math.max(...xs);
  const minY = Math.min(...ys); const maxY = Math.max(...ys);
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const x = minX + random.nextFloat() * (maxX - minX);
    const y = minY + random.nextFloat() * (maxY - minY);
    if (pointInPolygon(x, y, region.polygon)) return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
  }
  return { x: region.x, y: region.y };
}

function createLocations(config: ResolvedWorldConfig, regions: readonly RegionState[], factions: FactionState[], contentCatalog: ContentCatalog, streams: RandomStreams): LocationState[] {
  const random = streams.get('world-content-generation');
  const locations: LocationState[] = [];
  const currencyId = config.worldContent.primaryCurrencyId;
  const herbId = contentCatalog.resources.find((item) => item.category === 'herb')?.id;
  const oreId = contentCatalog.resources.find((item) => item.category === 'ore')?.id;
  const add = (typeId: string, region: RegionState, index: number, options: { id?: string; name?: string; level?: number; hidden?: boolean; ownerFactionId?: string; population?: number; resourceId?: string; sourceObjectId?: string } = {}) => {
    const type = contentCatalog.locationTypes.find((item) => item.id === typeId);
    if (!type) return;
    const level = Math.max(1, options.level ?? 1);
    const point = locationPoint(region, random);
    const resourceNodes = options.resourceId ? [{
      id: `${options.id ?? typeId + ':' + index}:node:1`, resourceId: options.resourceId,
      reserve: Math.max(1_000, Math.round((region.resourceReserves[options.resourceId] ?? 20_000) / 3)),
      capacity: Math.max(1_000, Math.round((region.resourceReserves[options.resourceId] ?? 20_000) / 3)),
      regenerationRate: contentCatalog.resources.find((item) => item.id === options.resourceId)?.regenerationRate ?? 0,
      extractionRate: contentCatalog.resources.find((item) => item.id === options.resourceId)?.productionRate ?? 0.01,
    }] : [];
    locations.push({
      id: options.id ?? `generated:${type.id.split(':').at(-1)}_${index.toString().padStart(4, '0')}`,
      sourceObjectId: options.sourceObjectId, typeId: type.id, category: type.category, continentId: region.continentId,
      regionId: region.id, ...point, level, name: options.name ?? `${type.name}${index}`, ownerFactionId: options.ownerFactionId,
      visibility: (options.hidden ?? (type.defaultVisibility === 'hidden')) ? 'hidden' : 'public',
      danger: Math.max(0, Math.min(100, Math.round((region.danger + type.baseDanger) / 2))),
      prosperity: Math.max(0, Math.min(100, Math.round(region.prosperity * (type.prosperityCoefficient ?? 1)))),
      auraModifier: type.category === 'faction' || type.category === 'exploration' ? 1.15 : 1,
      population: options.population ?? 0,
      inventory: { [currencyId]: type.category === 'settlement' || type.category === 'commerce' ? Math.round(2_000 * level + random.nextFloat() * 8_000) : 0 },
      marketActivity: type.category === 'commerce' ? Math.min(100, region.marketActivity + 15) : type.category === 'settlement' ? region.marketActivity : 0,
      resourceNodes, discoveryDifficulty: type.discoveryDifficulty ?? 40, rewardBudget: type.category === 'exploration' ? level * 2_500 : 0,
      lastProduction: {}, lastConsumption: {}, lastNet: {},
    });
  };

  const townType = contentCatalog.locationTypes.find((item) => item.category === 'settlement');
  const townCount = Math.max(config.population.settlements, regions.length);
  const townRegions = [...regions, ...Array.from({ length: Math.max(0, townCount - regions.length) }, () => random.pick(regions))];
  const populationWeights = townRegions.map((region) => Math.max(1, region.population));
  const populationTotal = populationWeights.reduce((sum, value) => sum + value, 0);
  let assignedPopulation = 0;
  townRegions.forEach((region, index) => {
    const population = index === townRegions.length - 1 ? config.population.total - assignedPopulation : Math.round(config.population.total * populationWeights[index]! / populationTotal);
    assignedPopulation += population;
    if (townType) add(townType.id, region, index + 1, { population, level: Math.max(1, Math.round(Math.log10(Math.max(10, population)) - 3)) });
  });

  const factionSite = contentCatalog.locationTypes.find((item) => item.category === 'faction');
  factions.filter((item) => item.governance !== 'independent').forEach((faction, index) => {
    const region = regions[index % regions.length]!;
    if (factionSite) add(factionSite.id, region, index + 1, { name: `${faction.name}驻地`, level: faction.level, ownerFactionId: faction.id });
    faction.headquartersLocationId = locations.at(-1)?.id;
  });

  const marketType = contentCatalog.locationTypes.find((item) => item.category === 'commerce');
  const marketCount = Math.max(1, Math.ceil(config.population.total / 300_000));
  for (let index = 0; marketType && index < marketCount; index += 1) add(marketType.id, regions[index % regions.length]!, index + 1, { level: 1 + index % 3 });

  const defaults = [
    { type: contentCatalog.locationTypes.find((item) => item.id === 'core:mine'), count: Math.round(config.worldStructure.areaUnits * 0.014), resourceId: oreId ?? currencyId },
    { type: contentCatalog.locationTypes.find((item) => item.id === 'core:cave'), count: Math.round(config.worldStructure.areaUnits * 0.010) },
    { type: contentCatalog.locationTypes.find((item) => item.id === 'core:secret_realm'), count: Math.round(config.worldStructure.areaUnits * 0.004) },
  ];
  for (const entry of defaults) for (let index = 0; entry.type && index < entry.count; index += 1) add(entry.type.id, random.pick(regions), index + 1, { level: 1 + random.int(0, 4), resourceId: entry.resourceId });

  for (const placement of config.worldContent.placements) {
    const count = placementCount(config, placement.count);
    for (let index = 0; index < count; index += 1) {
      const resourceId = placement.resourceWeights ? sampleDistribution(placement.resourceWeights, random) : undefined;
      add(placement.locationTypeId, random.pick(regions), index + 1, {
        id: `${placement.id}_${(index + 1).toString().padStart(4, '0')}`,
        level: Math.max(1, Math.round(placement.level ? sampleDistribution(placement.level, random) : 1)),
        hidden: random.chance(placement.hiddenRatio ?? 0), resourceId,
      });
    }
  }
  for (const explicit of config.explicitObjects.filter((item): item is ExplicitContentObjectSpec => item.kind === 'location')) {
    const region = regions.find((item) => item.id === explicit.regionId) ?? random.pick(regions);
    add(explicit.locationTypeId, region, locations.length + 1, { id: explicit.id, sourceObjectId: explicit.id, name: explicit.name, level: explicit.level });
  }
  if (herbId) for (const town of locations.filter((item) => item.category === 'settlement')) town.inventory[herbId] = Math.round(town.population / 1_000);
  return locations;
}

function legacyGoal(goalId: string): CultivatorState['goal'] {
  if (goalId === 'core:wealth') return 'wealth';
  if (goalId === 'core:safety') return 'safety';
  if (goalId === 'core:influence') return 'influence';
  return 'advance';
}

export function createCultivator(
  id: number, regions: readonly RegionState[], locations: readonly LocationState[], factions: readonly FactionState[], realms: readonly RegisteredRealm[],
  streams: RandomStreams, config: ResolvedWorldConfig, novice = false, blueprint?: ExplicitCultivatorSpec, traits: readonly RegisteredCultivatorTrait[] = [],
): CultivatorState {
  const random = streams.get('cultivator-generation');
  const family = random.pick(FAMILY_NAMES);
  const given = `${random.pick(GIVEN_NAMES)}${random.chance(0.42) ? random.pick(SECOND_NAMES) : ''}`;
  const realmId = blueprint?.realmId ?? (novice ? realms[0]?.id : sampleDistribution(config.cultivators.realmWeights, random));
  const realm = Math.max(0, realms.findIndex((item) => item.id === realmId));
  const ageYears = blueprint?.ageYears ?? (novice ? random.int(12, 19) : Math.round(sampleDistribution(config.cultivators.age, random)));
  const realmPreferences = config.cultivators.regionPreferences.filter((item) => item.realmId === realmId);
  const preferredRegions = regions.map((region) => ({
    region, weight: realmPreferences.reduce((sum, preference) => sum + (preference.terrainIds.includes(region.terrainId) ? preference.weight : 0), 0),
  }));
  const preferredTotal = preferredRegions.reduce((sum, item) => sum + item.weight, 0);
  let preferredCursor = random.nextFloat() * preferredTotal;
  const preferredRegion = preferredTotal > 0 ? preferredRegions.find((item) => ((preferredCursor -= item.weight) <= 0))?.region : undefined;
  const region = regions.find((item) => item.id === blueprint?.regionId) ?? preferredRegion ?? random.pick(regions);
  const organizations = factions.filter((faction) => faction.governance !== 'independent');
  const requestedFaction = factions.find((item) => item.id === blueprint?.factionId || item.name === blueprint?.factionId);
  const memberTarget = organizations.reduce((sum, item) => sum + Math.max(1, item.members), 0);
  let cursor = random.nextFloat() * memberTarget;
  const weightedFaction = organizations.find((item) => ((cursor -= Math.max(1, item.members)) <= 0)) ?? organizations.at(-1);
  const faction = requestedFaction?.name ?? (random.chance(config.cultivators.independentRatio) || !weightedFaction ? ROGUE_FACTION : weightedFaction.name);
  const aptitude = blueprint?.aptitude ?? Math.round(sampleDistribution(config.cultivators.aptitude, random));
  const injury = Math.round(sampleDistribution(config.cultivators.initialInjury, random));
  const naturalLifespanYears = random.int(78, 111) + (realms[realm]?.lifespanBonusYears ?? 0);
  const baseLifespanYears = naturalLifespanYears - (realms[realm]?.lifespanBonusYears ?? 0);
  const techniqueId = blueprint?.techniqueId ?? sampleDistribution(config.cultivators.initialTechniques, random);
  const itemId = blueprint?.itemId ?? sampleDistribution(config.cultivators.initialItems, random);
  const spiritStones = blueprint?.spiritStones ?? Math.round(sampleDistribution(config.cultivators.initialSpiritStones, random)) * (realm + 1);
  const goalId = sampleDistribution(config.cultivators.goalWeights, random);
  const decisionProfileId = sampleDistribution(config.cultivators.decisionProfileWeights, random);
  return {
    id, sourceObjectId: blueprint?.id, name: blueprint?.name ?? `${family}${given}`,
    raceId: blueprint?.raceId ?? sampleDistribution(config.population.races, random),
    spiritRootId: blueprint?.spiritRootId ?? sampleDistribution(config.cultivators.spiritRoots, random),
    constitutionIds: [...new Set(blueprint?.constitutionIds ?? [blueprint?.constitutionId ?? sampleDistribution(config.cultivators.constitutions, random)])].sort(),
    personalityTagId: blueprint?.personalityTagId ?? sampleDistribution(config.cultivators.personalityTags, random),
    genderId: blueprint?.genderId ?? sampleDistribution(config.cultivators.genders, random), familyMemberId: `member-${id}`,
    techniques: [{ techniqueId, mastery: 100, acquiredAt: { year: config.chronology.initialYear, month: config.chronology.initialMonth }, inherited: false }], mainTechniqueId: techniqueId,
    spellId: blueprint?.spellId ?? sampleDistribution(config.cultivators.initialSpells, random),
    items: [{ itemId, quantity: 1, acquiredAt: { year: config.chronology.initialYear, month: config.chronology.initialMonth } }], equippedItemId: itemId,
    realm, progress: random.int(0, 920), breakthroughPreparation: random.int(0, 46),
    aptitude, ageMonths: ageYears * 12 + random.int(0, 12), lifespanMonths: Math.max(naturalLifespanYears, ageYears + 1) * 12, baseLifespanMonths: Math.max(baseLifespanYears, ageYears + 1) * 12,
    position: { kind: 'location', locationId: random.pick(locations.filter((item) => item.regionId === region.id && item.visibility === 'public')).id },
    faction, alive: true, focus: false, health: Math.max(1, random.int(82, 101) - injury), injury,
    assets: { [config.worldContent.primaryCurrencyId]: spiritStones, 'core:spirit_herb': random.int(0, 8), 'core:spirit_ore': random.int(0, 5) },
    influence: random.int(1, 30) + realm * 8, goal: legacyGoal(goalId),
    goalId, decisionProfileId, activePlannerUntilMonth: 0, currentAction: 'cultivate',
    actionMonths: random.int(0, 4), actionReason: '初始修行安排', experiences: [],
    renown: 0, infamy: 0, combatPolicy: { posture: 'restrained', retreatHealthThreshold: 35 },
  };
}

function initializeFactionLeadership(factions: FactionState[], cultivators: CultivatorState[], config: ResolvedWorldConfig): WorldRelation[] {
  const relations: WorldRelation[] = [];
  for (const faction of factions) {
    const members = cultivators.filter((cultivator) => cultivator.faction === faction.name && cultivator.alive);
    faction.members = members.length;
    if (faction.governance !== 'independent') {
      const leaderComparator = config.factions.leaderSelection === 'influence'
        ? (left: CultivatorState, right: CultivatorState) => right.influence - left.influence || right.realm - left.realm || left.id - right.id
        : config.factions.leaderSelection === 'realm-aptitude'
          ? (left: CultivatorState, right: CultivatorState) => right.realm - left.realm || right.aptitude - left.aptitude || left.id - right.id
          : (left: CultivatorState, right: CultivatorState) => right.realm - left.realm || right.influence - left.influence || left.id - right.id;
      faction.leaderId = [...members].sort(leaderComparator)[0]?.id;
      const ranked = [...members].sort((left, right) => right.realm - left.realm || right.aptitude - left.aptitude || left.id - right.id);
      const pairCount = Math.min(Math.floor(ranked.length / 2), Math.round(ranked.length * config.cultivators.masterDiscipleDensity));
      for (let index = 0; index < pairCount; index += 1) {
        const master = ranked[index]!;
        const disciple = ranked[ranked.length - index - 1]!;
        relations.push({ id: 'master:' + master.id + ':' + disciple.id, kind: 'master', fromId: master.id, toId: disciple.id, strength: 70, createdAt: { year: 1, month: 1 } });
        relations.push({ id: 'disciple:' + disciple.id + ':' + master.id, kind: 'disciple', fromId: disciple.id, toId: master.id, strength: 70, createdAt: { year: 1, month: 1 } });
      }
      if (ranked[1] && ranked[2]) relations.push({ id: 'peer:' + ranked[1].id + ':' + ranked[2].id, kind: 'peer', fromId: ranked[1].id, toId: ranked[2].id, strength: 45, createdAt: { year: 1, month: 1 } });
    }
    for (const member of members) {
      relations.push({ id: `faction:${faction.id}:${member.id}`, kind: 'faction', fromId: member.id, toId: faction.id, strength: 100, createdAt: { year: 1, month: 1 } });
    }
  }
  const leaders = factions.map((faction) => faction.leaderId).filter((id): id is number => id !== undefined);
  const pairs = leaders.flatMap((left, index) => leaders.slice(index + 1).map((right) => [left, right] as const));
  const allyCount = Math.min(pairs.length, Math.ceil(pairs.length * config.factions.diplomacy.allyRatio));
  const enemyCount = Math.min(pairs.length - allyCount, Math.ceil(pairs.length * (config.factions.diplomacy.enemyRatio + config.factions.diplomacy.competitiveRatio)));
  for (const [left, right] of pairs.slice(0, allyCount)) relations.push({ id: 'ally:' + left + ':' + right, kind: 'ally', fromId: left, toId: right, strength: 55, createdAt: { year: 1, month: 1 } });
  if (enemyCount > 0) for (const [left, right] of pairs.slice(-enemyCount)) relations.push({ id: 'enemy:' + left + ':' + right, kind: 'enemy', fromId: left, toId: right, strength: 60, createdAt: { year: 1, month: 1 } });
  return relations;
}

function initializeFamilies(cultivators: CultivatorState[], config: ResolvedWorldConfig): { families: FamilyState[]; members: FamilyMemberState[] } {
  const families: FamilyState[] = []; const members: FamilyMemberState[] = []; const grouped = new Map<string, CultivatorState[]>();
  for (const actor of cultivators) { const locationId = actor.position.kind === 'location' ? actor.position.locationId : ''; const key = `${actor.name.slice(0, 1)}:${locationId}`; const bucket = grouped.get(key) ?? []; bucket.push(actor); grouped.set(key, bucket); }
  let familyNumber = 1;
  for (const actors of [...grouped.values()].sort((left, right) => left[0]!.id - right[0]!.id)) for (let offset = 0; offset < actors.length; offset += 4) {
    const group = actors.slice(offset, offset + 4); const id = `family-${familyNumber++}`; const locationId = group[0]!.position.kind === 'location' ? group[0]!.position.locationId : '';
    const familyMembers = group.map((actor) => { actor.familyMemberId = `member-${actor.id}`; return { id: actor.familyMemberId, familyId: id, name: actor.name, genderId: actor.genderId, raceId: actor.raceId, spiritRootId: actor.spiritRootId, constitutionIds: [...actor.constitutionIds], potentialAptitude: actor.aptitude, birthDate: { year: config.chronology.initialYear - Math.floor(actor.ageMonths / 12), month: config.chronology.initialMonth }, locationId, parentIds: [], cultivatorId: actor.id, familyLoyalty: 70 }; });
    members.push(...familyMembers); const head = [...group].sort((left, right) => right.realm - left.realm || right.influence - left.influence || left.id - right.id)[0]!; const prestige = Math.min(100, head.realm * 12 + Math.round(group.reduce((sum, item) => sum + item.influence, 0) / 20));
    families.push({ id, name: `${head.name.slice(0, 1)}氏`, surname: head.name.slice(0, 1), headMemberId: head.familyMemberId, homeLocationId: locationId, memberIds: familyMembers.map((item) => item.id), prestige, peakPrestige: prestige, foundedAt: { year: config.chronology.initialYear, month: config.chronology.initialMonth } });
  }
  return { families, members };
}

function populationComposition(distribution: ResolvedWorldConfig['population']['races'], total: number) {
  if (distribution.kind === 'constant') return [{ contentId: distribution.value, count: total }];
  if (distribution.kind === 'range') return [];
  let assigned = 0;
  return distribution.entries.map((entry, index) => {
    const count = index === distribution.entries.length - 1 ? total - assigned : Math.round(total * entry.weight);
    assigned += count;
    return { contentId: entry.value, count };
  });
}

export function createWorldState(config: ResolvedWorldConfig, streams: RandomStreams, contentCatalog: ContentCatalog): WorldState {
  const factions = createFactions(config, contentCatalog, streams);
  const regions = createRegions(config, factions, contentCatalog, streams);
  const locations = createLocations(config, regions, factions, contentCatalog, streams);
  for (const region of regions) {
    const local = locations.filter((item) => item.regionId === region.id);
    region.population = local.reduce((sum, item) => sum + item.population, 0);
    region.marketActivity = Math.round(local.reduce((sum, item) => sum + item.marketActivity, 0) / Math.max(1, local.length));
    region.resources = local.reduce<ResourceStock>((stock, item) => {
      for (const [resourceId, amount] of Object.entries(item.inventory)) stock[resourceId] = (stock[resourceId] ?? 0) + amount;
      return stock;
    }, {});
    region.resourceReserves = local.reduce<ResourceStock>((stock, item) => {
      for (const node of item.resourceNodes) stock[node.resourceId] = (stock[node.resourceId] ?? 0) + node.reserve;
      return stock;
    }, {});
  }
  const domains = config.worldStructure.domains;
  const continents: ContinentState[] = domains.map((domain, index) => ({
    id: domain.id, name: index === 0 ? config.metadata.name : `大陆${index + 1}`, domainType: domain.type,
    areaUnits: domain.areaUnits, regionIds: regions.filter((item) => item.continentId === domain.id).map((item) => item.id),
  }));
  const explicitCultivators = config.explicitObjects.filter((item) => item.kind === 'cultivator');
  const cultivators = Array.from({ length: config.cultivators.count }, (_, index) =>
    createCultivator(index + 1, regions, locations, factions, contentCatalog.realms, streams, config, false, explicitCultivators[index], contentCatalog.cultivatorTraits),
  );
  const familyInitialization = initializeFamilies(cultivators, config);
  const relations = initializeFactionLeadership(factions, cultivators, config).map((relation) => ({
    ...relation, createdAt: { year: config.chronology.initialYear, month: config.chronology.initialMonth },
  }));
  const ruleLabels: Record<string, { name: string; scope: string; trigger: string }> = {
    'core:regional-economy': { name: '区域资源循环', scope: '区域', trigger: '每月' },
    'core:mortal-cycle': { name: '凡俗生息', scope: '全局', trigger: '每年' },
    'core:breakthrough': { name: '境界突破', scope: '修士', trigger: '修为圆满' },
    'core:command-validation': { name: '命令合法性', scope: '全局', trigger: '命令提交' },
  };
  const rules = config.initialRules.map((rule) => ({ id: rule.id, ...(ruleLabels[rule.id] ?? { name: rule.name ?? rule.id, scope: '扩展', trigger: '由积木规则定义' }), enabled: rule.enabled, hitCount: 0 }));
  const worldRules: RuleRuntimeState[] = config.initialRules.map((rule) => ({
    definition: {
      id: rule.id, name: rule.name ?? ruleLabels[rule.id]?.name ?? rule.id, description: rule.description,
      enabled: rule.enabled, priority: rule.priority ?? 0,
      scope: rule.scope ?? (rule.id === 'core:regional-economy' ? 'region' : 'global'),
      trigger: rule.trigger ?? (rule.id === 'core:mortal-cycle' ? { kind: 'time', phase: 'year-start', intervalMonths: 12 } : { kind: 'time', phase: 'month-end', intervalMonths: 1 }),
      conditions: rule.conditions ?? [], effects: rule.effects ?? [], cooldownMonths: rule.cooldownMonths ?? 0,
      maxFiringsPerPeriod: rule.maxFiringsPerPeriod ?? 64, builtin: rule.builtin ?? rule.id,
    },
    hitCount: 0, periodMonth: 0, periodHits: 0,
  }));
  const populationCompositionState = {
    races: populationComposition(config.population.races, config.population.total),
    occupations: populationComposition(config.population.occupations, config.population.total),
    socialClasses: populationComposition(config.population.socialClasses, config.population.total),
  };
  const eligibleOpportunityLocations = locations.filter((place) => contentCatalog.opportunityTypes.some((type) => type.locationTypeIds.includes(place.typeId) && place.level >= type.minimumLevel));
  const initialOpportunityCount = Math.min(eligibleOpportunityLocations.length, Math.max(1, Math.round(config.worldStructure.areaUnits * config.worldContent.initialOpportunityDensity)));
  const opportunities = eligibleOpportunityLocations.slice().sort((a, b) => a.id.localeCompare(b.id)).slice(0, initialOpportunityCount).map((place, index) => {
    const type = contentCatalog.opportunityTypes.filter((candidate) => candidate.locationTypeIds.includes(place.typeId) && place.level >= candidate.minimumLevel).sort((a, b) => b.spawnWeight - a.spawnWeight || a.id.localeCompare(b.id))[index % Math.max(1, contentCatalog.opportunityTypes.length)] ?? contentCatalog.opportunityTypes[0]!;
    return { id: `opportunity-${index + 1}`, typeId: type.id, locationId: place.id, regionId: place.regionId, status: 'hidden' as const, createdAt: { year: config.chronology.initialYear, month: config.chronology.initialMonth }, expiresAt: { year: config.chronology.initialYear + Math.ceil(type.durationMonths / 12), month: config.chronology.initialMonth }, discoveryDifficulty: type.discoveryDifficulty, requirements: { minimumRealmRank: type.requirements?.minimumRealmRank ?? 0, traitIds: type.requirements?.traitIds ?? [], resources: type.requirements?.resources ?? {}, minimumTeamSize: type.requirements?.minimumTeamSize ?? 1 }, stages: type.stageIds.map((stageId) => { const stage = contentCatalog.opportunityStages.find((item) => item.id === stageId)!; return { stageId, progressRequired: stage?.progressRequired ?? 100, progress: 0, completed: false }; }), currentStage: 0, progress: 0, capacity: type.capacity, rewardPool: { resources: { ...(type.rewards.resources ?? {}) }, techniqueIds: [...(type.rewards.techniqueIds ?? [])], cultivationProgress: type.rewards.cultivationProgress ?? 0, breakthroughPreparation: type.rewards.breakthroughPreparation ?? 0, resourceNodeResourceId: type.rewards.resourceNodeResourceId, resourceNodeCapacity: type.rewards.resourceNodeCapacity ?? 0 }, participantIds: [], teamIds: [], contestedBy: [] };
  });
  return {
    config, content: contentCatalog.snapshot(), contentSnapshotHash: contentCatalog.hash, year: config.chronology.initialYear,
    month: config.chronology.initialMonth, elapsedMonths: 0, mortalPopulation: config.population.total, populationComposition: populationCompositionState,
    continents, regions, locations, journeys: [], locationKnowledge: [], factions,
    cultivators, families: familyInitialization.families, familyMembers: familyInitialization.members, partnerships: [], pregnancies: [], relations, plans: [], courtships: [], betrothals: [], debts: [], opportunities, opportunityKnowledge: [], expeditionTeams: [], combats: [], environmentalEvents: [], reputationKnowledge: [], interventions: [], privateAssets: [], calculationLock: false, statisticsHistory: [{
      year: config.chronology.initialYear, month: config.chronology.initialMonth, elapsedMonths: 0,
      realmCounts: Object.fromEntries(contentCatalog.realms.map((realm, rank) => [realm.id, cultivators.filter((item) => item.alive && item.realm === rank).length])),
      metrics: {
        mortalPopulation: config.population.total, livingCultivators: cultivators.filter((item) => item.alive).length,
        averageAura: regions.reduce((sum, item) => sum + item.aura, 0) / Math.max(1, regions.length),
        averageDanger: regions.reduce((sum, item) => sum + item.danger, 0) / Math.max(1, regions.length),
        averageProsperity: regions.reduce((sum, item) => sum + item.prosperity, 0) / Math.max(1, regions.length),
        circulatingCurrency: locations.reduce((sum, item) => sum + (item.inventory[config.worldContent.primaryCurrencyId] ?? 0), 0),
        factionCurrency: factions.reduce((sum, item) => sum + (item.inventory[config.worldContent.primaryCurrencyId] ?? 0), 0),
        activeFactions: factions.filter((item) => item.members > 0).length, activeCombats: 0, activeOpportunities: opportunities.length,
      },
    }], pendingCommands: [],
    facts: [{
      id: 1, year: config.chronology.initialYear, month: config.chronology.initialMonth, kind: 'world', category: 'important', importance: 3,
      title: '天地初定', detail: `${config.metadata.name}完成生成，众生开始自行演化。`, participantIds: [], factionIds: [], familyIds: [],
      sourceCommandId: 'system:world-generation', reason: '世界创建完成', changes: [],
      chronicle: { scope: 'world', titleKey: 'world.created', descriptionKey: 'world.created.detail', data: { worldName: config.metadata.name } },
    }],
    rules, worldRules: { rules: worldRules, hitLogs: [], nextExecutionId: 1, totalHits: 0, effectsThisMonth: 0, effectBudgetMonth: 256 },
    nextCultivatorId: config.cultivators.count + 1, nextCommandId: 1, nextFactId: 2, nextJourneyId: 1, nextFamilyId: familyInitialization.families.length + 1, nextFamilyMemberId: config.cultivators.count + 1, nextPartnershipId: 1, nextPregnancyId: 1, nextPlanId: 1, nextCourtshipId: 1, nextBetrothalId: 1, nextDebtId: 1, nextOpportunityId: opportunities.length + 1, nextExpeditionTeamId: 1, nextCombatId: 1, nextEnvironmentalEventId: 1, nextInterventionId: 1, nextPrivateAssetId: 1, nextLocationId: locations.length + 1,
    settlement: { lastEconomyMonth: 0, lastFactionMonth: 0, lastCultivatorMonth: 0, unarchivedOrdinaryFacts: 0, archivedFactCounts: {} },
  };
}
