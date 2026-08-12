import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { CheckCircle2, FileCog, Fingerprint, Globe2, Landmark, ListTree, MapPinned, Package, Plus, RotateCcw, Save, ScrollText, Settings2, Sparkles, Trash2, Users, Weight, Workflow, X } from 'lucide-react';
import { Children, cloneElement, isValidElement, useMemo, useState, type Dispatch, type ReactElement, type ReactNode, type SetStateAction } from 'react';
import { dataPacksFromSnapshot, inspectDataPacks } from '../content/catalog';
import type { ContentCatalogSnapshot, DataPack } from '../content/types';

interface ContentPackEditorProps {
  catalog: ContentCatalogSnapshot;
  pack: DataPack;
  isNew?: boolean;
  onClose: () => void;
  onSave: (pack: DataPack) => Promise<boolean>;
  enabledPacks?: DataPack[];
  packEnabled?: boolean;
}

type DraftSetter = Dispatch<SetStateAction<DataPack>>;
type EditorPage = 'manifest' | 'weights' | 'realms' | 'resources' | 'factions' | 'locations' | 'terrains' | 'population' | 'genders' | 'traits' | 'assets' | 'goals' | 'profiles' | 'world-tags' | 'plans' | 'rules' | 'extensions';

const EDITOR_PAGES = [
  { id: 'manifest', label: '数据包信息', icon: Package, group: '设置' }, { id: 'weights', label: '初始权重', icon: Weight, group: '设置' },
  { id: 'realms', label: '境界', icon: Sparkles, group: '世界内容', key: 'realms' }, { id: 'resources', label: '资源', icon: ScrollText, group: '世界内容', key: 'resources' },
  { id: 'factions', label: '势力类型', icon: Landmark, group: '世界内容', key: 'factionTypes' }, { id: 'locations', label: '地点类型', icon: MapPinned, group: '世界内容', key: 'locationTypes' },
  { id: 'terrains', label: '地貌', icon: ListTree, group: '世界内容', key: 'terrainTypes' }, { id: 'population', label: '凡俗分类', icon: Users, group: '人物内容', key: 'populationTypes' },
  { id: 'genders', label: '性别', icon: Users, group: '人物内容', key: 'genders' }, { id: 'traits', label: '修士特质', icon: Fingerprint, group: '人物内容', key: 'cultivatorTraits' },
  { id: 'assets', label: '修炼资产', icon: ScrollText, group: '人物内容', key: 'cultivationAssets' }, { id: 'goals', label: '角色目标', icon: Sparkles, group: '决策与规则', key: 'goals' },
  { id: 'profiles', label: '决策档案', icon: Settings2, group: '决策与规则', key: 'decisionProfiles' }, { id: 'world-tags', label: '世界词条', icon: Globe2, group: '决策与规则' },
  { id: 'plans', label: '计划模板', icon: Workflow, group: '决策与规则', key: 'planTemplates' }, { id: 'rules', label: '天道模板', icon: Workflow, group: '决策与规则', key: 'ruleTemplates' },
  { id: 'extensions', label: '配置扩展', icon: FileCog, group: '扩展', key: 'configExtensions' },
] as const satisfies ReadonlyArray<{ id: EditorPage; label: string; icon: typeof Package; group: string; key?: keyof DataPack['content'] }>;

export function ContentPackEditor({ catalog, pack, isNew = false, onClose, onSave, enabledPacks = [pack], packEnabled = true }: ContentPackEditorProps) {
  const [draft, setDraft] = useState<DataPack>(() => structuredClone(pack));
  const [saving, setSaving] = useState(false);
  const [activePage, setActivePage] = useState<EditorPage>('manifest');
  const report = useMemo(() => {
    const installed = dataPacksFromSnapshot(catalog);
    const packs = installed.some((item) => item.manifest.id === draft.manifest.id)
      ? installed.map((item) => item.manifest.id === draft.manifest.id ? draft : item)
      : [...installed, draft];
    return inspectDataPacks(packs).report;
  }, [catalog, draft]);

  const save = async () => {
    if (!report.valid || saving) return;
    setSaving(true);
    const saved = await onSave(structuredClone(draft));
    setSaving(false);
    if (saved) onClose();
  };

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xl" aria-labelledby="content-pack-editor-title" PaperProps={{ sx: { height: { xs: '100%', sm: 'calc(100vh - 48px)' }, m: { xs: 0, sm: 3 }, maxWidth: 1500 } }}>
      <DialogTitle component="div" id="content-pack-editor-title" sx={{ pr: 7 }}>
        <Typography variant="overline" color="secondary.main">{isNew ? '新建数据包' : '数据包编辑器'}</Typography>
        <Typography variant="h6">{draft.manifest.name}</Typography>
        <Typography component="code" variant="caption" color="text.secondary">{draft.manifest.id}</Typography>
        <Tooltip title="关闭"><IconButton onClick={onClose} aria-label="关闭数据包编辑器" sx={{ position: 'absolute', right: 12, top: 12 }}><X size={20} /></IconButton></Tooltip>
      </DialogTitle>
      <DialogContent dividers sx={{ p: 0, overflow: 'hidden' }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '230px minmax(0, 1fr)' }, gridTemplateRows: { xs: 'auto minmax(0, 1fr)', md: 'minmax(0, 1fr)' }, height: '100%', minHeight: 0 }}>
          <Box component="nav" aria-label="数据包编辑章节" sx={{ borderRight: { md: 1 }, borderBottom: { xs: 1, md: 0 }, borderColor: 'divider', bgcolor: 'action.hover', p: 1, overflow: 'auto', display: { xs: 'flex', md: 'block' } }}>
            {Array.from(new Set(EDITOR_PAGES.map((item) => item.group))).map((group) => <Box key={group} sx={{ minWidth: { xs: 190, md: 0 }, mb: { md: 1 } }}>
              <Typography variant="overline" color="text.secondary" sx={{ display: 'block', px: 1, lineHeight: 2.5 }}>{group}</Typography>
              {EDITOR_PAGES.filter((item) => item.group === group).map((page) => {
                const { id, label, icon: Icon } = page;
                const count = 'key' in page ? (draft.content[page.key]?.length ?? 0) : id === 'world-tags' ? (draft.content.worldTagGroups?.length ?? 0) + (draft.content.worldTags?.length ?? 0) : undefined;
                return <Button key={id} fullWidth startIcon={<Icon size={17} />} variant={activePage === id ? 'contained' : 'text'} color={activePage === id ? 'primary' : 'inherit'} onClick={() => setActivePage(id)} sx={{ justifyContent: 'flex-start', mb: 0.5, px: 1.25 }}><Box component="span" flex={1} textAlign="left">{label}</Box>{count !== undefined && <Typography component="span" variant="caption" sx={{ opacity: 0.75 }}>{count}</Typography>}</Button>;
              })}
            </Box>)}
          </Box>
          <Box sx={{ minWidth: 0, minHeight: 0, overflow: 'auto' }}>
            {activePage === 'manifest' && <ManifestEditor draft={draft} setDraft={setDraft} isNew={isNew} />}
            {activePage === 'weights' && <InitialWeightEditor draft={draft} setDraft={setDraft} enabledPacks={enabledPacks} />}
            {activePage === 'realms' && <RealmEditor draft={draft} setDraft={setDraft} enabledPacks={enabledPacks} />}
            {activePage === 'resources' && <ResourceEditor draft={draft} setDraft={setDraft} />}
            {activePage === 'factions' && <FactionTypeEditor draft={draft} setDraft={setDraft} />}
            {activePage === 'locations' && <LocationTypeEditor draft={draft} setDraft={setDraft} />}
            {activePage === 'terrains' && <TerrainTypeEditor draft={draft} setDraft={setDraft} />}
            {activePage === 'population' && <PopulationTypeEditor draft={draft} setDraft={setDraft} enabledPacks={enabledPacks} />}
            {activePage === 'genders' && <GenderEditor draft={draft} setDraft={setDraft} enabledPacks={enabledPacks} />}
            {activePage === 'traits' && <CultivatorTraitEditor draft={draft} setDraft={setDraft} enabledPacks={enabledPacks} />}
            {activePage === 'assets' && <CultivationAssetEditor draft={draft} setDraft={setDraft} />}
            {activePage === 'goals' && <GoalEditor draft={draft} setDraft={setDraft} enabledPacks={enabledPacks} />}
            {activePage === 'profiles' && <DecisionProfileEditor draft={draft} setDraft={setDraft} enabledPacks={enabledPacks} />}
            {activePage === 'world-tags' && <WorldTagEditor draft={draft} setDraft={setDraft} catalog={catalog} />}
            {activePage === 'plans' && <PlanTemplateEditor draft={draft} setDraft={setDraft} />}
            {activePage === 'rules' && <RuleTemplateEditor draft={draft} setDraft={setDraft} />}
            {activePage === 'extensions' && <ConfigExtensionEditor draft={draft} setDraft={setDraft} />}
          </Box>
        </Box>
      </DialogContent>
      <DialogActions sx={{ justifyContent: 'space-between', px: 3, py: 1.5 }}>
        <Alert severity={report.valid ? 'success' : 'error'} variant="outlined" icon={report.valid ? <CheckCircle2 size={18} /> : undefined} sx={{ py: 0, '& .MuiAlert-message': { py: 0.5 } }}>
          {report.valid ? '数据包校验通过' : report.errors[0]?.message ?? '数据包校验失败'}
        </Alert>
        <Stack direction="row" spacing={1}>
          <Button startIcon={<RotateCcw size={17} />} onClick={() => setDraft(structuredClone(pack))}>重置</Button>
          <Button variant="contained" startIcon={<Save size={17} />} disabled={!report.valid || saving} onClick={() => void save()}>{saving ? '保存中' : '应用修改'}</Button>
        </Stack>
      </DialogActions>
    </Dialog>
  );
}

