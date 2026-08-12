import type { RuleCondition, RuleEffect, RuleScopeKind, RuleValue } from '../config/types';
import type {
  CommandDraft, RuleConditionResult, RuleConflict, RuleDefinition, RuleTriggerEvent, WorldFact, WorldState,
} from './model';

export interface RuleSubject { kind: RuleScopeKind; id?: number | string; value: unknown; }
export interface RuleMatch { definition: RuleDefinition; subject: RuleSubject; conditions: RuleConditionResult[]; fact?: WorldFact; }

const compare = (left: number | string | boolean, operator: string, right: number | string | boolean): boolean => {
  if (operator === 'eq') return left === right;
  if (typeof left !== 'number' || typeof right !== 'number') return false;
  if (operator === 'lt') return left < right;
  if (operator === 'lte') return left <= right;
  if (operator === 'gte') return left >= right;
  if (operator === 'gt') return left > right;
  return false;
};

export function ruleSubjects(state: WorldState, scope: RuleScopeKind): RuleSubject[] {
  if (scope === 'global') return [{ kind: scope, value: state }];
  if (scope === 'region') return state.regions.slice().sort((a, b) => a.id - b.id).map((value) => ({ kind: scope, id: value.id, value }));
  if (scope === 'location') return state.locations.slice().sort((a, b) => a.id.localeCompare(b.id)).map((value) => ({ kind: scope, id: value.id, value }));
  if (scope === 'faction') return state.factions.slice().sort((a, b) => a.id.localeCompare(b.id)).map((value) => ({ kind: scope, id: value.id, value }));
  return state.cultivators.filter((item) => item.alive).slice().sort((a, b) => a.id - b.id).map((value) => ({ kind: scope, id: value.id, value }));
}

function subjectRecord(subject: RuleSubject): Record<string, unknown> { return subject.value as Record<string, unknown>; }
function globalMetric(state: WorldState, field: string): number | string | boolean | undefined {
  if (field === 'elapsedMonths') return state.elapsedMonths;
  if (field === 'mortalPopulation') return state.mortalPopulation;
  if (field === 'livingCultivators') return state.cultivators.filter((item) => item.alive).length;
  if (field === 'averageAura') return state.regions.reduce((sum, item) => sum + item.aura, 0) / Math.max(1, state.regions.length);
  if (field === 'averageDanger') return state.regions.reduce((sum, item) => sum + item.danger, 0) / Math.max(1, state.regions.length);
  return undefined;
}
export function readRuleMetric(state: WorldState, subject: RuleSubject, field: string): number | string | boolean | undefined {
  if (subject.kind === 'global') return globalMetric(state, field);
  const record = subjectRecord(subject);
  const direct = record[field];
  if (typeof direct === 'number' || typeof direct === 'string' || typeof direct === 'boolean') return direct;
  const [container, key] = field.split('.');
  const nested = container && key ? record[container] as Record<string, unknown> | undefined : undefined;
  const value = nested?.[key ?? ''];
  return typeof value === 'number' || typeof value === 'string' || typeof value === 'boolean' ? value : undefined;
}
function resolveValue(state: WorldState, subject: RuleSubject, value: RuleValue): number | string | boolean | undefined {
  return value.kind === 'constant' ? value.value : readRuleMetric(state, subject, value.field);
}
function factAgeMonths(state: WorldState, fact: WorldFact): number { return (state.year - fact.year) * 12 + state.month - fact.month; }

function evaluateCondition(state: WorldState, subject: RuleSubject, condition: RuleCondition, fact?: WorldFact): RuleConditionResult {
  if (condition.kind === 'all' || condition.kind === 'any') {
    const nested = condition.conditions.map((item) => evaluateCondition(state, subject, item, fact));
    return { label: condition.kind === 'all' ? '全部条件' : '任一条件', passed: condition.kind === 'all' ? nested.every((item) => item.passed) : nested.some((item) => item.passed), actual: nested.filter((item) => item.passed).length };
  }
  if (condition.kind === 'not') { const nested = evaluateCondition(state, subject, condition.condition, fact); return { label: `非：${nested.label}`, passed: !nested.passed, actual: nested.actual }; }
  if (condition.kind === 'threshold') {
    const actual = readRuleMetric(state, subject, condition.field); const expected = resolveValue(state, subject, condition.value);
    return { label: `${condition.field} ${condition.comparison}`, passed: actual !== undefined && expected !== undefined && compare(actual, condition.comparison, expected), actual: typeof actual === 'boolean' ? String(actual) : actual };
  }
  if (condition.kind === 'time-window') return { label: '月份窗口', passed: state.month >= condition.startMonth && state.month <= condition.endMonth, actual: state.month };
  if (condition.kind === 'fact-count') {
    const count = state.facts.filter((item) => condition.factKinds.includes(item.kind) && factAgeMonths(state, item) <= condition.withinMonths).length;
    return { label: '事实数量', passed: compare(count, condition.comparison, condition.count), actual: count };
  }
  const stock = subjectRecord(subject).inventory as Record<string, number> | undefined ?? subjectRecord(subject).assets as Record<string, number> | undefined ?? subjectRecord(subject).resourceReserves as Record<string, number> | undefined;
  const actual = stock?.[condition.resourceId] ?? 0; const expected = resolveValue(state, subject, condition.amount);
  return { label: `资源 ${condition.resourceId}`, passed: expected !== undefined && compare(actual, condition.comparison, expected), actual };
}

