import { describe, expect, it } from 'vitest';
import { isContentId, parseContentId } from './contentId';
import { resolveWorldConfig, validateWorldConfig } from './resolver';

describe('ContentId', () => {
  it('accepts stable namespaced identifiers', () => {
    expect(isContentId('core:spiritual_tide')).toBe(true);
    expect(parseContentId('player:world-01')).toBe('player:world-01');
  });

  it('rejects identifiers without a namespace or with uppercase characters', () => {
    expect(isContentId('missing_namespace')).toBe(false);
    expect(isContentId('Core:World')).toBe(false);
  });
});

describe('WorldConfig resolver', () => {
  it('fills defaults, freezes the result, and produces a stable hash', () => {
    const first = resolveWorldConfig({ schemaVersion: 7 });
    const second = resolveWorldConfig({ schemaVersion: 7 });

    expect(first).toEqual(second);
    expect(first.configHash).toMatch(/^fnv1a64-[0-9a-f]{16}$/);
    expect(first.population.total).toBe(3_860_000);
    expect(Object.isFrozen(first)).toBe(true);
    expect(Object.isFrozen(first.environment.baseAura)).toBe(true);
  });

  it('applies layers by order and records the winning source', () => {
    const config = resolveWorldConfig({
      layers: [
        {
          id: 'theme:late',
          order: 20,
          kind: 'theme',
          overrides: { environment: { baseAura: { kind: 'constant', value: 73 } } },
          operations: [{ path: 'randomness.streams', op: 'add', id: 'world-generation', value: { id: 'world-generation', seed: 88 } }],
        },
        {
          id: 'theme:early',
          order: 10,
          kind: 'theme',
          overrides: { environment: { baseAura: { kind: 'constant', value: 31 } } },
        },
      ],
    });

    expect(config.environment.baseAura).toEqual({ kind: 'constant', value: 73 });
    expect(config.provenance['environment.baseAura']).toBe('theme:late');
    expect(config.randomness.streams).toEqual([{ id: 'world-generation', seed: 88 }]);
    expect(config.provenance['randomness.streams.world-generation']).toBe('theme:late');
  });

  it('normalizes weighted distributions and resolves population-relative quantities', () => {
    const config = resolveWorldConfig({
      environment: {
        baseAura: {
          kind: 'weighted',
          entries: [
            { id: 'aura:low', value: 30, weight: 1 },
            { id: 'aura:high', value: 80, weight: 3 },
          ],
        },
      },
      population: { total: { kind: 'absolute', value: 500_000 } },
      cultivators: { count: { kind: 'per-population', valuePer: 60, populationUnit: 100_000 } },
    });

    expect(config.cultivators.count).toBe(300);
    expect(config.environment.baseAura).toEqual({
      kind: 'weighted',
      entries: [
        { id: 'aura:low', value: 30, weight: 0.25 },
        { id: 'aura:high', value: 80, weight: 0.75 },
      ],
    });
  });

  it('reports invalid IDs, zero weights, circular quantities, and unsupported maps', () => {
    const report = validateWorldConfig({
      metadata: { id: 'Invalid ID' },
      worldStructure: { regionCount: 12 },
      environment: {
        baseAura: {
          kind: 'weighted',
          entries: [{ id: 'aura:none', value: 50, weight: 0 }],
        },
      },
      population: { total: { kind: 'relative', reference: 'population', multiplier: 1 } },
    });

    expect(report.valid).toBe(false);
    expect(report.errors.map((issue) => issue.code)).toEqual(expect.arrayContaining([
      'metadata.invalid_id',
      'structure.region_limit',
      'aura.zero_weight_total',
      'population.circular_quantity',
    ]));
  });

  it('changes the resolved hash when a world-defining field changes', () => {
    const first = resolveWorldConfig({ randomness: { masterSeed: 100 } });
    const second = resolveWorldConfig({ randomness: { masterSeed: 101 } });
    expect(first.configHash).not.toBe(second.configHash);
  });

  it('preserves required core rules when custom initial rules are added', () => {
    const config = resolveWorldConfig({ initialRules: [{ id: 'player:custom_rule', name: '自定义规则', enabled: true }] });
    expect(config.initialRules.map((item) => item.id)).toEqual(expect.arrayContaining([
      'core:regional-economy', 'core:mortal-cycle', 'core:breakthrough', 'core:command-validation', 'player:custom_rule',
    ]));
  });

  it('rejects unknown core fields instead of silently ignoring typos', () => {
    const report = validateWorldConfig({
      population: { total: { kind: 'absolute', value: 500_000 }, birthRate: 2 } as never,
    });
    expect(report.errors.map((issue) => issue.code)).toContain('schema.unknown_field');
    expect(report.errors.map((issue) => issue.path)).toContain('population.birthRate');
  });
});