function ManifestEditor({ draft, setDraft, isNew }: { draft: DataPack; setDraft: DraftSetter; isNew: boolean }) {
  return (
    <EditorSection title="包信息" id="manifest">
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'minmax(180px, 1fr) minmax(180px, 1fr) 150px 130px' }, gap: 1.5 }}>
        <TextField label="数据包 ID" value={draft.manifest.id} disabled={!isNew} onChange={(event) => setDraft((current) => renamePackId(current, event.target.value))} />
        <TextField label="名称" value={draft.manifest.name} onChange={(event) => setDraft((current) => ({ ...current, manifest: { ...current.manifest, name: event.target.value } }))} />
        <TextField label="版本" value={draft.manifest.version} onChange={(event) => setDraft((current) => ({ ...current, manifest: { ...current.manifest, version: event.target.value } }))} />
        <TextField label="加载顺序" type="number" value={draft.manifest.loadOrder} onChange={(event) => setDraft((current) => ({ ...current, manifest: { ...current.manifest, loadOrder: Number(event.target.value) } }))} />
        <TextField label="描述" multiline minRows={2} value={draft.manifest.description ?? ''} onChange={(event) => setDraft((current) => ({ ...current, manifest: { ...current.manifest, description: event.target.value } }))} sx={{ gridColumn: '1 / -1' }} />
      </Box>
    </EditorSection>
  );
}

function totalFor(draft: DataPack, enabledPacks: DataPack[], key: 'realms' | 'genders' | 'goals' | 'decisionProfiles') {
  const packs = enabledPacks.filter((pack) => pack.manifest.id !== draft.manifest.id).concat(draft);
  const weights = packs.flatMap((pack) => key === 'realms' ? (pack.content.realms ?? []).map((item) => item.initialWeight)
    : key === 'genders' ? (pack.content.genders ?? []).map((item) => item.initialWeight)
      : key === 'goals' ? (pack.content.goals ?? []).map((item) => item.initialWeight)
        : (pack.content.decisionProfiles ?? []).map((item) => item.initialWeight));
  return weights.reduce((sum, value) => sum + value, 0);
}

function filteredTotalFor(draft: DataPack, enabledPacks: DataPack[], key: 'populationTypes' | 'cultivatorTraits', category: string) {
  const packs = enabledPacks.filter((pack) => pack.manifest.id !== draft.manifest.id).concat(draft);
  const weights = packs.flatMap((pack) => key === 'populationTypes'
    ? (pack.content.populationTypes ?? []).filter((item) => item.category === category).map((item) => item.initialWeight ?? 0)
    : (pack.content.cultivatorTraits ?? []).filter((item) => item.category === category).map((item) => item.initialWeight));
  return weights.reduce((sum, value) => sum + value, 0);
}

function WeightCell({ value, total }: { value: number; total: number }) {
  return <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>{total > 0 ? `${(value / total * 100).toFixed(2)}%` : '0.00%'}</Typography>;
}

function InitialWeightEditor({ draft, setDraft, enabledPacks }: { draft: DataPack; setDraft: DraftSetter; enabledPacks: DataPack[] }) {
  const collections = [
    ['realms', '境界', draft.content.realms ?? []],
    ['populationTypes', '种族', (draft.content.populationTypes ?? []).filter((item) => item.category === 'race')],
    ['genders', '性别', draft.content.genders ?? []],
    ['cultivatorTraits', '修士特质', draft.content.cultivatorTraits ?? []],
    ['goals', '角色目标', draft.content.goals ?? []],
    ['decisionProfiles', '决策档案', draft.content.decisionProfiles ?? []],
  ] as const;
  const changeWeight = (key: typeof collections[number][0], id: string, initialWeight: number) => setDraft((current) => {
    const values = [...(current.content[key] ?? [])] as Array<{ id: string; initialWeight?: number }>;
    const index = values.findIndex((item) => item.id === id);
    if (index >= 0) values[index] = { ...values[index]!, initialWeight };
    return { ...current, content: { ...current.content, [key]: values } };
  });
  return <EditorSection title="人物初始权重" id="content.initialWeights"><Stack spacing={1.5}>{collections.map(([key,label,items]) => items.length > 0 && <Box key={key}><Typography variant="body2" fontWeight={700} mb={0.75}>{label}</Typography><Box sx={{display:'grid',gridTemplateColumns:{xs:'1fr',sm:'repeat(2,minmax(0,1fr))',lg:'repeat(3,minmax(0,1fr))'},gap:1}}>{items.map((item)=><TextField key={item.id} label={item.name} helperText={item.id} type="number" value={item.initialWeight ?? 1} inputProps={{min:0,step:.01}} onChange={(event)=>changeWeight(key,item.id,Number(event.target.value))}/>)}</Box></Box>)}</Stack></EditorSection>;
}

function RealmEditor({ draft, setDraft, enabledPacks }: { draft: DataPack; setDraft: DraftSetter; enabledPacks: DataPack[] }) {
  const rows = draft.content.realms ?? [];
  const total = totalFor(draft, enabledPacks, 'realms');
  return (
    <EditorSection title="境界" id="content.realms" action={<AddDefinitionButton onClick={() => setDraft((current) => appendDefinition(current, 'realms', { id: nextDefinitionId(current, 'realm'), name: '新境界', initialWeight: 1, rank: Math.max(-1, ...(current.content.realms ?? []).map((item) => item.rank)) + 1, progressRequired: 1000, baseCultivationGain: 5, preparationTarget: 60, lifespanBonusYears: 0, breakthroughDifficulty: 1, cultivationDifficulty: 1, auraCost: 3 }))} />}>
      <DefinitionGrid columns={{ xs: '1fr', md: 'minmax(200px, 1.3fr) repeat(9, minmax(110px, 0.6fr)) 44px' }}>
        {rows.map((realm, index) => (
          <Box className="pack-definition-row" sx={{ display: 'contents' }} key={realm.id}>
            <DefinitionName id={realm.id} value={realm.name} onChange={(name) => setDraft((current) => updateAt(current, 'realms', index, { ...realm, name }))} />
            <TextField label="初始权重" helperText={<WeightCell value={realm.initialWeight} total={total} />} type="number" inputProps={{ min: 0, step: 0.01 }} value={realm.initialWeight} onChange={(event) => setDraft((current) => updateAt(current, 'realms', index, { ...realm, initialWeight: Number(event.target.value) }))} />
            <TextField label="层级" aria-label={`${realm.name}层级`} type="number" inputProps={{ min: 0 }} value={realm.rank} onChange={(event) => setDraft((current) => updateAt(current, 'realms', index, { ...realm, rank: Number(event.target.value) }))} />
            <TextField label="进度需求" type="number" inputProps={{ min: 1 }} value={realm.progressRequired} onChange={(event) => setDraft((current) => updateAt(current, 'realms', index, { ...realm, progressRequired: Number(event.target.value) }))} />
            <TextField label="基础修炼" type="number" inputProps={{ min: 0 }} value={realm.baseCultivationGain} onChange={(event) => setDraft((current) => updateAt(current, 'realms', index, { ...realm, baseCultivationGain: Number(event.target.value) }))} />
            <TextField label="准备目标" type="number" inputProps={{ min: 0 }} value={realm.preparationTarget} onChange={(event) => setDraft((current) => updateAt(current, 'realms', index, { ...realm, preparationTarget: Number(event.target.value) }))} />
            <TextField label="寿元增益" aria-label={`${realm.name}寿元增益`} type="number" value={realm.lifespanBonusYears} onChange={(event) => setDraft((current) => updateAt(current, 'realms', index, { ...realm, lifespanBonusYears: Number(event.target.value) }))} />
            <TextField label="突破难度" aria-label={`${realm.name}突破难度`} type="number" inputProps={{ min: 0.1, max: 10, step: 0.1 }} value={realm.breakthroughDifficulty} onChange={(event) => setDraft((current) => updateAt(current, 'realms', index, { ...realm, breakthroughDifficulty: Number(event.target.value) }))} />
            <TextField label="修炼难度" aria-label={`${realm.name}修炼难度`} type="number" inputProps={{ min: 0.1, step: 0.1 }} value={realm.cultivationDifficulty ?? 1} onChange={(event) => setDraft((current) => updateAt(current, 'realms', index, { ...realm, cultivationDifficulty: Number(event.target.value) }))} />
            <TextField label="灵气消耗" aria-label={`${realm.name}灵气消耗`} type="number" inputProps={{ min: 0 }} value={realm.auraCost ?? 3} onChange={(event) => setDraft((current) => updateAt(current, 'realms', index, { ...realm, auraCost: Number(event.target.value) }))} />
            <DeleteDefinitionButton name={realm.name} onClick={() => setDraft((current) => removeDefinition(current, 'realms', index))} />
          </Box>
        ))}
      </DefinitionGrid>
    </EditorSection>
  );
}

