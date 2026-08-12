import { create } from 'zustand';
import type { CalculationProgress, CommandDraft, SimulationSpeed, WorldSnapshot } from '../simulation/model';
import { loadInstalledContentPackRecords, loadLatestWorld, removeInstalledContentPack, saveCurrentWorld, saveInstalledContentPack, setInstalledContentPackEnabled } from '../storage/database';
import { simulationClient } from '../worker/client';
import type { WorldConfigSource } from '../config/types';
import type { DataPack } from '../content/types';

export type AppView = 'overview' | 'cultivators' | 'families' | 'factions' | 'opportunities' | 'combats' | 'chronicle' | 'rules' | 'creator' | 'content' | 'creation';

interface WorldStore {
  snapshot: WorldSnapshot | null;
  activeView: AppView;
  selectedRegionId: number | null;
  selectedLocationId: string | null;
  selectedFactionId: string | null;
  selectedFamilyId: string | null;
  selectedCultivatorId: number | null;
  selectedCombatId: string | null;
  search: string;
  notice: string | null;
  error: string | null;
  connected: boolean;
  calculating: boolean;
  calculationMonths: number | null;
  calculationProgress: CalculationProgress | null;
  installedContentPacks: Array<{ pack: DataPack; enabled: boolean }>;
  connect: () => void;
  setView: (view: AppView) => void;
  setSelectedRegion: (regionId: number) => void;
  setSelectedLocation: (locationId: string | null) => void;
  setSelectedFaction: (factionId: string | null) => void;
  setSelectedFamily: (familyId: string | null) => void;
  setSelectedCultivator: (cultivatorId: number | null) => void;
  setSelectedCombat: (combatId: string | null) => void;
  setSearch: (search: string) => void;
  setSpeed: (speed: SimulationSpeed) => void;
  advanceMonths: (months: 1 | 12 | 120 | 1200) => void;
  toggleFocus: (cultivatorId: number) => void;
  submitCommand: (command: CommandDraft) => void;
  createWorld: (config: WorldConfigSource) => void;
  updateContentPack: (pack: DataPack) => Promise<boolean>;
  removeContentPack: (packId: string) => Promise<boolean>;
  toggleContentPack: (packId: string, enabled: boolean) => Promise<boolean>;
  save: () => Promise<void>;
  load: () => Promise<void>;
  clearNotice: () => void;
}

