import { describe, expect, it } from 'vitest';
import { resolveWorldConfig, validateWorldConfig } from '../config/resolver';
import { WorldEngine } from '../simulation/engine';
import { buildContentCatalog, inspectDataPacks } from './catalog';
import { CORE_CONTENT_CATALOG, CORE_DATA_PACK } from './corePack';
import type { DataPack } from './types';

const ASCENSION_PACK: DataPack = {
  manifest: {
    schemaVersion: 6,
    id: 'ascension:expansion',
    name: '登仙扩展',
    version: '1.0.0',
    loadOrder: 20,
    dependencies: [{ id: 'core:base', version: '1.0.0' }],
  },
  content: {
    realms: [
      {
        id: 'ascension:unity',
        name: '合道',
        initialWeight: 0.0001,
        rank: 6,
        progressRequired: 3600,
        baseCultivationGain: 2,
        preparationTarget: 95,
        lifespanBonusYears: 2_000,
        breakthroughDifficulty: 9.2,
      },
    ],
    resources: [
      {
        id: 'ascension:dao_crystal',
        name: '道晶',
        category: 'artifact',
        baseValue: 5_000,
        renewable: false,
      },
    ],
  },
};

describe('ContentCatalog', () => {
  it('registers the core package with a stable snapshot hash', () => {
    expect(CORE_CONTENT_CATALOG.packs).toHaveLength(1);
    expect(CORE_CONTENT_CATALOG.realms).toHaveLength(6);
    expect(CORE_CONTENT_CATALOG.resources).toHaveLength(4);
    expect(CORE_CONTENT_CATALOG.hash).toMatch(/^fnv1a64-[0-9a-f]{16}$/);
  });

  it('sorts packages deterministically and resolves exact dependencies', () => {
    const left = buildContentCatalog([ASCENSION_PACK, CORE_DATA_PACK]);
    const right = buildContentCatalog([CORE_DATA_PACK, ASCENSION_PACK]);

    expect(left.snapshot()).toEqual(right.snapshot());
    expect(left.packs.map((pack) => pack.id)).toEqual(['core:base', 'ascension:expansion']);
    expect(left.realms.at(-1)?.name).toBe('合道');
  });

  it('rejects missing dependencies and global content ID conflicts', () => {
    const missingDependency = inspectDataPacks([ASCENSION_PACK]);
    expect(missingDependency.report.errors.map((item) => item.code)).toContain('pack.missing_dependency');

    const conflictingPack: DataPack = {
      manifest: { schemaVersion: 6, id: 'core:duplicate', name: '冲突包', version: '1.0.0', loadOrder: 30 },
      content: {
        resources: [
          { id: 'core:spirit_stone', name: '伪灵石', category: 'currency', baseValue: 2, renewable: true },
        ],
      },
    };
    const conflict = inspectDataPacks([CORE_DATA_PACK, conflictingPack]);
    expect(conflict.report.errors.map((item) => item.code)).toContain('content.duplicate_id');
  });

  it('rejects integrity and dependency version mismatches', () => {
    const tampered: DataPack = {
      ...ASCENSION_PACK,
      manifest: { ...ASCENSION_PACK.manifest, integrity: 'fnv1a64-0000000000000000' },
    };
    expect(inspectDataPacks([CORE_DATA_PACK, tampered]).report.errors.map((item) => item.code))
      .toContain('pack.integrity_mismatch');

    const wrongVersion: DataPack = {
      ...ASCENSION_PACK,
      manifest: {
        ...ASCENSION_PACK.manifest,
        dependencies: [{ id: 'core:base', version: '2.0.0' }],
      },
    };
    expect(inspectDataPacks([CORE_DATA_PACK, wrongVersion]).report.errors.map((item) => item.code))
      .toContain('pack.dependency_version_mismatch');
  });

  it('binds exact package versions and hashes into resolved world configs', () => {
    const catalog = buildContentCatalog([CORE_DATA_PACK, ASCENSION_PACK]);
    const config = resolveWorldConfig({}, catalog);
    expect(config.dependencies.contentPacks).toHaveLength(2);
    expect(config.dependencies.contentPacks[1]?.hash).toBe(catalog.packs[1]?.hash);

    const report = validateWorldConfig({
      dependencies: {
        contentPacks: catalog.packs.map((pack) => ({
          id: pack.id,
          version: pack.version,
          hash: pack.id === 'ascension:expansion' ? 'fnv1a64-badbadbadbadbad0' : pack.hash,
        })),
      },
    }, catalog);
    expect(report.errors.map((item) => item.code)).toContain('dependency.pack_hash_mismatch');
  });

  it('stores custom catalog definitions in a generated world snapshot', () => {
    const catalog = buildContentCatalog([CORE_DATA_PACK, ASCENSION_PACK]);
    const engine = new WorldEngine({
      randomness: { masterSeed: 7 },
      population: { total: { kind: 'absolute', value: 200_000 } },
      cultivators: { count: { kind: 'absolute', value: 120 } },
    }, undefined, catalog);

    const snapshot = engine.snapshot();
    const saved = engine.exportWorld();
    expect(snapshot.summary.realmNames).toContain('合道');
    expect(snapshot.content.hash).toBe(catalog.hash);
    expect(saved.state.content.realms).toHaveLength(7);
    expect(saved.state.config.dependencies.contentPacks).toHaveLength(2);

    const editable = new WorldEngine();
    editable.updateContentPack(ASCENSION_PACK);
    expect(editable.snapshot().content.packs.map((pack) => pack.id)).toContain('ascension:expansion');
    editable.removeContentPack('ascension:expansion');
    expect(editable.snapshot().content.packs.map((pack) => pack.id)).not.toContain('ascension:expansion');
  });
});