function ResourceEditor({ draft, setDraft }: { draft: DataPack; setDraft: DraftSetter }) {
  const rows = draft.content.resources ?? [];
  return (
    <EditorSection title="资源" id="content.resources" action={<AddDefinitionButton onClick={() => setDraft((current) => appendDefinition(current, 'resources', { id: nextDefinitionId(current, 'resource'), name: '新资源', category: 'artifact', baseValue: 1, renewable: false, productionRate: 0, regenerationRate: 0, consumptionRate: 0, marketPriceWeight: 1, cultivationPower: 0, breakthroughPower: 0, recoveryPower: 0 }))} />}>
      <DefinitionGrid columns={{ xs: '1fr', md: 'minmax(190px, 1.2fr) minmax(120px, 0.7fr) repeat(8, minmax(100px, 0.55fr)) 100px 44px' }}>
        {rows.map((resource, index) => (
          <Box className="pack-definition-row" sx={{ display: 'contents' }} key={resource.id}>
            <DefinitionName id={resource.id} value={resource.name} onChange={(name) => setDraft((current) => updateAt(current, 'resources', index, { ...resource, name }))} />
            <SelectField label="类别" ariaLabel={`${resource.name}类别`} value={resource.category} onChange={(value) => setDraft((current) => updateAt(current, 'resources', index, { ...resource, category: value as typeof resource.category }))} options={[['currency', '通货'], ['herb', '灵植'], ['ore', '矿物'], ['artifact', '法宝'], ['knowledge', '传承']]} />
            <TextField label="基础价值" aria-label={`${resource.name}基础价值`} type="number" value={resource.baseValue} onChange={(event) => setDraft((current) => updateAt(current, 'resources', index, { ...resource, baseValue: Number(event.target.value) }))} />
            <TextField label="产出率" aria-label={`${resource.name}产出率`} type="number" inputProps={{ min: 0, step: 0.001 }} value={resource.productionRate ?? 0} onChange={(event) => setDraft((current) => updateAt(current, 'resources', index, { ...resource, productionRate: Number(event.target.value) }))} />
            <TextField label="再生率" aria-label={`${resource.name}再生率`} type="number" inputProps={{ min: 0, step: 0.001 }} value={resource.regenerationRate ?? 0} onChange={(event) => setDraft((current) => updateAt(current, 'resources', index, { ...resource, regenerationRate: Number(event.target.value) }))} />
            <TextField label="消耗率" aria-label={`${resource.name}消耗率`} type="number" inputProps={{ min: 0, step: 0.001 }} value={resource.consumptionRate ?? 0} onChange={(event) => setDraft((current) => updateAt(current, 'resources', index, { ...resource, consumptionRate: Number(event.target.value) }))} />
            <TextField label="价格权重" aria-label={`${resource.name}价格权重`} type="number" inputProps={{ min: 0, step: 0.05 }} value={resource.marketPriceWeight ?? 1} onChange={(event) => setDraft((current) => updateAt(current, 'resources', index, { ...resource, marketPriceWeight: Number(event.target.value) }))} />
            <TextField label="修炼效力" type="number" inputProps={{ min: 0, step: 0.1 }} value={resource.cultivationPower ?? 0} onChange={(event) => setDraft((current) => updateAt(current, 'resources', index, { ...resource, cultivationPower: Number(event.target.value) }))} />
            <TextField label="突破效力" type="number" inputProps={{ min: 0, step: 0.1 }} value={resource.breakthroughPower ?? 0} onChange={(event) => setDraft((current) => updateAt(current, 'resources', index, { ...resource, breakthroughPower: Number(event.target.value) }))} />
            <TextField label="恢复效力" type="number" inputProps={{ min: 0, step: 0.1 }} value={resource.recoveryPower ?? 0} onChange={(event) => setDraft((current) => updateAt(current, 'resources', index, { ...resource, recoveryPower: Number(event.target.value) }))} />
            <FormControlLabel sx={{ m: 0, justifySelf: 'start' }} control={<Checkbox checked={resource.renewable} onChange={(event) => setDraft((current) => updateAt(current, 'resources', index, { ...resource, renewable: event.target.checked }))} />} label="可再生" />
            <DeleteDefinitionButton name={resource.name} onClick={() => setDraft((current) => removeDefinition(current, 'resources', index))} />
          </Box>
        ))}
      </DefinitionGrid>
    </EditorSection>
  );
}

function FactionTypeEditor({ draft, setDraft }: { draft: DataPack; setDraft: DraftSetter }) {
  const rows = draft.content.factionTypes ?? [];
  return (
    <EditorSection title="势力类型" id="content.factionTypes" action={<AddDefinitionButton onClick={() => setDraft((current) => appendDefinition(current, 'factionTypes', { id: nextDefinitionId(current, 'faction_type'), name: '新势力类型', governance: 'hierarchy', recruitmentBias: 1, memberUpkeep: 10, cultivationSupport: 1 }))} />}>
      <DefinitionGrid columns={{ xs: '1fr', md: 'minmax(210px, 1.3fr) minmax(150px, 0.8fr) repeat(3, minmax(120px, 0.65fr)) 44px' }}>
        {rows.map((faction, index) => (
          <Box className="pack-definition-row" sx={{ display: 'contents' }} key={faction.id}>
            <DefinitionName id={faction.id} value={faction.name} onChange={(name) => setDraft((current) => updateAt(current, 'factionTypes', index, { ...faction, name }))} />
            <SelectField label="治理结构" ariaLabel={`${faction.name}治理结构`} value={faction.governance} onChange={(value) => setDraft((current) => updateAt(current, 'factionTypes', index, { ...faction, governance: value as typeof faction.governance }))} options={[['hierarchy', '层级制'], ['family', '宗族制'], ['council', '议事制'], ['independent', '独立']]} />
            <TextField label="招募倾向" aria-label={`${faction.name}招募倾向`} type="number" inputProps={{ min: 0, step: 0.01 }} value={faction.recruitmentBias} onChange={(event) => setDraft((current) => updateAt(current, 'factionTypes', index, { ...faction, recruitmentBias: Number(event.target.value) }))} />
            <TextField label="成员维持" aria-label={`${faction.name}成员维持`} type="number" inputProps={{ min: 0 }} value={faction.memberUpkeep ?? 10} onChange={(event) => setDraft((current) => updateAt(current, 'factionTypes', index, { ...faction, memberUpkeep: Number(event.target.value) }))} />
            <TextField label="培养支持" aria-label={`${faction.name}培养支持`} type="number" inputProps={{ min: 0, step: 0.05 }} value={faction.cultivationSupport ?? 0} onChange={(event) => setDraft((current) => updateAt(current, 'factionTypes', index, { ...faction, cultivationSupport: Number(event.target.value) }))} />
            <DeleteDefinitionButton name={faction.name} onClick={() => setDraft((current) => removeDefinition(current, 'factionTypes', index))} />
          </Box>
        ))}
      </DefinitionGrid>
    </EditorSection>
  );
}

function LocationTypeEditor({ draft, setDraft }: { draft: DataPack; setDraft: DraftSetter }) {
  const rows = draft.content.locationTypes ?? [];
  return (
    <EditorSection title="地点类型" id="content.locationTypes" action={<AddDefinitionButton onClick={() => setDraft((current) => appendDefinition(current, 'locationTypes', { id: nextDefinitionId(current, 'location_type'), name: '新地点类型', category: 'exploration', baseDanger: 20, defaultVisibility: 'public', discoveryDifficulty: 40, travelRiskModifier: 1, controlWeight: 1, productionModifier: 1, prosperityCoefficient: 0, dangerCoefficient: 0 }))} />}>
      <DefinitionGrid columns={{ xs: '1fr', md: 'minmax(210px, 1.4fr) minmax(130px, 0.8fr) repeat(5, minmax(110px, 0.65fr)) 44px' }}>
        {rows.map((location, index) => (
          <Box className="pack-definition-row" sx={{ display: 'contents' }} key={location.id}>
            <DefinitionName id={location.id} value={location.name} onChange={(name) => setDraft((current) => updateAt(current, 'locationTypes', index, { ...location, name }))} />
            <SelectField label="类别" ariaLabel={`${location.name}类别`} value={location.category} onChange={(value) => setDraft((current) => updateAt(current, 'locationTypes', index, { ...location, category: value as typeof location.category }))} options={[['settlement', '聚居'], ['faction', '势力'], ['commerce', '商贸'], ['resource', '资源'], ['exploration', '探索']]} />
            <TextField label="基础危险" aria-label={`${location.name}基础危险`} type="number" inputProps={{ min: 0, max: 100 }} value={location.baseDanger} onChange={(event) => setDraft((current) => updateAt(current, 'locationTypes', index, { ...location, baseDanger: Number(event.target.value) }))} />
            <SelectField label="默认可见性" ariaLabel={`${location.name}默认可见性`} value={location.defaultVisibility ?? 'public'} onChange={(value) => setDraft((current) => updateAt(current, 'locationTypes', index, { ...location, defaultVisibility: value as 'public' | 'hidden' }))} options={[["public", "公开"], ["hidden", "隐藏"]]} />
            <TextField label="发现难度" aria-label={`${location.name}发现难度`} type="number" inputProps={{ min: 0, max: 100 }} value={location.discoveryDifficulty ?? 40} onChange={(event) => setDraft((current) => updateAt(current, 'locationTypes', index, { ...location, discoveryDifficulty: Number(event.target.value) }))} />
            <TextField label="旅行风险" aria-label={`${location.name}旅行风险`} type="number" inputProps={{ min: 0, step: 0.05 }} value={location.travelRiskModifier ?? 1} onChange={(event) => setDraft((current) => updateAt(current, 'locationTypes', index, { ...location, travelRiskModifier: Number(event.target.value) }))} />
            <TextField label="控制权重" aria-label={`${location.name}控制权重`} type="number" inputProps={{ min: 0, step: 0.5 }} value={location.controlWeight ?? 1} onChange={(event) => setDraft((current) => updateAt(current, 'locationTypes', index, { ...location, controlWeight: Number(event.target.value) }))} />
            <DeleteDefinitionButton name={location.name} onClick={() => setDraft((current) => removeDefinition(current, 'locationTypes', index))} />
          </Box>
        ))}
      </DefinitionGrid>
    </EditorSection>
  );
}