function triggerMatches(state: WorldState, definition: RuleDefinition, event: RuleTriggerEvent, fact?: WorldFact): boolean {
  const trigger = definition.trigger;
  if (trigger.kind !== event.kind) return false;
  if (trigger.kind === 'time' && event.kind === 'time') return trigger.phase === event.phase && state.elapsedMonths % Math.max(1, trigger.intervalMonths) === 0;
  if (trigger.kind === 'status' && event.kind === 'status') return trigger.phase === event.phase;
  if (trigger.kind === 'fact' && event.kind === 'fact' && fact) return trigger.factKinds.includes(fact.kind) && fact.importance >= (trigger.minimumImportance ?? 1);
  return false;
}

export function evaluateRuleMatches(state: WorldState, event: RuleTriggerEvent): RuleMatch[] {
  const facts = event.kind === 'fact' ? event.factIds.map((id) => state.facts.find((item) => item.id === id)).filter((item): item is WorldFact => Boolean(item)) : [undefined];
  const matches: RuleMatch[] = [];
  const ordered = state.worldRules.rules.filter((item) => item.definition.enabled && !item.definition.builtin).slice().sort((a, b) => b.definition.priority - a.definition.priority || a.definition.id.localeCompare(b.definition.id));
  for (const runtime of ordered) for (const fact of facts) {
    if (!triggerMatches(state, runtime.definition, event, fact)) continue;
    if (runtime.definition.cooldownMonths > 0 && runtime.lastHitAt && (state.year - runtime.lastHitAt.year) * 12 + state.month - runtime.lastHitAt.month < runtime.definition.cooldownMonths) continue;
    const periodHits = runtime.periodMonth === state.elapsedMonths ? runtime.periodHits : 0;
    if (periodHits >= runtime.definition.maxFiringsPerPeriod) continue;
    for (const subject of ruleSubjects(state, runtime.definition.scope)) {
      const conditions = runtime.definition.conditions.map((condition) => evaluateCondition(state, subject, condition, fact));
      if (conditions.every((item) => item.passed)) matches.push({ definition: runtime.definition, subject, conditions, fact });
    }
  }
  return matches;
}

function resolveParameter(value: string | number | boolean, match: RuleMatch): string | number | boolean {
  if (value === '$scopeId') return match.subject.id ?? '';
  if (value === '$factActorId') return match.fact?.actorId ?? '';
  if (value === '$factTargetId') return match.fact?.targetId ?? '';
  return value;
}
export function compileRuleEffect(state: WorldState, match: RuleMatch, effect: RuleEffect, executionId: string, ruleChainDepth: number, ruleEffectIndex: number): CommandDraft | undefined {
  const base = { source: 'rule' as const, ruleId: match.definition.id, ruleExecutionId: executionId, ruleChainDepth, ruleEffectIndex, reason: `天道规则：${match.definition.name}` };
  if (effect.kind === 'adjust-metric') {
    const delta = resolveValue(state, match.subject, effect.delta); if (typeof delta !== 'number') return undefined;
    return { ...base, kind: 'rule-adjust-metric', scopeKind: match.subject.kind, scopeId: match.subject.id, field: effect.field, delta, minimum: effect.minimum, maximum: effect.maximum };
  }
  if (effect.kind === 'transfer-resource') {
    const amount = resolveValue(state, match.subject, effect.amount); if (typeof amount !== 'number' || effect.from === effect.to) return undefined;
    return { ...base, kind: 'rule-transfer-resource', scopeKind: match.subject.kind, scopeId: match.subject.id, resourceId: effect.resourceId, amount, direction: effect.to === 'scope' ? 'to-scope' : 'from-scope' };
  }
  if (effect.kind === 'toggle-rule') return { ...base, kind: 'toggle-rule', ruleTargetId: effect.ruleId, enabled: effect.enabled };
  const allowed = new Set(['adjust-relationship','set-cultivator-goal','set-combat-policy','faction-operate','faction-claim-location','spawn-opportunity','spawn-environmental-event','provoke','combat','recover','cultivate','trade','travel']);
  if (!allowed.has(effect.commandKind)) return undefined;
  return { ...base, kind: effect.commandKind, ...Object.fromEntries(Object.entries(effect.parameters).map(([key, value]) => [key, resolveParameter(value, match)])) } as unknown as CommandDraft;
}

