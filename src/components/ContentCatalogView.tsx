import {
  Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, InputAdornment, Paper, Stack, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import { Boxes, Braces, Coins, Fingerprint, Globe2, Landmark, MapPinned, Mountain, PackageCheck, Pencil, Plus, ScrollText, Search, Sparkles, Trash2, Users, Workflow } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { dataPacksFromSnapshot } from '../content/catalog';
import type {
  ContentCatalogSnapshot, DataPack, RegisteredConfigExtension, RegisteredCultivationAsset, RegisteredCultivatorTrait,
  RegisteredDecisionProfile, RegisteredFactionType, RegisteredGender, RegisteredGoal, RegisteredLocationType, RegisteredPopulationType, RegisteredRealm, RegisteredResource, RegisteredTerrain, RegisteredRuleTemplate, RegisteredWorldTag,
} from '../content/types';
import { ContentPackEditor } from './ContentPackEditor';

type CatalogTab = 'packs' | 'realms' | 'resources' | 'factions' | 'locations' | 'terrains' | 'population' | 'traits' | 'genders' | 'goals' | 'profiles' | 'world-tags' | 'assets' | 'rules' | 'extensions';

interface ContentCatalogViewProps {
  catalog: ContentCatalogSnapshot;
  installedPacks: Array<{ pack: DataPack; enabled: boolean }>;
  onUpdatePack: (pack: DataPack) => Promise<boolean>;
  onRemovePack: (packId: string) => Promise<boolean>;
  onTogglePack: (packId: string, enabled: boolean) => Promise<boolean>;
}

function createEmptyPack(catalog: ContentCatalogSnapshot): DataPack {
  let sequence = catalog.packs.length + 1;
  let id = `player:pack_${sequence.toString().padStart(2, '0')}`;
  while (catalog.packs.some((pack) => pack.id === id)) id = `player:pack_${(++sequence).toString().padStart(2, '0')}`;
  const corePack = catalog.packs.find((pack) => pack.id === 'core:base');
  return {
    manifest: {
      schemaVersion: 6, id, name: `自定义数据包 ${sequence}`, version: '1.0.0',
      loadOrder: Math.max(0, ...catalog.packs.map((pack) => pack.loadOrder)) + 10,
      dependencies: corePack ? [{ id: corePack.id, version: corePack.version }] : [],
    },
    content: {},
  };
}

const TABS = [
  { id: 'packs', label: '数据包', icon: Boxes, group: '数据源' },
  { id: 'realms', label: '境界', icon: Sparkles, group: '世界基础' },
  { id: 'resources', label: '资源', icon: Coins, group: '世界基础' },
  { id: 'factions', label: '势力类型', icon: Landmark, group: '世界基础' },
  { id: 'locations', label: '地点类型', icon: MapPinned, group: '世界基础' },
  { id: 'terrains', label: '地貌', icon: Mountain, group: '世界基础' },
  { id: 'population', label: '凡俗分类', icon: Users, group: '人物生成' },
  { id: 'traits', label: '修士特质', icon: Fingerprint, group: '人物生成' },
  { id: 'genders', label: '性别', icon: Users, group: '人物生成' },
  { id: 'goals', label: '角色目标', icon: Sparkles, group: '人物生成' },
  { id: 'profiles', label: '决策档案', icon: Workflow, group: '人物生成' },
  { id: 'assets', label: '修炼资产', icon: ScrollText, group: '行为与规则' },
  { id: 'world-tags', label: '世界词条', icon: Globe2, group: '行为与规则' },
  { id: 'rules', label: '天道模板', icon: Workflow, group: '行为与规则' },
  { id: 'extensions', label: '配置扩展', icon: Braces, group: '扩展' },
] as const;

const CATEGORY_LABELS: Record<string, string> = {
  currency: '通货', herb: '灵植', ore: '矿物', artifact: '法宝', knowledge: '传承',
  hierarchy: '层级制', family: '宗族制', council: '议事制', independent: '独立',
  settlement: '聚居', faction: '势力', commerce: '商贸', resource: '资源', exploration: '探索',
  race: '种族', occupation: '职业', 'social-class': '社会阶层',
  'spirit-root': '灵根', constitution: '体质', personality: '性格',
  technique: '功法', spell: '法术', item: '物品',
};

function includesSearch(item: { id: string; name: string; sourcePackId?: string }, search: string): boolean {
  return !search || `${item.id} ${item.name} ${item.sourcePackId ?? ''}`.toLocaleLowerCase('zh-CN').includes(search);
}

export function ContentCatalogView({ catalog, installedPacks, onUpdatePack, onRemovePack, onTogglePack }: ContentCatalogViewProps) {
  const [activeTab, setActiveTab] = useState<CatalogTab>('packs');
  const [search, setSearch] = useState('');
  const [editingPackId, setEditingPackId] = useState<string | null>(null);
  const [creatingPack, setCreatingPack] = useState<DataPack | null>(null);
  const [removingPackId, setRemovingPackId] = useState<string | null>(null);
  const normalizedSearch = search.trim().toLocaleLowerCase('zh-CN');
  const allPackRecords = useMemo(() => {
    const core = dataPacksFromSnapshot(catalog).find((pack) => pack.manifest.id === 'core:base');
    return [...(core ? [{ pack: core, enabled: true }] : []), ...installedPacks.filter((item) => item.pack.manifest.id !== 'core:base')];
  }, [catalog, installedPacks]);
  const packRows = useMemo(() => allPackRecords.map(({ pack, enabled }) => ({
    id: pack.manifest.id, name: pack.manifest.name, version: pack.manifest.version, loadOrder: pack.manifest.loadOrder,
    enabled, hash: pack.manifest.integrity ?? '将在启用时计算',
    contentCount: Object.values(pack.content).reduce((sum, definitions) => sum + (definitions?.length ?? 0), 0),
  })), [allPackRecords]);
  const editingPack = creatingPack ?? allPackRecords.find((item) => item.pack.manifest.id === editingPackId)?.pack;
  const visible = {
    packs: useMemo(() => packRows.filter((item) => includesSearch(item, normalizedSearch)), [packRows, normalizedSearch]),
    realms: useMemo(() => catalog.realms.filter((item) => includesSearch(item, normalizedSearch)), [catalog.realms, normalizedSearch]),
    resources: useMemo(() => catalog.resources.filter((item) => includesSearch(item, normalizedSearch)), [catalog.resources, normalizedSearch]),
    factions: useMemo(() => catalog.factionTypes.filter((item) => includesSearch(item, normalizedSearch)), [catalog.factionTypes, normalizedSearch]),
    locations: useMemo(() => catalog.locationTypes.filter((item) => includesSearch(item, normalizedSearch)), [catalog.locationTypes, normalizedSearch]),
    terrains: useMemo(() => catalog.terrainTypes.filter((item) => includesSearch(item, normalizedSearch)), [catalog.terrainTypes, normalizedSearch]),
    population: useMemo(() => catalog.populationTypes.filter((item) => includesSearch(item, normalizedSearch)), [catalog.populationTypes, normalizedSearch]),
    traits: useMemo(() => catalog.cultivatorTraits.filter((item) => includesSearch(item, normalizedSearch)), [catalog.cultivatorTraits, normalizedSearch]),
    genders: useMemo(() => catalog.genders.filter((item) => includesSearch(item, normalizedSearch)), [catalog.genders, normalizedSearch]),
    goals: useMemo(() => catalog.goals.filter((item) => includesSearch(item, normalizedSearch)), [catalog.goals, normalizedSearch]),
    profiles: useMemo(() => catalog.decisionProfiles.filter((item) => includesSearch(item, normalizedSearch)), [catalog.decisionProfiles, normalizedSearch]),
    worldTags: useMemo(() => catalog.worldTags.filter((item) => includesSearch(item, normalizedSearch)), [catalog.worldTags, normalizedSearch]),
    assets: useMemo(() => catalog.cultivationAssets.filter((item) => includesSearch(item, normalizedSearch)), [catalog.cultivationAssets, normalizedSearch]),
    rules: useMemo(() => catalog.ruleTemplates.filter((item) => includesSearch(item, normalizedSearch)), [catalog.ruleTemplates, normalizedSearch]),
    extensions: useMemo(() => catalog.configExtensions.filter((item) => includesSearch(item, normalizedSearch)), [catalog.configExtensions, normalizedSearch]),
  };
  const definitionCount = catalog.realms.length + catalog.resources.length + catalog.factionTypes.length + catalog.locationTypes.length
    + catalog.terrainTypes.length + catalog.populationTypes.length + catalog.cultivatorTraits.length + catalog.genders.length + catalog.goals.length + catalog.decisionProfiles.length + catalog.worldTagGroups.length + catalog.worldTags.length + catalog.cultivationAssets.length + catalog.ruleTemplates.length + catalog.configExtensions.length;
  const counts: Record<CatalogTab, number> = {
    packs: allPackRecords.length, realms: catalog.realms.length, resources: catalog.resources.length, factions: catalog.factionTypes.length,
    locations: catalog.locationTypes.length, terrains: catalog.terrainTypes.length, population: catalog.populationTypes.length,
    traits: catalog.cultivatorTraits.length, genders: catalog.genders.length, goals: catalog.goals.length,
    profiles: catalog.decisionProfiles.length, 'world-tags': catalog.worldTags.length, assets: catalog.cultivationAssets.length,
    rules: catalog.ruleTemplates.length, extensions: catalog.configExtensions.length,
  };
  const activeDefinition = TABS.find((item) => item.id === activeTab)!;
  const visibleCount = activeTab === 'world-tags' ? visible.worldTags.length : visible[activeTab].length;

  return (
    <>
      <Box className="page-heading"><Box><Typography variant="overline" color="secondary.main">内容管理</Typography><Typography variant="h4" component="h1">内容目录</Typography></Box><Box textAlign="right"><Typography variant="body2" color="text.secondary">目录条目</Typography><Typography variant="h5" color="secondary.light">{definitionCount}</Typography></Box></Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '240px minmax(0, 1fr)' }, gap: 1.5, alignItems: 'start' }}>
        <Paper variant="outlined" component="nav" aria-label="内容分类" sx={{ position: { lg: 'sticky' }, top: { lg: 84 }, overflow: 'hidden' }}>
          <Box sx={{ p: 1.5, borderBottom: 1, borderColor: 'divider' }}><Typography fontWeight={700}>内容分类</Typography><Typography variant="caption" color="text.secondary">共 {definitionCount} 个定义</Typography></Box>
          <Box sx={{ display: { xs: 'flex', lg: 'block' }, overflowX: { xs: 'auto', lg: 'visible' }, p: 1 }}>
            {Array.from(new Set(TABS.map((item) => item.group))).map((group) => <Box key={group} sx={{ minWidth: { xs: 190, lg: 0 }, mb: { lg: 1 } }}>
              <Typography variant="overline" color="text.secondary" sx={{ display: 'block', px: 1, lineHeight: 2.4 }}>{group}</Typography>
              {TABS.filter((item) => item.group === group).map(({ id, label, icon: Icon }) => <Button key={id} fullWidth onClick={() => { setActiveTab(id); setSearch(''); }} startIcon={<Icon size={17} />} color={activeTab === id ? 'primary' : 'inherit'} variant={activeTab === id ? 'contained' : 'text'} sx={{ justifyContent: 'flex-start', mb: 0.5, px: 1.25, minHeight: 38 }}><Box component="span" flex={1} textAlign="left">{label}</Box><Chip size="small" label={counts[id]} sx={{ height: 21, '& .MuiChip-label': { px: 0.75 } }} /></Button>)}
            </Box>)}
          </Box>
        </Paper>
        <Box minWidth={0}>
          <Paper variant="outlined" sx={{ p: 1.5, mb: 1.25 }}>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.25} alignItems={{ md: 'center' }}>
              <Box flex={1}><Stack direction="row" spacing={1} alignItems="center"><activeDefinition.icon size={20} /><Typography variant="h6">{activeDefinition.label}</Typography><Chip size="small" label={`${visibleCount} 项`} /></Stack><Typography variant="caption" color="text.secondary">浏览已加载内容；编辑操作在所属数据包中完成。</Typography></Box>
              <TextField size="small" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`搜索${activeDefinition.label}名称、ID 或来源包`} inputProps={{ 'aria-label': '搜索内容 ID 或名称' }} sx={{ width: { xs: '100%', md: 330 } }} InputProps={{ startAdornment: <InputAdornment position="start"><Search size={18} /></InputAdornment> }} />
              <Button variant="contained" startIcon={<Plus size={17} />} onClick={() => setCreatingPack(createEmptyPack(catalog))} sx={{ whiteSpace: 'nowrap' }}>新建数据包</Button>
            </Stack>
          </Paper>
          <Paper variant="outlined" className="catalog-panel" sx={{ overflow: 'hidden', minHeight: 480 }}>
        {activeTab === 'packs' && <PackRows packs={visible.packs} onEdit={setEditingPackId} onRemove={setRemovingPackId} onToggle={onTogglePack} />}
        {activeTab === 'realms' && <RealmRows rows={visible.realms} />}
        {activeTab === 'resources' && <ResourceRows rows={visible.resources} />}
        {activeTab === 'factions' && <FactionRows rows={visible.factions} />}
        {activeTab === 'locations' && <LocationRows rows={visible.locations} />}
        {activeTab === 'terrains' && <TerrainRows rows={visible.terrains} />}
        {activeTab === 'population' && <PopulationRows rows={visible.population} />}
        {activeTab === 'traits' && <TraitRows rows={visible.traits} />}
        {activeTab === 'genders' && <GenderRows rows={visible.genders} />}
        {activeTab === 'goals' && <WeightedRows rows={visible.goals} />}
        {activeTab === 'profiles' && <WeightedRows rows={visible.profiles} />}
        {activeTab === 'world-tags' && <WorldTagRows rows={visible.worldTags} catalog={catalog} />}
        {activeTab === 'assets' && <AssetRows rows={visible.assets} />}
        {activeTab === 'rules' && <RuleTemplateRows rows={visible.rules} />}
        {activeTab === 'extensions' && <ExtensionRows rows={visible.extensions} />}
          </Paper>
        </Box>
      </Box>
      <Stack direction="row" justifyContent="flex-end" spacing={1} mt={1} color="text.secondary"><Typography variant="caption">目录哈希</Typography><Typography variant="caption" component="code" color="secondary.light">{catalog.hash}</Typography></Stack>
      {editingPack && <ContentPackEditor catalog={catalog} pack={editingPack} enabledPacks={allPackRecords.filter((item) => item.enabled).map((item) => item.pack)} packEnabled={Boolean(creatingPack) || allPackRecords.find((item) => item.pack.manifest.id === editingPack.manifest.id)?.enabled !== false} isNew={Boolean(creatingPack)} onClose={() => { setEditingPackId(null); setCreatingPack(null); }} onSave={onUpdatePack} />}
      <Dialog open={Boolean(removingPackId)} onClose={() => setRemovingPackId(null)} aria-labelledby="remove-pack-title">
        <DialogTitle id="remove-pack-title">删除数据包</DialogTitle>
        <DialogContent><Typography variant="body2" color="text.secondary">将删除数据包 {removingPackId} 及其全部词条。依赖该包的其他数据包会阻止删除。</Typography></DialogContent>
        <DialogActions><Button onClick={() => setRemovingPackId(null)}>取消</Button><Button color="error" variant="contained" onClick={() => { if (removingPackId) void onRemovePack(removingPackId).then((removed) => { if (removed) setRemovingPackId(null); }); }}>删除</Button></DialogActions>
      </Dialog>
    </>
  );
}