function TerrainTypeEditor({ draft, setDraft }: { draft: DataPack; setDraft: DraftSetter }) {
  const rows = draft.content.terrainTypes ?? [];
  return <EditorSection title="地貌类型" id="content.terrainTypes" action={<AddDefinitionButton onClick={() => setDraft((current) => appendDefinition(current, 'terrainTypes', { id: nextDefinitionId(current, 'terrain'), name: '新地貌', movementCost: 1, habitability: 1, dangerModifier: 0 }))} />}>
    <DefinitionGrid columns={{ xs: '1fr', md: 'minmax(220px, 1.5fr) repeat(3, minmax(140px, 0.7fr)) 44px' }}>
      {rows.map((terrain, index) => <Box className="pack-definition-row" sx={{ display: 'contents' }} key={terrain.id}>
        <DefinitionName id={terrain.id} value={terrain.name} onChange={(name) => setDraft((current) => updateAt(current, 'terrainTypes', index, { ...terrain, name }))} />
        <TextField label="移动成本" type="number" inputProps={{ min: 0.1, step: 0.05 }} value={terrain.movementCost} onChange={(event) => setDraft((current) => updateAt(current, 'terrainTypes', index, { ...terrain, movementCost: Number(event.target.value) }))} />
        <TextField label="宜居系数" type="number" inputProps={{ min: 0, step: 0.05 }} value={terrain.habitability} onChange={(event) => setDraft((current) => updateAt(current, 'terrainTypes', index, { ...terrain, habitability: Number(event.target.value) }))} />
        <TextField label="危险修正" type="number" inputProps={{ step: 0.01 }} value={terrain.dangerModifier} onChange={(event) => setDraft((current) => updateAt(current, 'terrainTypes', index, { ...terrain, dangerModifier: Number(event.target.value) }))} />
        <DeleteDefinitionButton name={terrain.name} onClick={() => setDraft((current) => removeDefinition(current, 'terrainTypes', index))} />
      </Box>)}
    </DefinitionGrid>
  </EditorSection>;
}

function PopulationTypeEditor({ draft, setDraft, enabledPacks }: { draft: DataPack; setDraft: DraftSetter; enabledPacks: DataPack[] }) {
  const rows = draft.content.populationTypes ?? [];
  return <EditorSection title="凡俗分类" id="content.populationTypes" action={<AddDefinitionButton onClick={() => setDraft((current) => appendDefinition(current, 'populationTypes', { id: nextDefinitionId(current, 'population_type'), name: '新凡俗分类', category: 'race' }))} />}>
    <DefinitionGrid columns={{ xs: '1fr', md: 'minmax(240px, 1.5fr) minmax(180px, 0.8fr) 130px 44px' }}>
      {rows.map((item, index) => <Box className="pack-definition-row" sx={{ display: 'contents' }} key={item.id}>
        <DefinitionName id={item.id} value={item.name} onChange={(name) => setDraft((current) => updateAt(current, 'populationTypes', index, { ...item, name }))} />
        <SelectField label="类别" ariaLabel={`${item.name}类别`} value={item.category} onChange={(category) => setDraft((current) => updateAt(current, 'populationTypes', index, { ...item, category: category as typeof item.category }))} options={[['race', '种族'], ['occupation', '职业'], ['social-class', '社会阶层']]} />
        <TextField label="初始权重" helperText={item.category === 'race' ? <WeightCell value={item.initialWeight ?? 1} total={filteredTotalFor(draft, enabledPacks, 'populationTypes', 'race')} /> : undefined} type="number" disabled={item.category !== 'race'} inputProps={{ min: 0, step: 0.01 }} value={item.category === 'race' ? item.initialWeight ?? 1 : ''} onChange={(event) => setDraft((current) => updateAt(current, 'populationTypes', index, { ...item, initialWeight: Number(event.target.value) }))} />
        <DeleteDefinitionButton name={item.name} onClick={() => setDraft((current) => removeDefinition(current, 'populationTypes', index))} />
      </Box>)}
    </DefinitionGrid>
  </EditorSection>;
}

function CultivatorTraitEditor({ draft, setDraft, enabledPacks }: { draft: DataPack; setDraft: DraftSetter; enabledPacks: DataPack[] }) {
  const rows = draft.content.cultivatorTraits ?? [];
  const numericFields = [
    ['initialWeight', '初始权重'],
    ['cultivationModifier', '修炼修正'],
    ['breakthroughModifier', '突破修正'],
    ['recoveryModifier', '恢复修正'],
    ['fertilityModifier', '生育修正'],
    ['inheritanceWeight', '遗传权重'],
    ['autonomy', '自主性'],
    ['obedience', '服从性'],
    ['sociability', '社交倾向'],
    ['grudge', '记仇倾向'],
    ['aggression', '攻击性'],
    ['provocation', '挑衅倾向'],
    ['cruelty', '残酷倾向'],
    ['honor', '荣誉感'],
    ['greed', '贪婪倾向'],
    ['socialDarwinismAffinity', '弱肉强食倾向'],
  ] as const;
  return <EditorSection title="修士特质" id="content.cultivatorTraits" action={<AddDefinitionButton onClick={() => setDraft((current) => appendDefinition(current, 'cultivatorTraits', { id: nextDefinitionId(current, 'trait'), name: '新修士特质', category: 'personality', initialWeight: 1 }))} />}>
    <DefinitionGrid columns={{ xs: '1fr', md: 'minmax(220px, 1.2fr) 150px repeat(16, minmax(100px, .55fr)) 44px' }}>
      {rows.map((item, index) => <Box className="pack-definition-row" sx={{ display: 'contents' }} key={item.id}>
        <DefinitionName id={item.id} value={item.name} onChange={(name) => setDraft((current) => updateAt(current, 'cultivatorTraits', index, { ...item, name }))} />
        <SelectField label="类别" ariaLabel={`${item.name}类别`} value={item.category} onChange={(category) => setDraft((current) => updateAt(current, 'cultivatorTraits', index, { ...item, category: category as typeof item.category }))} options={[['spirit-root', '灵根'], ['constitution', '体质'], ['personality', '性格']]} />
        {numericFields.map(([key, label]) => <TextField key={key} label={label} helperText={key === 'initialWeight' ? <WeightCell value={item.initialWeight} total={filteredTotalFor(draft, enabledPacks, 'cultivatorTraits', item.category)} /> : undefined} type="number" inputProps={{ step: 0.05 }} value={item[key] ?? (['autonomy', 'obedience', 'sociability', 'grudge'].includes(key) ? 0.5 : 1)} onChange={(event) => setDraft((current) => updateAt(current, 'cultivatorTraits', index, { ...item, [key]: Number(event.target.value) }))} />)}
        <DeleteDefinitionButton name={item.name} onClick={() => setDraft((current) => removeDefinition(current, 'cultivatorTraits', index))} />
      </Box>)}
    </DefinitionGrid>
  </EditorSection>;
}

function CultivationAssetEditor({ draft, setDraft }: { draft: DataPack; setDraft: DraftSetter }) {
  const rows = draft.content.cultivationAssets ?? [];
  const multiplierFields = [['cultivationMultiplier', '修炼倍率'], ['breakthroughMultiplier', '突破倍率'], ['auraEfficiency', '灵气效率']] as const;
  return <EditorSection title="修炼资产" id="content.cultivationAssets" action={<AddDefinitionButton onClick={() => setDraft((current) => appendDefinition(current, 'cultivationAssets', { id: nextDefinitionId(current, 'asset'), name: '新修炼资产', category: 'item' }))} />}>
    <DefinitionGrid columns={{ xs: '1fr', md: 'minmax(220px, 1.2fr) 140px repeat(5, 100px) 44px' }}>
      {rows.map((item, index) => <Box className="pack-definition-row" sx={{ display: 'contents' }} key={item.id}>
        <DefinitionName id={item.id} value={item.name} onChange={(name) => setDraft((current) => updateAt(current, 'cultivationAssets', index, { ...item, name }))} />
        <SelectField label="类别" ariaLabel={`${item.name}类别`} value={item.category} onChange={(category) => setDraft((current) => updateAt(current, 'cultivationAssets', index, { ...item, category: category as typeof item.category }))} options={[['technique', '功法'], ['spell', '法术'], ['item', '物品']]} />
        {multiplierFields.map(([key, label]) => <TextField key={key} label={label} type="number" inputProps={{ step: 0.05 }} value={item[key] ?? 1} onChange={(event) => setDraft((current) => updateAt(current, 'cultivationAssets', index, { ...item, [key]: Number(event.target.value) }))} />)}
        <TextField label="学习月份" type="number" value={item.learningMonths ?? 1} onChange={(event) => setDraft((current) => updateAt(current, 'cultivationAssets', index, { ...item, learningMonths: Number(event.target.value) }))} />
        <TextField label="学习成本" type="number" value={item.learningCost ?? 0} onChange={(event) => setDraft((current) => updateAt(current, 'cultivationAssets', index, { ...item, learningCost: Number(event.target.value) }))} />
        <DeleteDefinitionButton name={item.name} onClick={() => setDraft((current) => removeDefinition(current, 'cultivationAssets', index))} />
      </Box>)}
    </DefinitionGrid>
  </EditorSection>;
}