function conditionDepth(condition: RuleCondition): number { return condition.kind === 'all' || condition.kind === 'any' ? 1 + Math.max(0, ...condition.conditions.map(conditionDepth)) : condition.kind === 'not' ? 1 + conditionDepth(condition.condition) : 1; }
export function validateRuleDefinition(definition: RuleDefinition, state?: WorldState): RuleConflict[] {
  const issues: RuleConflict[] = [];
  const add = (severity: 'error' | 'warning', code: string, message: string) => issues.push({ severity, code, ruleIds: [definition.id], message });
  if (!/^[a-z][a-z0-9_.:-]{0,127}$/.test(definition.id)) add('error', 'rule.invalid_id', '规则 ID 必须是稳定的小写标识。');
  if (!definition.name.trim()) add('error', 'rule.missing_name', '规则名称不能为空。');
  if (!Number.isInteger(definition.priority) || definition.priority < -10000 || definition.priority > 10000) add('error', 'rule.invalid_priority', '优先级必须是 -10000 到 10000 的整数。');
  if (definition.trigger.kind === 'time' && (!Number.isInteger(definition.trigger.intervalMonths) || definition.trigger.intervalMonths < 1)) add('error', 'rule.invalid_interval', '时间触发间隔至少为一个月。');
  if (definition.cooldownMonths < 0 || definition.maxFiringsPerPeriod < 1) add('error', 'rule.invalid_limit', '冷却与命中上限不合法。');
  if (definition.conditions.some((item) => conditionDepth(item) > 4)) add('error', 'rule.condition_depth', '条件积木最多嵌套四层。');
  if (definition.effects.length === 0 && !definition.builtin) add('error', 'rule.no_effects', '自定义规则至少需要一个效果。');
  if (definition.effects.length > 8) add('error', 'rule.too_many_effects', '单条规则最多包含八个效果。');
  if (state?.worldRules.rules.some((item) => item.definition.id === definition.id && item.definition !== definition)) add('warning', 'rule.duplicate_id', '当前世界已经存在同 ID 规则，创建时会被拒绝。');
  return issues;
}

export function detectRuleConflicts(definitions: readonly RuleDefinition[]): RuleConflict[] {
  const conflicts: RuleConflict[] = [];
  const seen = new Map<string, RuleDefinition>();
  for (const definition of definitions) {
    const prior = seen.get(definition.id); if (prior) conflicts.push({ severity: 'error', code: 'rule.duplicate_id', ruleIds: [prior.id, definition.id], message: `规则 ID ${definition.id} 重复。` }); else seen.set(definition.id, definition);
    conflicts.push(...validateRuleDefinition(definition));
  }
  const factRules = definitions.filter((item) => item.trigger.kind === 'fact');
  for (const definition of definitions) for (const effect of definition.effects) {
    if (effect.kind !== 'command') continue;
    const produced = effect.commandKind === 'combat' ? 'combat' : effect.commandKind === 'provoke' ? 'provocation' : effect.commandKind === 'adjust-relationship' ? 'relationship' : undefined;
    if (!produced) continue;
    for (const target of factRules.filter((item) => item.trigger.kind === 'fact' && item.trigger.factKinds.includes(produced))) if (target.id === definition.id && definition.cooldownMonths === 0) conflicts.push({ severity: 'error', code: 'rule.direct_cycle', ruleIds: [definition.id], message: `规则 ${definition.name} 会由自身效果立即再次触发。` });
  }
  for (let i = 0; i < definitions.length; i += 1) for (let j = i + 1; j < definitions.length; j += 1) {
    const left = definitions[i]!; const right = definitions[j]!;
    if (!left.enabled || !right.enabled || left.trigger.kind !== right.trigger.kind || left.scope !== right.scope) continue;
    const leftAdjust = left.effects.filter((effect) => effect.kind === 'adjust-metric') as Array<Extract<RuleEffect, { kind: 'adjust-metric' }>>;
    const rightAdjust = right.effects.filter((effect) => effect.kind === 'adjust-metric') as Array<Extract<RuleEffect, { kind: 'adjust-metric' }>>;
    for (const a of leftAdjust) for (const b of rightAdjust) {
      const av = a.delta.kind === 'constant' ? a.delta.value : undefined; const bv = b.delta.kind === 'constant' ? b.delta.value : undefined;
      if (a.field === b.field && typeof av === 'number' && typeof bv === 'number' && av * bv < 0) conflicts.push({ severity: left.priority === right.priority ? 'warning' : 'warning', code: 'rule.opposing_effects', ruleIds: [left.id, right.id], message: `规则 ${left.name} 与 ${right.name} 对同一作用域的 ${a.field} 具有相反调整，执行顺序将影响结果。` });
    }
  }
  return conflicts;
}