function CatalogMetric({ icon: Icon, label, value }: { icon: typeof Boxes; label: string; value: number }) {
  return <Paper variant="outlined" sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minHeight: 72, px: 1.5 }}><Box color="primary.main" display="flex"><Icon size={20} /></Box><Box><Typography variant="body2" color="text.secondary">{label}</Typography><Typography variant="h6">{value}</Typography></Box></Paper>;
}

function PackRows({ packs, onEdit, onRemove, onToggle }: { packs: Array<{ id: string; name: string; version: string; loadOrder: number; enabled: boolean; hash: string; contentCount: number }>; onEdit: (id: string) => void; onRemove: (id: string) => void; onToggle: (id: string, enabled: boolean) => Promise<boolean> }) {
  return <Stack divider={<Box sx={{ borderBottom: 1, borderColor: 'divider' }} />}>
    {packs.map((pack) => <Stack key={pack.id} direction="row" alignItems="center" spacing={2} sx={{ minWidth: 850, px: 2, py: 1.5 }}>
      <Box sx={{ display: 'grid', placeItems: 'center', width: 36, height: 36, border: 1, borderColor: 'primary.dark', color: 'primary.light' }}><PackageCheck size={20} /></Box>
      <Box minWidth={190} flex={1}><Typography variant="body1" fontWeight={700}>{pack.name}</Typography><Typography variant="caption" component="code" color="text.secondary">{pack.id}</Typography></Box>
      <Meta label="版本" value={`v${pack.version}`} /><Meta label="加载顺序" value={pack.loadOrder} /><Meta label="内容数" value={pack.contentCount} />
      <Typography variant="caption" component="code" color="secondary.light" noWrap sx={{ width: 180, overflow: 'hidden', textOverflow: 'ellipsis' }}>{pack.hash}</Typography>
      <Button size="small" disabled={pack.id === 'core:base'} variant={!pack.enabled ? 'outlined' : 'contained'} color={!pack.enabled ? 'inherit' : 'success'} onClick={() => void onToggle(pack.id, !pack.enabled)}>{!pack.enabled ? '已停用' : '已启用'}</Button>
      <Tooltip title="编辑数据包"><IconButton size="small" onClick={() => onEdit(pack.id)} aria-label={`编辑数据包 ${pack.name}`}><Pencil size={18} /></IconButton></Tooltip>
      {pack.id !== 'core:base' && <Tooltip title="删除数据包"><IconButton size="small" color="error" onClick={() => onRemove(pack.id)} aria-label={`删除数据包 ${pack.name}`}><Trash2 size={18} /></IconButton></Tooltip>}
    </Stack>)}
    {packs.length === 0 && <EmptyState />}
  </Stack>;
}