export const useWorldStore = create<WorldStore>((set, get) => ({
  snapshot: null,
  activeView: 'overview',
  selectedRegionId: null,
  selectedLocationId: null,
  selectedFactionId: null,
  selectedFamilyId: null,
  selectedCultivatorId: null,
  selectedCombatId: null,
  search: '',
  notice: null,
  error: null,
  connected: false,
  calculating: false,
  calculationMonths: null,
  calculationProgress: null,
  installedContentPacks: [],

  connect: () => {
    if (get().connected) return;
    set({ connected: true });
    simulationClient.onSnapshot((snapshot) => {
      set((state) => ({
        snapshot,
        selectedRegionId: state.selectedRegionId ?? snapshot.regions[0]?.id ?? null,
        error: null,
      }));
    });
    simulationClient.onError((message) => set({ error: message, calculating: false, calculationMonths: null, calculationProgress: null }));
    simulationClient.onCalculation((calculating, months, progress) => set({ calculating, calculationMonths: calculating ? months ?? null : null, calculationProgress: calculating ? progress ?? null : null }));
    void loadInstalledContentPackRecords()
      .then((records) => { set({ installedContentPacks: records }); simulationClient.initialize(records.filter((record) => record.enabled).map((record) => record.pack)); })
      .catch((error) => {
        set({ error: error instanceof Error ? error.message : '读取数据包失败。' });
        simulationClient.initialize();
      });
  },

  setView: (activeView) => set({ activeView }),
  setSelectedRegion: (selectedRegionId) => set({ selectedRegionId }),
  setSelectedLocation: (selectedLocationId) => set({ selectedLocationId }),
  setSelectedFaction: (selectedFactionId) => set({ selectedFactionId }),
  setSelectedFamily: (selectedFamilyId) => set({ selectedFamilyId }),
  setSelectedCultivator: (selectedCultivatorId) => set({ selectedCultivatorId }),
  setSelectedCombat: (selectedCombatId) => set({ selectedCombatId }),
  setSearch: (search) => set({ search }),
  setSpeed: (speed) => simulationClient.setSpeed(speed),
  advanceMonths: (months) => { if (!get().calculating) { set({ calculating: true, calculationMonths: months, calculationProgress: { totalMonths: months, completedMonths: 0, percent: 0, module: '准备推演', year: get().snapshot?.summary.year ?? 1, month: get().snapshot?.summary.month ?? 1 } }); simulationClient.advanceMonths(months); } },
  toggleFocus: (cultivatorId) => { if (!get().calculating) simulationClient.toggleFocus(cultivatorId); },
  submitCommand: (command) => { if (!get().calculating) simulationClient.submitCommand(command); },
  createWorld: (config) => {
    if (get().calculating) return;
    simulationClient.createWorld(config);
    set({
      activeView: 'overview',
      selectedRegionId: null,
      selectedLocationId: null,
      selectedFactionId: null,
      selectedFamilyId: null,
      selectedCultivatorId: null,
      selectedCombatId: null,
      search: '',
      notice: '新世界已完成生成。',
      error: null,
    });
  },

  updateContentPack: async (pack) => {
    if (get().calculating) return false;
    try {
      const existing = get().installedContentPacks.find((item) => item.pack.manifest.id === pack.manifest.id);
      const enabled = existing?.enabled ?? true;
      if (enabled) await simulationClient.updateContentPack(pack);
      await saveInstalledContentPack(pack, enabled);
      set((state) => ({ installedContentPacks: [...state.installedContentPacks.filter((item) => item.pack.manifest.id !== pack.manifest.id), { pack: structuredClone(pack), enabled }] }));
      set({ notice: `已应用数据包：${pack.manifest.name}`, error: null });
      return true;
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '数据包更新失败。' });
      return false;
    }
  },

  removeContentPack: async (packId) => {
    if (get().calculating) return false;
    try {
      await simulationClient.removeContentPack(packId);
      await removeInstalledContentPack(packId);
      set((state) => ({ installedContentPacks: state.installedContentPacks.filter((item) => item.pack.manifest.id !== packId) }));
      set({ notice: `已删除数据包：${packId}`, error: null });
      return true;
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '删除数据包失败。' });
      return false;
    }
  },

  toggleContentPack: async (packId, enabled) => {
    if (get().calculating || packId === 'core:base') return false;
    const record = get().installedContentPacks.find((item) => item.pack.manifest.id === packId);
    if (!record) return false;
    try {
      if (enabled) await simulationClient.updateContentPack(record.pack); else await simulationClient.removeContentPack(packId);
      await setInstalledContentPackEnabled(packId, enabled);
      set((state) => ({ installedContentPacks: state.installedContentPacks.map((item) => item.pack.manifest.id === packId ? { ...item, enabled } : item), notice: `${record.pack.manifest.name}已${enabled ? '启用' : '停用'}`, error: null }));
      return true;
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '切换数据包状态失败。' });
      return false;
    }
  },

  save: async () => {
    if (get().calculating) return;
    const world = await simulationClient.exportWorld();
    const record = await saveCurrentWorld(world);
    set({ notice: `已保存：玄历${record.year}年${record.month}月` });
  },

  load: async () => {
    if (get().calculating) return;
    const record = await loadLatestWorld();
    if (!record) {
      set({ notice: '尚无本地存档。' });
      return;
    }
    simulationClient.importWorld(record.world);
    set({ notice: `已读取：玄历${record.year}年${record.month}月` });
  },

  clearNotice: () => set({ notice: null }),
}));
