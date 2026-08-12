import { describe, expect, it } from 'vitest';
import { WorldEngine } from './engine';

const TEST_CONFIG = { metadata: { name: '测试玄洲' }, randomness: { masterSeed: 42 }, cultivators: { count: { kind: 'absolute' as const, value: 100 } }, population: { total: { kind: 'absolute' as const, value: 200_000 }, settlements: { kind: 'absolute' as const, value: 10 } } };

describe('location system contracts', () => {
  it('retains recent experiences for everyone, old important experiences for ordinary cultivators, and all experiences for focused cultivators', () => {
    const source = new WorldEngine(TEST_CONFIG);
    const actor = source.exportWorld().state.cultivators[0]!;
    expect(source.submitCommand({ kind: 'cultivate', source: 'player', actorId: actor.id, reason: '经历保留测试' }).accepted).toBe(true);
    expect(source.exportWorld().state.cultivators.find((item) => item.id === actor.id)!.experiences.some((fact) => fact.importance === 1)).toBe(true);

    const seed = source.exportWorld();
    seed.state.year = 10;
    seed.state.month = 1;
    const ordinary = seed.state.cultivators.find((item) => item.id === actor.id)!.experiences[0]!;
    ordinary.year = 7;
    ordinary.month = 12;
    const important = { ...structuredClone(ordinary), id: seed.state.nextFactId, importance: 2 as const, title: '远期重要经历' };
    seed.state.nextFactId += 1;
    seed.state.facts.push(important);
    seed.state.cultivators.find((item) => item.id === actor.id)!.experiences.push(important);

    const ordinaryEngine = new WorldEngine({}, structuredClone(seed));
    ordinaryEngine.submitCommand({ kind: 'advance-time', source: 'system' });
    const ordinaryHistory = ordinaryEngine.exportWorld().state.cultivators.find((item) => item.id === actor.id)!.experiences;
    expect(ordinaryHistory.map((fact) => fact.title)).toContain('远期重要经历');
    expect(ordinaryHistory.some((fact) => fact.importance === 1)).toBe(false);

    const focusedSeed = structuredClone(seed);
    focusedSeed.state.cultivators.find((item) => item.id === actor.id)!.focus = true;
    const focusedEngine = new WorldEngine({}, focusedSeed);
    focusedEngine.submitCommand({ kind: 'advance-time', source: 'system' });
    expect(focusedEngine.exportWorld().state.cultivators.find((item) => item.id === actor.id)!.experiences.some((fact) => fact.importance === 1)).toBe(true);
  });

  it('generates deterministic locations and aggregates regions from them', () => {
    const left = new WorldEngine(TEST_CONFIG); const right = new WorldEngine(TEST_CONFIG);
    expect(left.exportWorld().state.locations).toEqual(right.exportWorld().state.locations);
    left.advanceMonths(1);
    for (const region of left.snapshot().regions) left.submitCommand({ kind: 'region-aggregate', source: 'system', regionId: region.id });
    const state = left.exportWorld().state;
    for (const region of state.regions) {
      const local = state.locations.filter((item) => item.regionId === region.id);
      expect(region.population).toBe(local.reduce((sum, item) => sum + item.population, 0));
      for (const resourceId of Object.keys(region.resources)) expect(region.resources[resourceId]).toBe(local.reduce((sum, item) => sum + (item.inventory[resourceId] ?? 0), 0));
    }
  });

  it('records hits when builtin rules actually execute', () => {
    const engine = new WorldEngine(TEST_CONFIG);
    engine.advanceMonths(1);
    const snapshot = engine.snapshot();
    const rules = snapshot.ruleDefinitions;
    expect(rules.find((item) => item.definition.id === 'core:regional-economy')?.hitCount).toBe(1);
    expect(rules.find((item) => item.definition.id === 'core:command-validation')?.hitCount).toBeGreaterThan(0);
    expect(snapshot.ruleHitLogs.some((item) => item.ruleId === 'core:regional-economy')).toBe(true);
    expect(snapshot.ruleHitLogs.some((item) => item.ruleId === 'core:command-validation')).toBe(true);
  });

  it('resolves lethal combat through the shared death command', () => {
    const seed = new WorldEngine(TEST_CONFIG).exportWorld();
    const attacker = seed.state.cultivators[0]!; const target = seed.state.cultivators[1]!;
    const locationId = attacker.position.kind === 'location' ? attacker.position.locationId : seed.state.locations[0]!.id;
    attacker.position = { kind: 'location', locationId }; target.position = { kind: 'location', locationId };
    attacker.realm = 4; attacker.aptitude = 99; attacker.health = 100; attacker.injury = 0; attacker.ageMonths = 20 * 12; attacker.lifespanMonths = 200 * 12;
    target.realm = 0; target.aptitude = 24; target.health = 30; target.injury = 0; target.ageMonths = 20 * 12; target.lifespanMonths = 200 * 12;
    const engine = new WorldEngine({}, seed);
    expect(engine.submitCommand({ kind: 'combat', source: 'cultivator', actorId: attacker.id, targetId: target.id, intent: 'lethal', cause: '契约测试' }).accepted).toBe(true);
    engine.advanceMonths(1);
    const state = engine.exportWorld().state;
    expect(state.cultivators.find((item) => item.id === target.id)?.alive).toBe(false);
    expect(state.facts.some((item) => item.kind === 'death' && item.actorId === target.id && item.detail.includes('战斗'))).toBe(true);
  });

  it('lets maximum social pressure produce lethal daily conflicts', () => {
    const seed = new WorldEngine({ ...TEST_CONFIG, socialDynamics: { overallDanger: 100, socialDarwinismProbability: 1, profitLethalIntentProbability: 1, conflictFrequency: 1, cooperationRate: 0, orderStrength: 0, wealthInequality: 1, resourceCompetition: 1, populationMobility: 0 } }).exportWorld();
    const locationId = seed.state.locations[0]!.id;
    for (const [index, actor] of seed.state.cultivators.entries()) {
      actor.position = { kind: 'location', locationId };
      actor.personalityTagId = index % 2 === 0 ? 'core:ruthless' : 'core:cautious';
      actor.ageMonths = 20 * 12; actor.lifespanMonths = 200 * 12;
      if (index % 2 === 0) { actor.realm = 4; actor.aptitude = 99; actor.assets[seed.state.config.worldContent.primaryCurrencyId] = 0; }
      else { actor.realm = 0; actor.aptitude = 24; actor.assets[seed.state.config.worldContent.primaryCurrencyId] = 10_000; }
    }
    const engine = new WorldEngine({}, seed);
    engine.advanceMonths(4);
    const state = engine.exportWorld().state;
    expect(state.combats.some((item) => item.sides[0].intent === 'lethal')).toBe(true);
    expect(state.facts.some((item) => item.kind === 'death' && item.detail.includes('战斗'))).toBe(true);
  });

  it('creates a multi-month journey and rejects illegal travel without mutation', () => {
    const seed = new WorldEngine(TEST_CONFIG).exportWorld(); const actor = seed.state.cultivators[0]!; const originId = actor.position.kind === 'location' ? actor.position.locationId : '';
    const destination = [...seed.state.locations].filter((item) => item.visibility === 'public' && item.id !== originId).sort((left, right) => Math.hypot(right.x - seed.state.locations.find((item) => item.id === originId)!.x, right.y - seed.state.locations.find((item) => item.id === originId)!.y) - Math.hypot(left.x - seed.state.locations.find((item) => item.id === originId)!.x, left.y - seed.state.locations.find((item) => item.id === originId)!.y))[0]!;
    const engine = new WorldEngine({}, seed); const before = engine.exportWorld(); const invalid = engine.submitCommand({ kind: 'travel', source: 'player', actorId: actor.id, destinationLocationId: originId });
    expect(invalid.accepted).toBe(false); expect(engine.exportWorld()).toEqual(before);
    expect(engine.submitCommand({ kind: 'travel', source: 'player', actorId: actor.id, destinationLocationId: destination.id }).accepted).toBe(true);
    const travelling = engine.exportWorld().state.cultivators.find((item) => item.id === actor.id)!; expect(travelling.position.kind).toBe('journey');
    expect(engine.exportWorld().state.journeys[0]!.remainingMonths).toBeGreaterThanOrEqual(1);
    const originalJourneyId = engine.exportWorld().state.journeys[0]!.id;
    for (let month = 0; month < 24 && engine.exportWorld().state.journeys.some((item) => item.id === originalJourneyId); month += 1) engine.advanceMonths(1);
    const arrived = engine.exportWorld().state.cultivators.find((item) => item.id === actor.id)!; expect(arrived.position).toEqual({ kind: 'location', locationId: destination.id });
  });

  it('records hidden-location knowledge for a cultivator and their current faction', () => {
    const seed = new WorldEngine(TEST_CONFIG).exportWorld(); const actor = seed.state.cultivators.find((item) => item.faction !== '无门散修')!; const origin = seed.state.locations.find((item) => item.id === (actor.position.kind === 'location' ? actor.position.locationId : ''))!; const hidden = seed.state.locations.find((item) => item.regionId === origin.regionId && item.visibility === 'hidden') ?? seed.state.locations.find((item) => item.visibility === 'hidden')!;
    hidden.regionId = origin.regionId; hidden.x = origin.x + 5; hidden.y = origin.y + 5; hidden.discoveryDifficulty = -100; const engine = new WorldEngine({}, seed);
    for (let attempt = 0; attempt < 20 && !engine.exportWorld().state.locationKnowledge.some((item) => item.locationId === hidden.id); attempt += 1) engine.submitCommand({ kind: 'search-location', source: 'player', actorId: actor.id, locationId: origin.id, regionId: origin.regionId });
    const knowledge = engine.exportWorld().state.locationKnowledge.find((item) => item.locationId === hidden.id)!; const group = seed.state.factions.find((item) => item.name === actor.faction)!;
    expect(knowledge.cultivatorIds).toContain(actor.id); expect(knowledge.factionIds).toContain(group.id);
  });

  it('claims a location with generic currency and produces ownership facts', () => {
    const seed = new WorldEngine(TEST_CONFIG).exportWorld(); const group = seed.state.factions.find((item) => item.governance !== 'independent')!; const target = seed.state.locations.find((item) => !item.ownerFactionId && item.visibility === 'public')!; const currency = seed.state.config.worldContent.primaryCurrencyId;
    group.inventory[currency] = 1_000_000; group.members = 1_000; const engine = new WorldEngine({}, seed); const result = engine.submitCommand({ kind: 'faction-claim-location', source: 'player', actorId: group.id, locationId: target.id });
    expect(result.accepted).toBe(true); expect(engine.exportWorld().state.locations.find((item) => item.id === target.id)?.ownerFactionId).toBe(group.id); expect(result.facts[0]).toMatchObject({ kind: 'expansion', locationId: target.id });
  });

  it('continues identically after saving v13 journey, knowledge, families, plans, and inventories', () => {
    const original = new WorldEngine(TEST_CONFIG); original.advanceMonths(36); const saved = original.exportWorld(); expect(saved.schemaVersion).toBe(13); const restored = new WorldEngine({}, saved); original.advanceMonths(48); restored.advanceMonths(48); expect(restored.exportWorld()).toEqual(original.exportWorld());
  });

  it('commits creator batches atomically, supports private assets, and cancels relocation journeys', () => {
    const seed = new WorldEngine(TEST_CONFIG).exportWorld(); const actor = seed.state.cultivators[0]!; const originId = actor.position.kind === 'location' ? actor.position.locationId : seed.state.locations[0]!.id; const destination = seed.state.locations.find((item) => item.visibility === 'public' && item.id !== originId)!;
    const engine = new WorldEngine({}, seed); const currency = seed.state.config.worldContent.primaryCurrencyId; const before = engine.exportWorld();
    const rejected = engine.submitCommand({ kind: 'creator-intervention', source: 'creator', category: 'contract', note: '验证原子回滚', targetRefs: [{ kind: 'cultivator', id: actor.id }], operations: [{ kind: 'creator-grant-resource', targetKind: 'cultivator', targetId: actor.id, resourceId: currency, amount: 50 }, { kind: 'creator-modify-constitutions', actorId: actor.id, constitutionIds: ['missing:constitution'] }] });
    expect(rejected.accepted).toBe(false); expect(engine.exportWorld()).toEqual(before);

    expect(engine.submitCommand({ kind: 'travel', source: 'player', actorId: actor.id, destinationLocationId: destination.id }).accepted).toBe(true);
    const accepted = engine.submitCommand({ kind: 'creator-intervention', source: 'creator', category: 'contract', note: '赐予独有功法并移动角色', targetRefs: [{ kind: 'cultivator', id: actor.id }], operations: [{ kind: 'creator-create-private-asset', asset: { category: 'technique', name: '契约功法', cultivationMultiplier: 1.3, breakthroughMultiplier: 1.2, auraEfficiency: 1, compatibleSpiritRootIds: [], minimumRealmRank: 0, inheritable: true } }, { kind: 'creator-grant-private-asset', actorId: actor.id, privateAssetId: '$created:0', equip: true }, { kind: 'creator-relocate-cultivator', actorId: actor.id, destinationLocationId: destination.id }] });
    expect(accepted.accepted, accepted.reason).toBe(true); const state = engine.exportWorld().state; const updated = state.cultivators.find((item) => item.id === actor.id)!;
    expect(state.privateAssets).toHaveLength(1); expect(updated.techniques.some((item) => item.techniqueId === state.privateAssets[0]!.id)).toBe(true); expect(updated.position).toEqual({ kind: 'location', locationId: destination.id }); expect(state.journeys.some((item) => item.cultivatorId === actor.id)).toBe(false); expect(state.interventions).toHaveLength(1);
  });

  it('merges only the weaker spouse when family strength gap is below the threshold', () => {
    const seed = new WorldEngine(TEST_CONFIG).exportWorld(); const left = seed.state.cultivators[0]!; const right = seed.state.cultivators.find((item) => item.familyMemberId !== left.familyMemberId && seed.state.familyMembers.find((member) => member.id === item.familyMemberId)?.familyId !== seed.state.familyMembers.find((member) => member.id === left.familyMemberId)?.familyId)!;
    const leftMember = seed.state.familyMembers.find((item) => item.id === left.familyMemberId)!; const rightMember = seed.state.familyMembers.find((item) => item.id === right.familyMemberId)!; const leftFamily = seed.state.families.find((item) => item.id === leftMember.familyId)!; const rightFamily = seed.state.families.find((item) => item.id === rightMember.familyId)!; const locationId = seed.state.locations[0]!.id;
    left.position = { kind: 'location', locationId }; right.position = { kind: 'location', locationId }; left.ageMonths = right.ageMonths = 25 * 12; left.realm = right.realm = 0; left.influence = right.influence = 0; left.aptitude = right.aptitude = 50; leftFamily.prestige = rightFamily.prestige = 20; leftFamily.headMemberId = leftMember.id; rightFamily.headMemberId = rightMember.id; const leftRelative = { ...structuredClone(leftMember), id: 'contract-left-relative', name: '左族亲属', cultivatorId: undefined, parentIds: [] }; const rightRelative = { ...structuredClone(rightMember), id: 'contract-right-relative', name: '右族亲属', cultivatorId: undefined, parentIds: [] }; seed.state.familyMembers.push(leftRelative, rightRelative); leftFamily.memberIds.push(leftRelative.id); rightFamily.memberIds.push(rightRelative.id);
    seed.state.config = structuredClone(seed.state.config) as any; (seed.state.config.cultivators as any).familyAbsorptionStrengthGap = 60; const engine = new WorldEngine({}, seed); const result = engine.submitCommand({ kind: 'form-partnership', source: 'cultivator', actorId: left.id, targetId: right.id });
    expect(result.accepted).toBe(true); const state = engine.exportWorld().state; const destinationId = state.familyMembers.find((item) => item.id === leftMember.id)!.familyId; expect(state.familyMembers.filter((item) => [leftFamily.id, rightFamily.id].includes(item.familyId) && item.familyId === destinationId).length).toBeGreaterThanOrEqual(1); expect(state.families.find((item) => item.id !== destinationId && [leftFamily.id, rightFamily.id].includes(item.id))!.memberIds.length).toBeGreaterThan(0);
  });

  it('keeps the weaker genealogy as a branch family when the strength gap reaches the threshold', () => {
    const seed = new WorldEngine(TEST_CONFIG).exportWorld(); const left = seed.state.cultivators[0]!; const leftMember = seed.state.familyMembers.find((item) => item.id === left.familyMemberId)!; const leftFamily = seed.state.families.find((item) => item.id === leftMember.familyId)!; const right = seed.state.cultivators.find((item) => seed.state.familyMembers.find((member) => member.id === item.familyMemberId)?.familyId !== leftFamily.id)!; const rightMember = seed.state.familyMembers.find((item) => item.id === right.familyMemberId)!; const rightFamily = seed.state.families.find((item) => item.id === rightMember.familyId)!; const weakerMemberIds = [...rightFamily.memberIds]; const locationId = seed.state.locations[0]!.id;
    left.position = { kind: 'location', locationId }; right.position = { kind: 'location', locationId }; left.ageMonths = right.ageMonths = 25 * 12; left.realm = 5; left.influence = 1000; leftFamily.prestige = 100; leftFamily.headMemberId = leftMember.id; right.realm = 0; right.influence = 0; rightFamily.prestige = 0; rightFamily.headMemberId = rightMember.id;
    seed.state.config = structuredClone(seed.state.config) as any; (seed.state.config.cultivators as any).familyAbsorptionStrengthGap = 60; const engine = new WorldEngine({}, seed); expect(engine.submitCommand({ kind: 'form-partnership', source: 'cultivator', actorId: left.id, targetId: right.id }).accepted).toBe(true); const state = engine.exportWorld().state;
    expect(state.familyMembers.find((item) => item.id === rightMember.id)?.familyId).toBe(leftFamily.id);
    expect(weakerMemberIds.filter((id) => id !== rightMember.id).every((id) => state.familyMembers.find((item) => item.id === id)?.familyId === rightFamily.id)).toBe(true);
    expect(state.families.find((item) => item.id === rightFamily.id)).toMatchObject({ memberIds: weakerMemberIds.filter((id) => id !== rightMember.id), parentFamilyId: leftFamily.id });
  });

  it('advances mature courtship through partnership, conception, and birth', () => {
    const source = new WorldEngine({ ...TEST_CONFIG, cultivators: { ...TEST_CONFIG.cultivators, annualPartnershipChance: 1, annualConceptionChance: 1 } });
    const seed = source.exportWorld();
    const left = seed.state.cultivators.find((item) => seed.state.content.genders.find((gender) => gender.id === item.genderId)?.canGestate)!;
    const right = seed.state.cultivators.find((item) => item.id !== left.id && seed.state.content.genders.find((gender) => gender.id === item.genderId)?.canImpregnate)!;
    const locationId = left.position.kind === 'location' ? left.position.locationId : seed.state.locations[0]!.id;
    left.position = { kind: 'location', locationId }; right.position = { kind: 'location', locationId };
    left.ageMonths = 25 * 12; right.ageMonths = 25 * 12;
    seed.state.year = 2; seed.state.month = 12; seed.state.elapsedMonths = 23;
    seed.state.relations.push({ id: `relation:${Math.min(left.id, right.id)}:${Math.max(left.id, right.id)}`, leftId: Math.min(left.id, right.id), rightId: Math.max(left.id, right.id), leftToRight: 70, rightToLeft: 70, labels: ['ally'], createdAt: { year: 1, month: 1 }, lastChangedAt: { year: 2, month: 1 }, lastReason: '契约测试', positiveInteractionCount: 3 });
    seed.state.courtships.push({ id: 'courtship-contract', leftId: left.id, rightId: right.id, startedAt: { year: 1, month: 1 }, positiveInteractionCount: 3, lastInteractionAt: { year: 2, month: 1 }, status: 'active' });
    seed.state.nextCourtshipId += 1;

    const engine = new WorldEngine({}, seed);
    engine.advanceMonths(1);
    let state = engine.exportWorld().state;
    expect(state.partnerships.some((item) => [item.leftMemberId, item.rightMemberId].includes(left.familyMemberId) && [item.leftMemberId, item.rightMemberId].includes(right.familyMemberId))).toBe(true);
    expect(state.pregnancies.length).toBeGreaterThan(0);

    const membersBeforeBirth = state.familyMembers.length;
    engine.advanceMonths(state.config.cultivators.pregnancyMonths);
    state = engine.exportWorld().state;
    expect(state.familyMembers.length).toBeGreaterThan(membersBeforeBirth);
    expect(state.facts.some((item) => item.kind === 'birth')).toBe(true);
  });

  it('lets family heads arrange, approve, and complete a partnership', () => {
    const source = new WorldEngine({ ...TEST_CONFIG, cultivators: { ...TEST_CONFIG.cultivators, annualPartnershipChance: 1, annualConceptionChance: 0 } });
    const seed = source.exportWorld();
    const left = seed.state.cultivators.find((item) => seed.state.content.genders.find((gender) => gender.id === item.genderId)?.canGestate)!;
    const leftFamily = seed.state.families.find((family) => family.memberIds.includes(left.familyMemberId))!;
    const right = seed.state.cultivators.find((item) => item.id !== left.id && seed.state.content.genders.find((gender) => gender.id === item.genderId)?.canImpregnate && !leftFamily.memberIds.includes(item.familyMemberId))!;
    const rightFamily = seed.state.families.find((family) => family.memberIds.includes(right.familyMemberId))!;
    const locationId = seed.state.locations[0]!.id;
    for (const actor of seed.state.cultivators) actor.alive = actor.id === left.id || actor.id === right.id;
    left.position = { kind: 'location', locationId }; right.position = { kind: 'location', locationId };
    left.ageMonths = 25 * 12; right.ageMonths = 25 * 12; left.realm = 0; right.realm = 0; left.influence = 0; right.influence = 0; right.goalId = left.goalId;
    leftFamily.headMemberId = left.familyMemberId; rightFamily.headMemberId = right.familyMemberId;
    leftFamily.prestige = 100; rightFamily.prestige = 100;
    seed.state.year = 1; seed.state.month = 12; seed.state.elapsedMonths = 11;

    const engine = new WorldEngine({}, seed);
    engine.advanceMonths(1);
    const state = engine.exportWorld().state;
    expect(state.facts.some((item) => item.kind === 'marriage' && item.title.includes('安排婚配'))).toBe(true);
    expect(state.partnerships.some((item) => [item.leftMemberId, item.rightMemberId].includes(left.familyMemberId) && [item.leftMemberId, item.rightMemberId].includes(right.familyMemberId))).toBe(true);
  });

  it('produces partnerships and descendants with the default family probabilities', () => {
    const engine = new WorldEngine(TEST_CONFIG);
    const initialMembers = engine.exportWorld().state.familyMembers.length;
    engine.advanceMonths(30 * 12);
    const state = engine.exportWorld().state;
    expect(state.partnerships.length).toBeGreaterThan(0);
    expect(state.familyMembers.length).toBeGreaterThan(initialMembers);
  }, 20_000);

  it('keeps a small family world structurally valid for 300 years', () => {
    const engine = new WorldEngine({ ...TEST_CONFIG, cultivators: { count: { kind: 'absolute' as const, value: 100 } }, population: { total: { kind: 'absolute' as const, value: 50_000 }, settlements: { kind: 'absolute' as const, value: 2 } } });
    engine.advanceMonths(300 * 12);
    const state = engine.exportWorld().state;
    expect(state.year).toBe(301);
    expect(state.familyMembers.every((member) => state.families.some((family) => family.id === member.familyId))).toBe(true);
    expect(state.cultivators.every((actor) => state.familyMembers.some((member) => member.id === actor.familyMemberId))).toBe(true);
  }, 60_000);
});
