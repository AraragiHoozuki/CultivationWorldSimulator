import Dexie, { type EntityTable } from 'dexie';
import type { ImportableWorld, SerializedWorld } from '../simulation/model';
import type { DataPack } from '../content/types';

export interface SavedWorldRecord {
  id: string;
  name: string;
  savedAt: number;
  year: number;
  month: number;
  world: ImportableWorld;
}

export interface InstalledContentPackRecord {
  id: string;
  updatedAt: number;
  pack: DataPack;
  enabled?: boolean;
}

class SimulatorDatabase extends Dexie {
  saves!: EntityTable<SavedWorldRecord, 'id'>;
  contentPacks!: EntityTable<InstalledContentPackRecord, 'id'>;

  constructor() {
    super('cultivation-world-simulator');
    this.version(1).stores({
      saves: 'id, savedAt, name',
    });
    this.version(2).stores({
      saves: 'id, savedAt, name',
    }).upgrade((transaction) => transaction.table('saves').clear());
    this.version(3).stores({
      saves: 'id, savedAt, name',
      contentPacks: 'id, updatedAt',
    });
    this.version(4).stores({
      saves: 'id, savedAt, name',
      contentPacks: 'id, updatedAt',
    }).upgrade((transaction) => transaction.table('saves').clear());
    this.version(5).stores({
      saves: 'id, savedAt, name',
      contentPacks: 'id, updatedAt',
    }).upgrade(async (transaction) => {
      await transaction.table('saves').clear();
      await transaction.table('contentPacks').clear();
    });
    this.version(6).stores({ saves: 'id, savedAt, name', contentPacks: 'id, updatedAt' }).upgrade(async (transaction) => {
      await transaction.table('saves').clear();
      await transaction.table('contentPacks').clear();
    });
    this.version(7).stores({ saves: 'id, savedAt, name', contentPacks: 'id, updatedAt' }).upgrade(async (transaction) => {
      await transaction.table('saves').clear();
      await transaction.table('contentPacks').clear();
    });
    this.version(8).stores({ saves: 'id, savedAt, name', contentPacks: 'id, updatedAt' }).upgrade(async (transaction) => {
      await transaction.table('saves').clear();
      await transaction.table('contentPacks').clear();
    });
    this.version(9).stores({ saves: 'id, savedAt, name', contentPacks: 'id, updatedAt' }).upgrade(async (transaction) => {
      await transaction.table('saves').clear();
      await transaction.table('contentPacks').clear();
    });
  }
}

export const database = new SimulatorDatabase();

export async function saveCurrentWorld(world: SerializedWorld): Promise<SavedWorldRecord> {
  const record: SavedWorldRecord = {
    id: 'autosave',
    name: world.state.config.metadata.name,
    savedAt: Date.now(),
    year: world.state.year,
    month: world.state.month,
    world,
  };
  await database.saves.put(record);
  return record;
}

export async function loadLatestWorld(): Promise<SavedWorldRecord | undefined> {
  return database.saves.orderBy('savedAt').last();
}

export async function saveInstalledContentPack(pack: DataPack, enabled = true): Promise<void> {
  await database.contentPacks.put({ id: pack.manifest.id, updatedAt: Date.now(), pack: structuredClone(pack), enabled });
}

export async function setInstalledContentPackEnabled(packId: string, enabled: boolean): Promise<void> {
  await database.contentPacks.update(packId, { enabled, updatedAt: Date.now() });
}

export async function removeInstalledContentPack(packId: string): Promise<void> {
  await database.contentPacks.delete(packId);
}

export async function loadInstalledContentPacks(): Promise<DataPack[]> {
  return (await loadInstalledContentPackRecords()).filter((record) => record.enabled).map((record) => structuredClone(record.pack));
}

export async function loadInstalledContentPackRecords(): Promise<Array<{ pack: DataPack; enabled: boolean }>> {
  return (await database.contentPacks.orderBy('updatedAt').toArray()).map((record) => ({ pack: structuredClone(record.pack), enabled: record.enabled !== false }));
}