function GenderEditor({ draft, setDraft, enabledPacks }: { draft: DataPack; setDraft: DraftSetter; enabledPacks: DataPack[] }) {
  const rows = draft.content.genders ?? [];
  const total = totalFor(draft, enabledPacks, 'genders');
  return <EditorSection title="性别" id="content.genders" action={<AddDefinitionButton onClick={() => setDraft((current) => appendDefinition(current, 'genders', { id: nextDefinitionId(current, 'gender'), name: '新性别', initialWeight: 1, canGestate: false, canImpregnate: false, fertilityModifier: 1, minParentAgeYears: 18, maxParentAgeYears: 60 }))} />}><DefinitionGrid columns={{ xs: '1fr', md: 'minmax(220px, 1.2fr) 120px 130px 130px repeat(3, 110px) 44px' }}>{rows.map((item, index) => <Box className="pack-definition-row" sx={{ display: 'contents' }} key={item.id}><DefinitionName id={item.id} value={item.name} onChange={(name) => setDraft((current) => updateAt(current, 'genders', index, { ...item, name }))} /><TextField label="初始权重" helperText={<WeightCell value={item.initialWeight} total={total} />} type="number" inputProps={{ min: 0, step: 0.01 }} value={item.initialWeight} onChange={(event) => setDraft((current) => updateAt(current, 'genders', index, { ...item, initialWeight: Number(event.target.value) }))} /><FormControlLabel control={<Checkbox checked={item.canGestate} onChange={(event) => setDraft((current) => updateAt(current, 'genders', index, { ...item, canGestate: event.target.checked }))} />} label="可妊娠" /><FormControlLabel control={<Checkbox checked={item.canImpregnate} onChange={(event) => setDraft((current) => updateAt(current, 'genders', index, { ...item, canImpregnate: event.target.checked }))} />} label="可授孕" /><TextField label="生育修正" type="number" value={item.fertilityModifier} onChange={(event) => setDraft((current) => updateAt(current, 'genders', index, { ...item, fertilityModifier: Number(event.target.value) }))} /><TextField label="最低年龄" type="number" value={item.minParentAgeYears} onChange={(event) => setDraft((current) => updateAt(current, 'genders', index, { ...item, minParentAgeYears: Number(event.target.value) }))} /><TextField label="最高年龄" type="number" value={item.maxParentAgeYears} onChange={(event) => setDraft((current) => updateAt(current, 'genders', index, { ...item, maxParentAgeYears: Number(event.target.value) }))} /><DeleteDefinitionButton name={item.name} onClick={() => setDraft((current) => removeDefinition(current, 'genders', index))} /></Box>)}</DefinitionGrid></EditorSection>;
}

function GoalEditor({ draft, setDraft, enabledPacks }: { draft: DataPack; setDraft: DraftSetter; enabledPacks: DataPack[] }) {
  const rows = draft.content.goals ?? []; const fields = [['survival','生存'],['cultivation','修炼'],['safety','安全'],['wealth','财富'],['status','地位'],['relationship','关系'],['goal','目标一致性']] as const;
  const total = totalFor(draft, enabledPacks, 'goals');
  return <EditorSection title="角色目标" id="content.goals" action={<AddDefinitionButton onClick={() => setDraft((current) => appendDefinition(current, 'goals', { id: nextDefinitionId(current, 'goal'), name: '新目标', initialWeight: 1, utilityWeights: { survival: 1, cultivation: 1, safety: 1, wealth: 1, status: 1, relationship: 1, goal: 1 } }))} />}><DefinitionGrid columns={{ xs: '1fr', md: 'minmax(200px, 1.2fr) 120px repeat(7, minmax(90px, .5fr)) 44px' }}>{rows.map((item,index) => <Box key={item.id} sx={{ display: 'contents' }}><DefinitionName id={item.id} value={item.name} onChange={(name) => setDraft((current) => updateAt(current,'goals',index,{...item,name}))} /><TextField label="初始权重" helperText={<WeightCell value={item.initialWeight} total={total} />} type="number" inputProps={{ min: 0, step: 0.01 }} value={item.initialWeight} onChange={(event) => setDraft((current) => updateAt(current,'goals',index,{...item,initialWeight:Number(event.target.value)}))} />{fields.map(([key,label]) => <TextField key={key} label={label} type="number" inputProps={{ step: .1 }} value={item.utilityWeights[key]} onChange={(event) => setDraft((current) => updateAt(current,'goals',index,{...item,utilityWeights:{...item.utilityWeights,[key]:Number(event.target.value)}}))} />)}<DeleteDefinitionButton name={item.name} onClick={() => setDraft((current) => removeDefinition(current,'goals',index))} /></Box>)}</DefinitionGrid></EditorSection>;
}

function DecisionProfileEditor({ draft, setDraft, enabledPacks }: { draft: DataPack; setDraft: DraftSetter; enabledPacks: DataPack[] }) {
  const rows = draft.content.decisionProfiles ?? []; const fields = [['riskAversion','风险厌恶'],['relationshipSensitivity','关系敏感度'],['planSwitchCost','计划切换成本'],['minimumAcceptedScore','最低接受分']] as const;
  const total = totalFor(draft, enabledPacks, 'decisionProfiles');
  return <EditorSection title="决策档案" id="content.decisionProfiles" action={<AddDefinitionButton onClick={() => setDraft((current) => appendDefinition(current,'decisionProfiles',{ id: nextDefinitionId(current,'decision_profile'), name:'新决策档案', initialWeight:1, riskAversion:1, relationshipSensitivity:1, planSwitchCost:8, minimumAcceptedScore:0 }))} />}><DefinitionGrid columns={{xs:'1fr',md:'minmax(220px,1.4fr) 120px repeat(4,minmax(130px,.7fr)) 44px'}}>{rows.map((item,index) => <Box key={item.id} sx={{display:'contents'}}><DefinitionName id={item.id} value={item.name} onChange={(name) => setDraft((current) => updateAt(current,'decisionProfiles',index,{...item,name}))} /><TextField label="初始权重" helperText={<WeightCell value={item.initialWeight} total={total} />} type="number" inputProps={{ min: 0, step: 0.01 }} value={item.initialWeight} onChange={(event) => setDraft((current) => updateAt(current,'decisionProfiles',index,{...item,initialWeight:Number(event.target.value)}))} />{fields.map(([key,label]) => <TextField key={key} label={label} type="number" inputProps={{step:.1}} value={item[key]} onChange={(event) => setDraft((current) => updateAt(current,'decisionProfiles',index,{...item,[key]:Number(event.target.value)}))} />)}<DeleteDefinitionButton name={item.name} onClick={() => setDraft((current) => removeDefinition(current,'decisionProfiles',index))} /></Box>)}</DefinitionGrid></EditorSection>;
}

function WorldTagEditor({ draft, setDraft, catalog }: { draft: DataPack; setDraft: DraftSetter; catalog: ContentCatalogSnapshot }) {
  const groups = draft.content.worldTagGroups ?? [];
  const tags = draft.content.worldTags ?? [];
  const allGroups = [...catalog.worldTagGroups.filter((item) => item.sourcePackId !== draft.manifest.id), ...groups];
  const categoryOptions: Array<[string,string]> = [['realm','境界'],['race','种族'],['gender','性别'],['spirit-root','灵根'],['constitution','体质'],['personality','性格'],['goal','角色目标'],['decision-profile','决策档案']];
  const socialOptions: Array<[string,string]> = [['overallDanger','整体危险'],['socialDarwinismProbability','社会达尔文'],['profitLethalIntentProbability','利益致死'],['conflictFrequency','冲突频率'],['cooperationRate','合作倾向'],['orderStrength','秩序强度'],['wealthInequality','财富不平等'],['resourceCompetition','资源竞争'],['populationMobility','人口流动']];
  const availableIds = (category: string) => category === 'realm' ? catalog.realms : category === 'race' ? catalog.populationTypes.filter((item) => item.category === 'race') : category === 'gender' ? catalog.genders : category === 'goal' ? catalog.goals : category === 'decision-profile' ? catalog.decisionProfiles : catalog.cultivatorTraits.filter((item) => item.category === category);
  return <EditorSection title="世界词条" id="content.worldTags" action={<Stack direction="row" spacing={1}><Button size="small" startIcon={<Plus size={16} />} onClick={() => setDraft((current) => appendDefinition(current,'worldTagGroups',{ id:nextDefinitionId(current,'tag_group'),name:'新词条组',selection:'multiple' }))}>新建分组</Button><Button size="small" startIcon={<Plus size={16} />} disabled={allGroups.length === 0} onClick={() => setDraft((current) => appendDefinition(current,'worldTags',{ id:nextDefinitionId(current,'world_tag'),name:'新世界词条',groupId:allGroups[0]!.id,description:'',weightEffects:[],socialEffects:[] }))}>新建词条</Button></Stack>}>
    <Stack spacing={1.5}>{groups.map((group,index) => <Paper key={group.id} variant="outlined" sx={{p:1}}><Stack direction={{xs:'column',sm:'row'}} spacing={1}><DefinitionName id={group.id} value={group.name} onChange={(name)=>setDraft((current)=>updateAt(current,'worldTagGroups',index,{...group,name}))}/><SelectField label="选择方式" ariaLabel={group.id+'选择方式'} value={group.selection} onChange={(selection)=>setDraft((current)=>updateAt(current,'worldTagGroups',index,{...group,selection:selection as typeof group.selection}))} options={[[ 'single','单选'],['multiple','多选']]}/><DeleteDefinitionButton name={group.name} onClick={()=>setDraft((current)=>removeDefinition(current,'worldTagGroups',index))}/></Stack></Paper>)}
    {tags.map((tag,index) => <Paper key={tag.id} variant="outlined" sx={{p:1.25}}><Stack spacing={1}><Stack direction={{xs:'column',sm:'row'}} spacing={1}><DefinitionName id={tag.id} value={tag.name} onChange={(name)=>setDraft((current)=>updateAt(current,'worldTags',index,{...tag,name}))}/><SelectField label="所属分组" ariaLabel={tag.id+'所属分组'} value={tag.groupId} onChange={(groupId)=>setDraft((current)=>updateAt(current,'worldTags',index,{...tag,groupId}))} options={allGroups.map((item)=>[item.id,item.name])}/><DeleteDefinitionButton name={tag.name} onClick={()=>setDraft((current)=>removeDefinition(current,'worldTags',index))}/></Stack><TextField label="影响说明" value={tag.description ?? ''} onChange={(event)=>setDraft((current)=>updateAt(current,'worldTags',index,{...tag,description:event.target.value}))}/>
      {tag.weightEffects.map((effect,effectIndex)=><Stack key={'weight-'+effectIndex} direction={{xs:'column',md:'row'}} spacing={1}><SelectField label="人物分类" ariaLabel={tag.id+'人物分类'} value={effect.category} onChange={(category)=>setDraft((current)=>updateAt(current,'worldTags',index,{...tag,weightEffects:tag.weightEffects.map((item,i)=>i===effectIndex?{...item,category:category as typeof item.category,contentId:availableIds(category)[0]?.id ?? ''}:item)}))} options={categoryOptions}/><SelectField label="目标条目" ariaLabel={tag.id+'目标条目'} value={effect.contentId} onChange={(contentId)=>setDraft((current)=>updateAt(current,'worldTags',index,{...tag,weightEffects:tag.weightEffects.map((item,i)=>i===effectIndex?{...item,contentId}:item)}))} options={availableIds(effect.category).map((item)=>[item.id,item.name])}/><TextField label="倍率" type="number" value={effect.multiplier} inputProps={{min:0,max:10,step:.05}} onChange={(event)=>setDraft((current)=>updateAt(current,'worldTags',index,{...tag,weightEffects:tag.weightEffects.map((item,i)=>i===effectIndex?{...item,multiplier:Number(event.target.value)}:item)}))}/><DeleteDefinitionButton name="人物效果" onClick={()=>setDraft((current)=>updateAt(current,'worldTags',index,{...tag,weightEffects:tag.weightEffects.filter((_,i)=>i!==effectIndex)}))}/></Stack>)}
      {tag.socialEffects.map((effect,effectIndex)=><Stack key={'social-'+effectIndex} direction={{xs:'column',md:'row'}} spacing={1}><SelectField label="社会参数" ariaLabel={tag.id+'社会参数'} value={effect.field} onChange={(field)=>setDraft((current)=>updateAt(current,'worldTags',index,{...tag,socialEffects:tag.socialEffects.map((item,i)=>i===effectIndex?{...item,field:field as typeof item.field}:item)}))} options={socialOptions}/><TextField label="倍率" type="number" value={effect.multiplier ?? 1} inputProps={{min:0,max:10,step:.05}} onChange={(event)=>setDraft((current)=>updateAt(current,'worldTags',index,{...tag,socialEffects:tag.socialEffects.map((item,i)=>i===effectIndex?{...item,multiplier:Number(event.target.value)}:item)}))}/><TextField label="增量" type="number" value={effect.delta ?? 0} inputProps={{step:.05}} onChange={(event)=>setDraft((current)=>updateAt(current,'worldTags',index,{...tag,socialEffects:tag.socialEffects.map((item,i)=>i===effectIndex?{...item,delta:Number(event.target.value)}:item)}))}/><DeleteDefinitionButton name="社会效果" onClick={()=>setDraft((current)=>updateAt(current,'worldTags',index,{...tag,socialEffects:tag.socialEffects.filter((_,i)=>i!==effectIndex)}))}/></Stack>)}
      <Stack direction="row" spacing={1}><Button size="small" onClick={()=>setDraft((current)=>updateAt(current,'worldTags',index,{...tag,weightEffects:[...tag.weightEffects,{category:'personality',contentId:catalog.cultivatorTraits.find((item)=>item.category==='personality')?.id ?? '',multiplier:1}]}))}>添加人物权重效果</Button><Button size="small" onClick={()=>setDraft((current)=>updateAt(current,'worldTags',index,{...tag,socialEffects:[...tag.socialEffects,{field:'conflictFrequency',multiplier:1}]}))}>添加社会参数效果</Button></Stack></Stack></Paper>)}</Stack>
  </EditorSection>;
}