function Meta({ label, value }: { label: string; value: string | number }) {
  return <Box minWidth={82}><Typography variant="caption" color="text.secondary">{label}</Typography><Typography variant="body2" fontWeight={700}>{value}</Typography></Box>;
}

function RealmRows({ rows }: { rows: readonly RegisteredRealm[] }) {
  return <DefinitionTable headers={['内容', '初始权重', '层级', '寿元增益', '突破难度', '来源']} rows={rows.map((item) => [<DefinitionIdentity key="id" name={item.name} id={item.id} />, item.initialWeight, item.rank, `+${item.lifespanBonusYears} 年`, item.breakthroughDifficulty.toFixed(1), <code key="source">{item.sourcePackId}</code>])} />;
}
function ResourceRows({ rows }: { rows: readonly RegisteredResource[] }) {
  return <DefinitionTable headers={['内容', '类别', '基础价值', '再生', '来源']} rows={rows.map((item) => [<DefinitionIdentity key="id" name={item.name} id={item.id} />, CATEGORY_LABELS[item.category] ?? item.category, item.baseValue, item.renewable ? '可再生' : '不可再生', <code key="source">{item.sourcePackId}</code>])} />;
}
function FactionRows({ rows }: { rows: readonly RegisteredFactionType[] }) {
  return <DefinitionTable headers={['内容', '治理结构', '招募倾向', '内容 ID', '来源']} rows={rows.map((item) => [<DefinitionIdentity key="id" name={item.name} id={item.id} />, CATEGORY_LABELS[item.governance] ?? item.governance, item.recruitmentBias.toFixed(2), <code key="type">{item.id}</code>, <code key="source">{item.sourcePackId}</code>])} />;
}
function LocationRows({ rows }: { rows: readonly RegisteredLocationType[] }) {
  return <DefinitionTable headers={['内容', '类别', '可见性', '危险 / 发现', '旅行风险', '控制权重', '内容 ID', '来源']} rows={rows.map((item) => [<DefinitionIdentity key="id" name={item.name} id={item.id} />, CATEGORY_LABELS[item.category] ?? item.category, item.defaultVisibility === 'hidden' ? '隐藏' : '公开', `${item.baseDanger} / ${item.discoveryDifficulty ?? 40}`, item.travelRiskModifier ?? 1, item.controlWeight ?? 1, <code key="type">{item.id}</code>, <code key="source">{item.sourcePackId}</code>])} />;
}
function TerrainRows({ rows }: { rows: readonly RegisteredTerrain[] }) {
  return <DefinitionTable headers={['内容', '移动成本', '宜居系数', '危险修正', '来源']} rows={rows.map((item) => [<DefinitionIdentity key="id" name={item.name} id={item.id} />, item.movementCost.toFixed(2), item.habitability.toFixed(2), item.dangerModifier.toFixed(2), <code key="source">{item.sourcePackId}</code>])} />;
}
function PopulationRows({ rows }: { rows: readonly RegisteredPopulationType[] }) {
  return <DefinitionTable headers={['内容', '类别', '初始权重', '内容 ID', '来源']} rows={rows.map((item) => [<DefinitionIdentity key="id" name={item.name} id={item.id} />, CATEGORY_LABELS[item.category] ?? item.category, item.category === 'race' ? item.initialWeight ?? '未设置' : '暂不使用', <code key="type">{item.id}</code>, <code key="source">{item.sourcePackId}</code>])} />;
}
function TraitRows({ rows }: { rows: readonly RegisteredCultivatorTrait[] }) {
  return <DefinitionTable headers={['内容', '类别', '初始权重', '内容 ID', '来源']} rows={rows.map((item) => [<DefinitionIdentity key="id" name={item.name} id={item.id} />, CATEGORY_LABELS[item.category] ?? item.category, item.initialWeight, <code key="type">{item.id}</code>, <code key="source">{item.sourcePackId}</code>])} />;
}
function GenderRows({ rows }: { rows: readonly RegisteredGender[] }) {
  return <DefinitionTable headers={['内容', '初始权重', '可妊娠', '可授孕', '生育修正', '生育年龄', '来源']} rows={rows.map((item) => [<DefinitionIdentity key="id" name={item.name} id={item.id} />, item.initialWeight, item.canGestate ? '是' : '否', item.canImpregnate ? '是' : '否', item.fertilityModifier.toFixed(2), `${item.minParentAgeYears}-${item.maxParentAgeYears}`, <code key="source">{item.sourcePackId}</code>])} />;
}
function WeightedRows({ rows }: { rows: readonly (RegisteredGoal | RegisteredDecisionProfile)[] }) {
  return <DefinitionTable headers={['内容', '初始权重', '来源']} rows={rows.map((item) => [<DefinitionIdentity key="id" name={item.name} id={item.id} />, item.initialWeight, <code key="source">{item.sourcePackId}</code>])} />;
}
function WorldTagRows({ rows, catalog }: { rows: readonly RegisteredWorldTag[]; catalog: ContentCatalogSnapshot }) {
  return <DefinitionTable headers={['词条', '分组', '人物权重效果', '社会参数效果', '来源']} rows={rows.map((item) => [<DefinitionIdentity key="id" name={item.name} id={item.id} />, catalog.worldTagGroups.find((group) => group.id === item.groupId)?.name ?? item.groupId, item.weightEffects.length, item.socialEffects.length, <code key="source">{item.sourcePackId}</code>])} />;
}
function RuleTemplateRows({ rows }: { rows: readonly RegisteredRuleTemplate[] }) {
  return <DefinitionTable headers={['模板', '作用域', '触发器', '优先级', '条件 / 效果', '来源']} rows={rows.map((item) => [<DefinitionIdentity key="id" name={item.name} id={item.id} />, item.scope, item.trigger.kind, item.priority, `${item.conditions.length} / ${item.effects.length}`, <code key="source">{item.sourcePackId}</code>])} />;
}
function AssetRows({ rows }: { rows: readonly RegisteredCultivationAsset[] }) {
  return <DefinitionTable headers={['内容', '类别', '内容 ID', '来源']} rows={rows.map((item) => [<DefinitionIdentity key="id" name={item.name} id={item.id} />, CATEGORY_LABELS[item.category] ?? item.category, <code key="type">{item.id}</code>, <code key="source">{item.sourcePackId}</code>])} />;
}
function ExtensionRows({ rows }: { rows: readonly RegisteredConfigExtension[] }) {
  return <DefinitionTable headers={['内容', '版本', '创建世界时必需', '来源']} rows={rows.map((item) => [<DefinitionIdentity key="id" name={item.name} id={item.id} />, item.version, item.requiredByDefault ? '是' : '否', <code key="source">{item.sourcePackId}</code>])} />;
}

function DefinitionIdentity({ name, id }: { name: string; id: string }) {
  return <Stack spacing={0.25}><Typography variant="body2" fontWeight={700}>{name}</Typography><Typography variant="caption" component="code" color="secondary.light">{id}</Typography></Stack>;
}

function DefinitionTable({ headers, rows }: { headers: string[]; rows: ReactNode[][] }) {
  return <TableContainer><Table size="small" sx={{ minWidth: 760 }}><TableHead><TableRow>{headers.map((header) => <TableCell key={header} color="text.secondary">{header}</TableCell>)}</TableRow></TableHead><TableBody>{rows.map((row, index) => <TableRow hover key={index}>{row.map((cell, cellIndex) => <TableCell key={cellIndex}>{cell}</TableCell>)}</TableRow>)}</TableBody></Table>{rows.length === 0 && <EmptyState />}</TableContainer>;
}

function EmptyState() { return <Box sx={{ py: 8, textAlign: 'center' }}><Typography color="text.secondary">没有匹配的内容条目</Typography></Box>; }