function PlanTemplateEditor({ draft, setDraft }: { draft: DataPack; setDraft: DraftSetter }) {
  const rows = draft.content.planTemplates ?? [];
  return <EditorSection title="计划模板" id="content.planTemplates" action={<AddDefinitionButton onClick={() => setDraft((current) => appendDefinition(current,'planTemplates',{ id: nextDefinitionId(current,'plan'), name:'新计划', category:'relationship', goalIds:[], steps:[{id:'step-1',action:'befriend'}], timeoutMonths:24, retryLimit:3 }))} />}><DefinitionGrid columns={{xs:'1fr',md:'minmax(210px,1.2fr) 150px minmax(180px,1fr) minmax(220px,1.2fr) 110px 90px 44px'}}>{rows.map((item,index) => <Box key={item.id} sx={{display:'contents'}}><DefinitionName id={item.id} value={item.name} onChange={(name) => setDraft((current) => updateAt(current,'planTemplates',index,{...item,name}))} /><SelectField label="类别" ariaLabel={item.id+'类别'} value={item.category} onChange={(category) => setDraft((current) => updateAt(current,'planTemplates',index,{...item,category:category as typeof item.category}))} options={[[ 'breakthrough','突破准备'],['recovery','伤病恢复'],['relocation','迁居避险'],['wealth','财富积累'],['faction','势力事务'],['relationship','关系维护']]} /><TextField label="适用目标 ID（逗号分隔）" value={item.goalIds.join(',')} onChange={(event) => setDraft((current) => updateAt(current,'planTemplates',index,{...item,goalIds:event.target.value.split(',').map((value)=>value.trim()).filter(Boolean)}))} /><TextField label="步骤动作键（逗号分隔）" value={item.steps.map((step)=>step.action).join(',')} onChange={(event) => setDraft((current) => updateAt(current,'planTemplates',index,{...item,steps:event.target.value.split(',').map((action,stepIndex)=>({id:'step-'+(stepIndex+1),action:action.trim()})).filter((step)=>step.action)}))} /><TextField label="超时月数" type="number" value={item.timeoutMonths} onChange={(event) => setDraft((current) => updateAt(current,'planTemplates',index,{...item,timeoutMonths:Number(event.target.value)}))} /><TextField label="重试上限" type="number" value={item.retryLimit} onChange={(event) => setDraft((current) => updateAt(current,'planTemplates',index,{...item,retryLimit:Number(event.target.value)}))} /><DeleteDefinitionButton name={item.name} onClick={() => setDraft((current) => removeDefinition(current,'planTemplates',index))} /></Box>)}</DefinitionGrid></EditorSection>;
}

function RuleTemplateEditor({ draft, setDraft }: { draft: DataPack; setDraft: DraftSetter }) {
  const rows = draft.content.ruleTemplates ?? [];
  return <EditorSection title="天道规则模板" id="content.ruleTemplates" action={<AddDefinitionButton onClick={() => setDraft((current) => appendDefinition(current, 'ruleTemplates', { id: nextDefinitionId(current, 'rule_template'), name: '新天道规则模板', priority: 0, scope: 'region', trigger: { kind: 'status', phase: 'month-end' }, conditions: [{ kind: 'threshold', field: 'danger', comparison: 'gte', value: { kind: 'constant', value: 80 } }], effects: [{ kind: 'adjust-metric', field: 'danger', delta: { kind: 'constant', value: -5 }, minimum: 0, maximum: 100 }], cooldownMonths: 1, maxFiringsPerPeriod: 1 }))} />}>
    <DefinitionGrid columns={{ xs: '1fr', md: 'minmax(210px,1.2fr) 120px 100px 110px minmax(140px,1fr) 90px minmax(140px,1fr) 90px 80px 80px 44px' }}>
      {rows.map((item, index) => {
        const threshold = item.conditions.find((condition) => condition.kind === 'threshold');
        const adjustment = item.effects.find((effect) => effect.kind === 'adjust-metric');
        const thresholdValue = threshold?.kind === 'threshold' && threshold.value.kind === 'constant' ? threshold.value.value : 0;
        const deltaValue = adjustment?.kind === 'adjust-metric' && adjustment.delta.kind === 'constant' ? adjustment.delta.value : 0;
        const updateThreshold = (field: string, value: number) => ({ kind: 'threshold' as const, field, comparison: threshold?.kind === 'threshold' ? threshold.comparison : 'gte' as const, value: { kind: 'constant' as const, value } });
        const updateAdjustment = (field: string, delta: number) => ({ kind: 'adjust-metric' as const, field, delta: { kind: 'constant' as const, value: delta }, minimum: adjustment?.kind === 'adjust-metric' ? adjustment.minimum : undefined, maximum: adjustment?.kind === 'adjust-metric' ? adjustment.maximum : undefined });
        return <Box key={item.id} sx={{ display: 'contents' }}>
          <DefinitionName id={item.id} value={item.name} onChange={(name) => setDraft((current) => updateAt(current, 'ruleTemplates', index, { ...item, name }))} />
          <SelectField label="作用域" ariaLabel={`${item.name}作用域`} value={item.scope} onChange={(scope) => setDraft((current) => updateAt(current, 'ruleTemplates', index, { ...item, scope: scope as typeof item.scope }))} options={[["global","全局"],["region","区域"],["location","地点"],["faction","势力"],["cultivator","修士"]]} />
          <TextField label="优先级" type="number" value={item.priority} onChange={(event) => setDraft((current) => updateAt(current, 'ruleTemplates', index, { ...item, priority: Number(event.target.value) }))} />
          <SelectField label="触发类型" ariaLabel={`${item.name}触发类型`} value={item.trigger.kind} onChange={(kind) => setDraft((current) => updateAt(current, 'ruleTemplates', index, { ...item, trigger: kind === 'time' ? { kind: 'time', phase: 'month-end', intervalMonths: 1 } : kind === 'fact' ? { kind: 'fact', factKinds: ['combat'], minimumImportance: 1 } : { kind: 'status', phase: 'month-end' } }))} options={[["time","时间"],["status","状态"],["fact","事实"]]} />
          <TextField label="阈值字段" value={threshold?.kind === 'threshold' ? threshold.field : ''} onChange={(event) => setDraft((current) => updateAt(current, 'ruleTemplates', index, { ...item, conditions: [updateThreshold(event.target.value, Number(thresholdValue))] }))} />
          <TextField label="阈值" type="number" value={String(thresholdValue)} onChange={(event) => setDraft((current) => updateAt(current, 'ruleTemplates', index, { ...item, conditions: [updateThreshold(threshold?.kind === 'threshold' ? threshold.field : 'danger', Number(event.target.value))] }))} />
          <TextField label="调整字段" value={adjustment?.kind === 'adjust-metric' ? adjustment.field : ''} onChange={(event) => setDraft((current) => updateAt(current, 'ruleTemplates', index, { ...item, effects: [updateAdjustment(event.target.value, Number(deltaValue))] }))} />
          <TextField label="变化量" type="number" value={String(deltaValue)} onChange={(event) => setDraft((current) => updateAt(current, 'ruleTemplates', index, { ...item, effects: [updateAdjustment(adjustment?.kind === 'adjust-metric' ? adjustment.field : 'danger', Number(event.target.value))] }))} />
          <TextField label="冷却月" type="number" value={item.cooldownMonths} onChange={(event) => setDraft((current) => updateAt(current, 'ruleTemplates', index, { ...item, cooldownMonths: Number(event.target.value) }))} />
          <TextField label="命中上限" type="number" value={item.maxFiringsPerPeriod} onChange={(event) => setDraft((current) => updateAt(current, 'ruleTemplates', index, { ...item, maxFiringsPerPeriod: Number(event.target.value) }))} />
          <DeleteDefinitionButton name={item.name} onClick={() => setDraft((current) => removeDefinition(current, 'ruleTemplates', index))} />
        </Box>;
      })}
    </DefinitionGrid>
  </EditorSection>;
}

function ConfigExtensionEditor({ draft, setDraft }: { draft: DataPack; setDraft: DraftSetter }) {
  const rows = draft.content.configExtensions ?? [];
  return <EditorSection title="配置扩展" id="content.configExtensions" action={<AddDefinitionButton onClick={() => setDraft((current) => appendDefinition(current, 'configExtensions', { id: nextDefinitionId(current, 'config_extension'), name: '新配置扩展', version: '1.0.0', requiredByDefault: false }))} />}>
    <DefinitionGrid columns={{ xs: '1fr', md: 'minmax(240px, 1.5fr) minmax(160px, 0.7fr) minmax(180px, 0.8fr) 44px' }}>
      {rows.map((item, index) => <Box className="pack-definition-row" sx={{ display: 'contents' }} key={item.id}>
        <DefinitionName id={item.id} value={item.name} onChange={(name) => setDraft((current) => updateAt(current, 'configExtensions', index, { ...item, name }))} />
        <TextField label="版本" value={item.version} onChange={(event) => setDraft((current) => updateAt(current, 'configExtensions', index, { ...item, version: event.target.value }))} />
        <FormControlLabel control={<Checkbox checked={item.requiredByDefault ?? false} onChange={(event) => setDraft((current) => updateAt(current, 'configExtensions', index, { ...item, requiredByDefault: event.target.checked }))} />} label="创建世界时必需" />
        <DeleteDefinitionButton name={item.name} onClick={() => setDraft((current) => removeDefinition(current, 'configExtensions', index))} />
      </Box>)}
    </DefinitionGrid>
  </EditorSection>;
}

function EditorSection({ title, id, action, children }: { title: string; id: string; action?: ReactNode; children: ReactNode }) {
  return <Box component="section" sx={{ p: { xs: 1.5, sm: 2 }, minWidth: 0 }}><Stack direction="row" justifyContent="space-between" alignItems="center" mb={1.25}><Box><Typography variant="subtitle1" fontWeight={700}>{title}</Typography><Typography component="code" variant="caption" color="text.secondary">{id}</Typography></Box>{action}</Stack>{children}</Box>;
}

const HEADER_HELP: Record<string, string> = {
  内容: '词条的显示名称。下方内容 ID 是数据包和规则引用该词条时使用的稳定标识，修改名称不会改变引用关系。',
  类别: '决定词条所属的功能分类，以及它可以参与的生成、结算和筛选逻辑。',
  操作: '对当前词条执行删除等操作。删除被其他内容引用的词条会导致数据包校验失败。',
  初始权重: '决定创建新世界时该词条被抽取的相对概率。所有已启用数据包中的同类权重会合并并归一化为实际百分比。设为 0 表示创世时不会随机抽到。',
  层级: '境界的排序等级。层级越高，修炼者的基础战斗力、旅行速度及部分身份判断越高；同一目录中不能重复。',
  进度需求: '修士在当前境界积累到可突破状态所需的修炼进度总量。数值越高，通常需要更长时间修炼。',
  基础修炼: '该境界每次修炼提供的基础进度，之后还会乘以资质、灵根、功法、地点灵气和伤势等修正。',
  准备目标: '尝试突破前建议积累的突破准备值。准备不足会降低突破综合评分。',
  寿元增益: '达到该境界后，相对于自然寿命获得的总寿命加成，单位为年；不会与低境界加成重复累加。',
  突破难度: '从突破综合评分中扣除的境界难度。数值越高，失败和反噬的可能性越大。',
  修炼难度: '修炼进度结算的难度系数。数值越高，相同条件下获得的有效进度越少。',
  灵气消耗: '每次修炼需要从当前地点消耗的灵气量。地点灵气不足时会限制修炼效果。',
  基础价值: '资源的基础交换价值，是市场价格、交易收益、损失评估和遗产估值的基准。',
  产出率: '地点经济结算时该资源的基础生产速度，实际产出还会受地貌、地点和规则修正。',
  再生率: '资源节点每月恢复储量的比例或速度，用于可再生资源的长期供给。',
  消耗率: '人口、地点或经营系统在周期结算中对该资源的基础消耗强度。',
  价格权重: '资源稀缺程度传导到市场价格时的敏感系数。越高，供需变化造成的价格波动越明显。',
  修炼效力: '投入一单位该资源时对修炼进度的额外贡献。',
  突破效力: '投入一单位该资源时对突破综合评分的额外贡献。',
  恢复效力: '投入一单位该资源时对健康恢复和伤势减轻的贡献。',
  治理结构: '决定势力的组织类型，并影响领导继承、政策和成员关系的解释方式。',
  招募倾向: '势力主动招募修士的基础意愿系数。数值越高，在相同资源条件下越积极招募。',
  成员维持: '势力每月维持一名成员所需的基础资源成本。',
  培养支持: '势力提供给成员的修炼和突破支持强度，会参与个人修炼结算。',
  基础危险: '地点自身的危险水平，会影响旅行、搜索、探索、伤病和冲突风险。',
  默认可见性: '公开地点创世后即可被 AI 使用；隐藏地点必须先被个人或势力发现。观察者界面仍可查看全部地点。',
  发现难度: '搜索并掌握隐藏地点或内容所需克服的难度。数值越高，发现成功率越低。',
  旅行风险: '经过或前往该类地点时，对每月旅行事故概率的倍率修正。',
  控制权重: '地点在区域控制权计算中的战略分值。占领高权重地点更容易成为区域控制者。',
  移动成本: '穿越该地貌所需的相对旅行时间。数值越高，路径耗时越长。',
  宜居系数: '地貌对聚落人口承载、人口分布和基础繁荣的修正。',
  危险修正: '地貌附加到区域基础危险度上的修正值。',
  修炼修正: '该特质对修炼进度增益的倍率修正。1 为不变，大于 1 为提高，小于 1 为降低。',
  突破修正: '该特质对突破综合评分的倍率修正。',
  恢复修正: '该特质对健康和伤势恢复速度的倍率修正。',
  生育修正: '该特质或性别对受孕概率的倍率修正。',
  遗传权重: '父母向子女传递该灵根或体质时的相对倾向。',
  自主性: '角色坚持个人选择、拒绝家族安排和脱离家族的倾向，范围通常为 0 到 1。',
  服从性: '角色接受家主、师父或势力安排的倾向，范围通常为 0 到 1。',
  社交倾向: '角色主动结交、互动、求偶和维持关系的倾向。',
  记仇倾向: '负面互动对关系和后续报复决策的持续影响程度。',
  攻击性: '角色在冲突中主动升级为战斗的倾向。',
  挑衅倾向: '角色主动嘲讽、羞辱或制造日常冲突的倾向。',
  残酷倾向: '角色采用致死意图、追击败退者或无视伤亡后果的倾向。',
  荣誉感: '角色履行承诺、公平分配奖励并避免无故攻击的倾向。',
  贪婪倾向: '角色争夺资源、拒绝分配和以利益优先的倾向。',
  弱肉强食倾向: '社会达尔文主义世界参数对该性格抽样及竞争行为的响应强度。',
  修炼倍率: '主修该功法时对修炼进度的乘数。',
  突破倍率: '主修该功法且适配时对突破评分的乘数。',
  灵气效率: '使用地点灵气修炼时的利用效率；越高，单位灵气产生的有效进度越多。',
  学习月份: '角色从获得功法知识到达到基础掌握所需的学习时间。',
  学习成本: '每个学习周期需要支付的基础资源成本。',
  生存: '该目标或决策档案对避免死亡、恢复健康和保障基本资源的效用权重。',
  修炼: '对修炼、学习功法和准备突破等行动的效用权重。',
  安全: '对离开危险地点、撤退和避免高风险行动的效用权重。',
  财富: '对交易、获取资源、积累资产和追偿债务的效用权重。',
  地位: '对加入或经营势力、提升影响力和争夺控制权的效用权重。',
  关系: '对结交、求偶、师徒、亲族和盟友互动的效用权重。',
  目标一致性: '候选行动与角色当前高层目标一致时获得的额外效用权重。',
  风险厌恶: '放大候选行动中的伤病、死亡、资源损失和失败风险惩罚。',
  关系敏感度: '放大行动对亲族、师徒、伴侣、盟友和仇敌关系影响的权重。',
  计划切换成本: '角色放弃或切换当前多阶段计划时承受的效用惩罚。',
  最低接受分: '候选行动总效用低于此值时，角色倾向等待或采用保底行动。',
  优先级: '同一触发批次中规则的执行顺序。数值越高越先执行，相同时按稳定 ID 排序。',
  触发类型: '决定规则由时间推进、状态阈值还是 WorldFact 事件触发。',
  作用域: '决定规则分别对全局、区域、地点、势力或修士对象进行条件判断与执行。',
  冷却月: '规则一次命中后再次允许命中的最短间隔，防止过于频繁触发。',
  命中上限: '同一周期内该规则最多执行的次数，是循环触发保护的一部分。',
};

function headerHelp(label: string): string {
  return HEADER_HELP[label] ?? `编辑“${label}”字段。该值会在保存数据包并通过校验后参与对应的世界生成或模拟结算。`;
}

function DefinitionGrid({ columns, children }: { columns: Record<string, string>; children: ReactNode }) {
  const rows = Children.toArray(children).filter(isValidElement) as ReactElement<{ children?: ReactNode; sx?: object; className?: string }>[];
  const headers = rows[0] ? Children.toArray(rows[0].props.children).map((cell) => {
    if (!isValidElement(cell)) return '';
    const props = cell.props as { label?: ReactNode; ariaLabel?: string; id?: string; name?: string; value?: unknown; children?: ReactNode };
    if (typeof props.label === 'string') return props.label;
    if (typeof props.ariaLabel === 'string') return props.ariaLabel.replace(/^.*?(类别|层级|难度|修正|权重|成本|月份|上限|字段|变化量|触发类型|作用域)$/, '$1');
    if (props.id && props.value !== undefined) return '内容';
    if (props.name) return '操作';
    return '';
  }) : [];
  return <Box sx={{ overflow: 'auto', maxHeight: { xs: 'calc(100vh - 260px)', sm: 'calc(100vh - 250px)' }, mx: { xs: -1.5, sm: -2 }, borderTop: 1, borderBottom: 1, borderColor: 'divider', scrollbarGutter: 'stable' }}>
    <Box sx={{ width: { md: 'max-content' }, minWidth: '100%' }}>
      <Box sx={{ position: 'sticky', top: 0, zIndex: 3, display: 'grid', gridTemplateColumns: columns, width: { md: 'max-content' }, minWidth: '100%', bgcolor: 'grey.100', borderBottom: 1, borderColor: 'divider', boxShadow: '0 1px 0 rgba(15, 23, 42, 0.08)' }}>
        {headers.map((header, index) => { const label = header || '字段'; return <Tooltip key={`${label}-${index}`} title={headerHelp(label)} arrow placement="top"><Typography variant="caption" fontWeight={700} color="text.secondary" tabIndex={0} sx={{ cursor: 'help', px: 0.75, py: 0.7, borderRight: index < headers.length - 1 ? 1 : 0, borderColor: 'divider', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</Typography></Tooltip>; })}
      </Box>
      {rows.map((child, index) => {
        if (!isValidElement(child)) return child;
        const element = child as ReactElement<{ sx?: object; className?: string }>;
        return cloneElement(element, {
          className: 'pack-definition-table-row',
          sx: {
            ...element.props.sx,
            display: 'grid',
            gridTemplateColumns: columns,
            alignItems: 'stretch',
            width: { md: 'max-content' },
            minWidth: '100%',
            gap: 0,
            bgcolor: index % 2 === 0 ? 'background.paper' : 'action.hover',
            borderBottom: index < rows.length - 1 ? 1 : 0,
            borderColor: 'divider',
            '& > *': { minWidth: 0, px: 0.5, py: 0.25, borderRight: 1, borderColor: 'divider', display: 'flex', flexDirection: 'column', justifyContent: 'center' },
            '& > *:last-child': { borderRight: 0, alignItems: 'center' },
            '& .MuiInputLabel-root': { display: 'none' },
            '& fieldset, & .MuiOutlinedInput-notchedOutline': { display: 'none' },
            '& .MuiInputBase-root, & .MuiOutlinedInput-root': { border: '0 !important', borderRadius: '0 !important', boxShadow: 'none !important', bgcolor: 'transparent', minHeight: 32 },
            '& input, & select, & textarea': { border: '0 !important', borderRadius: '0 !important', boxShadow: 'none !important', outline: '0 !important', bgcolor: 'transparent !important' },
            '& input:focus, & select:focus, & textarea:focus': { border: '0 !important', boxShadow: 'none !important', outline: '0 !important' },
            '& .MuiOutlinedInput-input': { px: 0.5, py: 0.4, fontSize: '0.8125rem' },
            '& .MuiSelect-select': { px: '4px !important', py: '5px !important', fontSize: '0.8125rem' },
            '& .MuiOutlinedInput-root:hover': { bgcolor: 'rgba(25, 118, 210, 0.04)' },
            '& .MuiOutlinedInput-root.Mui-focused': { bgcolor: 'background.paper', boxShadow: 'inset 0 0 0 2px #1976d2' },
            '& .MuiCheckbox-root': { p: 0.5 },
            '& .MuiFormControlLabel-label': { fontSize: '0.75rem', whiteSpace: 'nowrap' },
            '& .MuiFormControlLabel-root': { m: 0, flexDirection: 'row', justifyContent: 'flex-start' },
          },
        });
      })}
    </Box>
  </Box>;
}

function DefinitionName({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) {
  return <Box><TextField fullWidth label="名称" aria-label={`${id}名称`} value={value} onChange={(event) => onChange(event.target.value)} /><Typography component="code" variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{id}</Typography></Box>;
}

function SelectField({ label, ariaLabel, value, onChange, options }: { label: string; ariaLabel: string; value: string; onChange: (value: string) => void; options: Array<[string, string]> }) {
  const labelId = `${ariaLabel}-label`;
  return <FormControl fullWidth size="small"><InputLabel id={labelId}>{label}</InputLabel><Select labelId={labelId} label={label} value={value} onChange={(event) => onChange(event.target.value)} inputProps={{ 'aria-label': ariaLabel }}>{options.map(([optionValue, optionLabel]) => <MenuItem key={optionValue} value={optionValue}>{optionLabel}</MenuItem>)}</Select></FormControl>;
}

function updateAt<K extends keyof DataPack['content']>(draft: DataPack, key: K, index: number, value: NonNullable<DataPack['content'][K]>[number]) {
  const values = [...(draft.content[key] ?? [])] as NonNullable<DataPack['content'][K]>;
  values[index] = value;
  return { ...draft, content: { ...draft.content, [key]: values } };
}

function appendDefinition<K extends keyof DataPack['content']>(draft: DataPack, key: K, value: Partial<NonNullable<DataPack['content'][K]>[number]>) {
  const weightedKeys = new Set<keyof DataPack['content']>(['realms', 'populationTypes', 'genders', 'cultivatorTraits', 'goals', 'decisionProfiles']);
  const definition = weightedKeys.has(key) ? { initialWeight: 1, ...value } : value;
  const values = [...(draft.content[key] ?? []), definition] as NonNullable<DataPack['content'][K]>;
  return { ...draft, content: { ...draft.content, [key]: values } };
}

function removeDefinition<K extends keyof DataPack['content']>(draft: DataPack, key: K, index: number) {
  const values = [...(draft.content[key] ?? [])] as NonNullable<DataPack['content'][K]>;
  values.splice(index, 1);
  return { ...draft, content: { ...draft.content, [key]: values } };
}

function nextDefinitionId(draft: DataPack, stem: string): string {
  const namespace = draft.manifest.id.split(':')[0] || 'player';
  const collections = Object.values(draft.content) as Array<Array<{ id: string }> | undefined>;
  const ids = new Set(collections.flatMap((definitions) => (definitions ?? []).map((definition) => definition.id)));
  let sequence = 1;
  let id = `${namespace}:${stem}_${sequence.toString().padStart(2, '0')}`;
  while (ids.has(id)) id = `${namespace}:${stem}_${(++sequence).toString().padStart(2, '0')}`;
  return id;
}

function renamePackId(draft: DataPack, id: string): DataPack {
  const previousNamespace = draft.manifest.id.split(':')[0];
  const nextNamespace = id.split(':')[0];
  if (!previousNamespace || !nextNamespace || previousNamespace === nextNamespace) return { ...draft, manifest: { ...draft.manifest, id } };
  const entries = Object.entries(draft.content) as Array<[string, Array<{ id: string; [key: string]: unknown }> | undefined]>;
  const content = Object.fromEntries(entries.map(([key, definitions]) => [
    key,
    definitions?.map((definition) => ({ ...definition, id: definition.id.startsWith(`${previousNamespace}:`) ? `${nextNamespace}:${definition.id.split(':').slice(1).join(':')}` : definition.id })),
  ])) as DataPack['content'];
  return { ...draft, manifest: { ...draft.manifest, id }, content };
}

function AddDefinitionButton({ onClick }: { onClick: () => void }) {
  return <Button size="small" variant="outlined" startIcon={<Plus size={16} />} onClick={onClick}>新增词条</Button>;
}

function DeleteDefinitionButton({ name, onClick }: { name: string; onClick: () => void }) {
  return <Tooltip title="删除词条"><IconButton color="error" onClick={onClick} aria-label={`删除词条 ${name}`}><Trash2 size={18} /></IconButton></Tooltip>;
}


