import {
  Alert, Box, Button, ButtonGroup, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
  Checkbox, Divider, FormControl, FormControlLabel, IconButton, Paper, Radio, RadioGroup, Slider,
  Stack, TextField, Typography,
} from '@mui/material';
import { AlertTriangle, CheckCircle2, Dices, Globe2, Minus, PackageCheck, Plus, Sparkles, WandSparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { distributionMean } from '../config/distribution';
import { ContentCatalog } from '../content/catalog';
import type { CharacterWeightCategory, ContentCatalogSnapshot, SocialDynamicsField } from '../content/types';
import { WORLD_PRESETS, type WorldPreset } from '../config/presets';
import { resolveWorldConfig, validateWorldConfig } from '../config/resolver';
import type { QuantitySpec, WorldConfigSource } from '../config/types';
import type { WorldSummary } from '../simulation/model';
import { useWorldStore } from '../state/worldStore';
import { formatCompact } from '../utils/format';

interface CreationForm { presetId: string; name: string; seed: number; initialYear: number; aura: number; population: number; cultivators: number; factions: number; overallDanger: number; socialDarwinismProbability: number; profitLethalIntentProbability: number; conflictFrequency: number; cooperationRate: number; orderStrength: number; wealthInequality: number; resourceCompetition: number; populationMobility: number; }
function absoluteValue(specification: QuantitySpec | undefined, fallback: number): number { return specification?.kind === 'absolute' ? specification.value : fallback; }
function formFromPreset(preset: WorldPreset, current?: CreationForm): CreationForm {
  const social = preset.values.socialDynamics ?? {};
  return { presetId: preset.id, name: current?.name ?? '太初玄洲', seed: current?.seed ?? 0x6a09e667, initialYear: current?.initialYear ?? 1, aura: Math.round(distributionMean(preset.values.environment?.baseAura ?? { kind: 'constant', value: 58 })), population: absoluteValue(preset.values.population?.total, 3_860_000), cultivators: absoluteValue(preset.values.cultivators?.count, 2_400), factions: preset.values.factions?.count ?? 6, overallDanger: social.overallDanger ?? 50, socialDarwinismProbability: social.socialDarwinismProbability ?? 0.15, profitLethalIntentProbability: social.profitLethalIntentProbability ?? 0.08, conflictFrequency: social.conflictFrequency ?? 0.35, cooperationRate: social.cooperationRate ?? 0.5, orderStrength: social.orderStrength ?? 0.5, wealthInequality: social.wealthInequality ?? 0.35, resourceCompetition: social.resourceCompetition ?? 0.45, populationMobility: social.populationMobility ?? 0.35 };
}
function randomSeed(): number { return crypto.getRandomValues(new Uint32Array(1))[0] ?? 1; }
interface WorldCreationViewProps { currentWorld: WorldSummary; catalog: ContentCatalogSnapshot; }

const WEIGHT_CATEGORY_LABELS: Record<CharacterWeightCategory, string> = { realm: '境界', race: '种族', gender: '性别', 'spirit-root': '灵根', constitution: '体质', personality: '性格', goal: '角色目标', 'decision-profile': '决策档案' };
const SOCIAL_FIELDS: SocialDynamicsField[] = ['overallDanger', 'socialDarwinismProbability', 'profitLethalIntentProbability', 'conflictFrequency', 'cooperationRate', 'orderStrength', 'wealthInequality', 'resourceCompetition', 'populationMobility'];

export function WorldCreationView({ currentWorld, catalog: catalogSnapshot }: WorldCreationViewProps) {
  const createWorld = useWorldStore((state) => state.createWorld);
  const catalog = useMemo(() => new ContentCatalog(catalogSnapshot), [catalogSnapshot]);
  const [form, setForm] = useState<CreationForm>(() => formFromPreset(WORLD_PRESETS[0]!));
  const [initialRuleIds, setInitialRuleIds] = useState<string[]>([]);
  const [selectedWorldTagIds, setSelectedWorldTagIds] = useState<string[]>([]);
  const [weightOverrides, setWeightOverrides] = useState<NonNullable<WorldConfigSource['characterGeneration']>['weightOverrides']>({});
  const [manualSocialFields, setManualSocialFields] = useState<SocialDynamicsField[]>([]);
  const [confirming, setConfirming] = useState(false);
  const selectedPreset = WORLD_PRESETS.find((preset) => preset.id === form.presetId) ?? WORLD_PRESETS[0]!;
  const source = useMemo<WorldConfigSource>(() => ({
    schemaVersion: 7,
    layers: [{ id: selectedPreset.id, order: 0, kind: 'preset', overrides: selectedPreset.values }],
    metadata: { id: 'player:custom_world', name: form.name, description: selectedPreset.name },
    randomness: { masterSeed: form.seed, algorithmVersion: 'xorshift32-v1' }, chronology: { initialYear: form.initialYear },
    worldStructure: { continentCount: 1, regionCount: 10, areaUnits: 1_000 }, environment: { baseAura: { kind: 'constant', value: form.aura } },
    population: { total: { kind: 'absolute', value: form.population } }, cultivators: { count: { kind: 'absolute', value: form.cultivators } }, factions: { count: form.factions },
    characterGeneration: { selectedWorldTagIds, weightOverrides },
    socialDynamics: Object.fromEntries(SOCIAL_FIELDS.filter((field) => manualSocialFields.includes(field)).map((field) => [field, form[field]])),
    initialRules: [
      { id: 'core:regional-economy', enabled: true }, { id: 'core:mortal-cycle', enabled: true },
      { id: 'core:breakthrough', enabled: true }, { id: 'core:command-validation', enabled: true },
      ...catalog.ruleTemplates.filter((item) => initialRuleIds.includes(item.id)).map((item) => ({ ...item, enabled: true })),
    ],
  }), [catalog, form, initialRuleIds, manualSocialFields, selectedPreset, selectedWorldTagIds, weightOverrides]);
  const report = useMemo(() => validateWorldConfig(source, catalog), [catalog, source]);
  const resolved = useMemo(() => report.valid ? resolveWorldConfig(source, catalog) : null, [catalog, report.valid, source]);
  const ratio = Math.round(form.population / Math.max(1, form.cultivators));
  const updateNumber = (field: keyof Omit<CreationForm, 'presetId' | 'name'>, value: number) => setForm((current) => ({ ...current, [field]: Number.isFinite(value) ? value : 0 }));
  const updateSocial = (field: SocialDynamicsField, value: number) => { updateNumber(field, value); setManualSocialFields((current) => current.includes(field) ? current : [...current, field]); };
  const generate = () => { if (!report.valid) return; if (currentWorld.elapsedMonths > 0 && !confirming) { setConfirming(true); return; } createWorld(source); setConfirming(false); };

  return (
    <>
      <Box className="page-heading"><Box><Typography variant="overline" color="secondary.main">WORLD GENESIS</Typography><Typography variant="h4" component="h1">创世设置</Typography></Box><Box textAlign="right"><Typography variant="body2" color="text.secondary">配置版本</Typography><Typography variant="h5" color="secondary.light">v6</Typography></Box></Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 320px' }, gap: 1.5, alignItems: 'start' }}>
        <Paper variant="outlined">
          <Section title="世界预设" id={selectedPreset.id}>
            <FormControl fullWidth><RadioGroup row aria-label="世界预设" value={form.presetId} onChange={(event) => { const preset = WORLD_PRESETS.find((item) => item.id === event.target.value); if (preset) setForm((current) => formFromPreset(preset, current)); }} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1 }}>
              {WORLD_PRESETS.map((preset) => <Paper key={preset.id} variant="outlined" sx={{ px: 1, bgcolor: preset.id === form.presetId ? 'action.selected' : 'transparent', borderColor: preset.id === form.presetId ? 'primary.main' : 'divider' }}><FormControlLabel value={preset.id} control={<Radio size="small" />} label={<Box><Typography variant="body2" fontWeight={700}>{preset.name}</Typography><Typography variant="caption" color="text.secondary">{preset.id}</Typography></Box>} sx={{ m: 0, width: '100%' }} /></Paper>)}
            </RadioGroup></FormControl>
          </Section>
          <Divider />
          <Section title="世界标识" id="metadata">
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1.3fr 1fr 130px' }, gap: 1.5 }}>
              <TextField label="世界名称" value={form.name} inputProps={{ maxLength: 24 }} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} />
              <TextField label="随机种子" type="number" value={form.seed} onChange={(event) => updateNumber('seed', Number(event.target.value))} InputProps={{ endAdornment: <IconButton size="small" onClick={() => updateNumber('seed', randomSeed())} aria-label="生成随机种子"><Dices size={18} /></IconButton> }} />
              <TextField label="初始年份" type="number" value={form.initialYear} onChange={(event) => updateNumber('initialYear', Number(event.target.value))} inputProps={{ min: 1, max: 999_999 }} />
            </Box>
          </Section>
          <Divider />
          <Section title="环境与结构" id="environment">
            <Stack direction="row" spacing={1} mb={2}><Chip icon={<Globe2 size={16} />} label="大陆 1" variant="outlined" /><Chip icon={<Sparkles size={16} />} label="区域 10" variant="outlined" /><Chip label="单大陆生成器" size="small" /></Stack>
            <Typography variant="body2" color="text.secondary">基础灵气 <Typography component="span" color="secondary.light" fontWeight={700}>{form.aura}</Typography></Typography>
            <Slider value={form.aura} min={0} max={100} onChange={(_, value) => updateNumber('aura', value as number)} valueLabelDisplay="auto" sx={{ mt: 1 }} />
          </Section>
          <Divider />
          <Section title="众生与势力" id="population">
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr 170px' }, gap: 1.5 }}>
              <TextField label="凡俗人口" type="number" value={form.population} onChange={(event) => updateNumber('population', Number(event.target.value))} inputProps={{ min: 50_000, max: 100_000_000, step: 50_000 }} />
              <TextField label="初始修士" type="number" value={form.cultivators} onChange={(event) => updateNumber('cultivators', Number(event.target.value))} inputProps={{ min: 100, max: 50_000, step: 100 }} />
              <Stack spacing={0.5}><Typography variant="body2" color="text.secondary">初始势力</Typography><ButtonGroup fullWidth size="small"><Button onClick={() => updateNumber('factions', Math.max(1, form.factions - 1))} aria-label="减少势力"><Minus size={17} /></Button><Button disabled sx={{ minWidth: 48 }}>{form.factions}</Button><Button onClick={() => updateNumber('factions', Math.min(30, form.factions + 1))} aria-label="增加势力"><Plus size={17} /></Button></ButtonGroup></Stack>
            </Box>
          </Section>
          <Divider />
          <Section title="世界词条" id="characterGeneration.tags">
            <Stack spacing={1.5}>{catalog.worldTagGroups.map((group) => {
              const tags = catalog.worldTags.filter((tag) => tag.groupId === group.id);
              const selectedInGroup = selectedWorldTagIds.filter((id) => tags.some((tag) => tag.id === id));
              return <Box key={group.id}><Typography variant="body2" fontWeight={700} mb={0.5}>{group.name} · {group.selection === 'single' ? '单选' : '多选'}</Typography><Stack direction="row" flexWrap="wrap" gap={0.5}>{tags.map((tag) => <Chip key={tag.id} label={tag.name} title={tag.description} color={selectedWorldTagIds.includes(tag.id) ? 'primary' : 'default'} variant={selectedWorldTagIds.includes(tag.id) ? 'filled' : 'outlined'} onClick={() => setSelectedWorldTagIds((current) => current.includes(tag.id) ? current.filter((id) => id !== tag.id) : group.selection === 'single' ? [...current.filter((id) => !tags.some((candidate) => candidate.id === id)), tag.id] : [...current, tag.id])} />)}</Stack>{selectedInGroup.map((id) => <Typography key={id} variant="caption" color="text.secondary" display="block" mt={0.5}>{tags.find((tag) => tag.id === id)?.description}</Typography>)}</Box>;
            })}</Stack>
          </Section>
          <Divider />
          <Section title="初始人物分布" id="characterGeneration.weights">
            <Stack spacing={2}>{resolved && (Object.keys(WEIGHT_CATEGORY_LABELS) as CharacterWeightCategory[]).map((category) => <Box key={category}><Stack direction="row" justifyContent="space-between" alignItems="center" mb={0.75}><Typography variant="body2" fontWeight={700}>{WEIGHT_CATEGORY_LABELS[category]}</Typography><Button size="small" onClick={() => setWeightOverrides((current) => ({ ...current, [category]: undefined }))}>重置为建议值</Button></Stack><Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' }, gap: 1 }}>{resolved.characterGeneration.weightTrace[category].map((entry) => { const definition = catalog.get(entry.contentId as never); return <Paper key={entry.contentId} variant="outlined" sx={{ p: 1 }}><Stack direction="row" spacing={1} alignItems="center"><Box minWidth={0} flex={1}><Typography variant="body2" noWrap>{definition?.name ?? entry.contentId}</Typography><Typography variant="caption" color="text.secondary">默认 {entry.defaultWeight} · 建议 {(entry.finalWeight).toFixed(4)} · 最终 {(entry.normalizedWeight * 100).toFixed(2)}%</Typography></Box><TextField label="手动权重" type="number" size="small" sx={{ width: 112 }} value={weightOverrides?.[category]?.[entry.contentId] ?? ''} placeholder={entry.finalWeight.toFixed(4)} inputProps={{ min: 0, step: 0.01 }} onChange={(event) => { const text = event.target.value; setWeightOverrides((current) => { const categoryValues = { ...(current?.[category] ?? {}) }; if (text === '') delete categoryValues[entry.contentId]; else categoryValues[entry.contentId] = Number(text); return { ...current, [category]: categoryValues }; }); }} /></Stack></Paper>; })}</Box></Box>)}</Stack>
          </Section>
          <Divider />
          <Section title="社会风气与世界风险" id="socialDynamics">
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, columnGap: 3, rowGap: 1.5 }}>
              <DynamicsSlider label="整体危险程度" value={resolved?.socialDynamics.overallDanger ?? form.overallDanger} maximum={100} onChange={(value) => updateSocial('overallDanger', value)} />
              <DynamicsSlider label="社会达尔文主义者概率" value={resolved?.socialDynamics.socialDarwinismProbability ?? form.socialDarwinismProbability} onChange={(value) => updateSocial('socialDarwinismProbability', value)} />
              <DynamicsSlider label="利益致死倾向" value={resolved?.socialDynamics.profitLethalIntentProbability ?? form.profitLethalIntentProbability} onChange={(value) => updateSocial('profitLethalIntentProbability', value)} />
              <DynamicsSlider label="日常冲突频率" value={form.conflictFrequency} onChange={(value) => updateNumber('conflictFrequency', value)} />
              <DynamicsSlider label="合作倾向" value={form.cooperationRate} onChange={(value) => updateNumber('cooperationRate', value)} />
              <DynamicsSlider label="秩序强度" value={form.orderStrength} onChange={(value) => updateNumber('orderStrength', value)} />
              <DynamicsSlider label="财富不平等" value={form.wealthInequality} onChange={(value) => updateNumber('wealthInequality', value)} />
              <DynamicsSlider label="资源竞争" value={form.resourceCompetition} onChange={(value) => updateNumber('resourceCompetition', value)} />
              <DynamicsSlider label="人口流动性" value={form.populationMobility} onChange={(value) => updateNumber('populationMobility', value)} />
            </Box>
          </Section>
          <Divider />
          <Section title="初始天道规则" id="initialRules">
            <Stack spacing={0.5}>{catalog.ruleTemplates.map((template) => <FormControlLabel key={template.id} control={<Checkbox size="small" checked={initialRuleIds.includes(template.id)} onChange={(event) => setInitialRuleIds((current) => event.target.checked ? [...current, template.id] : current.filter((id) => id !== template.id))} />} label={<Box><Typography variant="body2">{template.name}</Typography><Typography variant="caption" color="text.secondary">{template.description ?? template.id}</Typography></Box>} />)}</Stack>
          </Section>
        </Paper>
        <Paper variant="outlined" sx={{ p: 2, position: { lg: 'sticky' }, top: { lg: 84 } }}>
          <Stack direction="row" spacing={1.25} alignItems="center" pb={1.5} borderBottom={1} borderColor="divider"><Box color="primary.main" display="flex"><WandSparkles size={21} /></Box><Box><Typography variant="body2" color="text.secondary">解析结果</Typography><Typography variant="body1" fontWeight={700}>{report.valid ? '配置有效' : '配置受阻'}</Typography></Box></Stack>
          <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', m: 0, mt: 1.5, border: 1, borderColor: 'divider' }}>{[['凡俗人口', formatCompact(form.population)], ['具名修士', formatCompact(form.cultivators)], ['修士比例', `1 : ${ratio.toLocaleString('zh-CN')}`], ['初始势力', form.factions]].map(([label, value]) => <Box component="div" key={String(label)} sx={{ p: 1.25, borderRight: 1, borderBottom: 1, borderColor: 'divider', '&:nth-of-type(2n)': { borderRight: 0 }, '&:nth-of-type(n+3)': { borderBottom: 0 } }}><Typography component="dt" variant="caption" color="text.secondary">{label}</Typography><Typography component="dd" variant="body1" fontWeight={700} sx={{ m: 0, mt: 0.5 }}>{value}</Typography></Box>)}</Box>
          <Paper variant="outlined" sx={{ p: 1.25, mt: 1.5, bgcolor: 'action.hover' }}><Typography variant="caption" color="text.secondary">Resolved Config Hash</Typography><Typography component="code" variant="caption" display="block" mt={0.5} color="primary.dark" sx={{ overflowWrap: 'anywhere' }}>{resolved?.configHash ?? 'INVALID CONFIG'}</Typography></Paper>
          <Stack spacing={0.75} mt={1.5}>{catalog.packs.map((pack) => <Stack key={pack.id} direction="row" spacing={1} alignItems="center"><Box color="success.main" display="flex"><PackageCheck size={16} /></Box><Typography variant="body2">{pack.name}</Typography></Stack>)}</Stack>
          <Stack spacing={0.75} mt={1.5}>{report.issues.length === 0 ? <Alert icon={<CheckCircle2 size={18} />} severity="success" variant="outlined">全部字段已解析并冻结</Alert> : report.issues.map((issue, index) => <Alert key={`${issue.code}-${index}`} icon={<AlertTriangle size={18} />} severity={issue.severity === 'error' ? 'error' : 'warning'} variant="outlined">{issue.message}</Alert>)}</Stack>
          <Button fullWidth variant="contained" size="large" startIcon={<WandSparkles size={18} />} disabled={!report.valid} onClick={generate} sx={{ mt: 1.5 }}>生成新世界</Button>
        </Paper>
      </Box>
      <Dialog open={confirming} onClose={() => setConfirming(false)} aria-labelledby="replace-world-title"><DialogTitle id="replace-world-title">替换当前世界</DialogTitle><DialogContent><Typography variant="body2" color="text.secondary">当前世界已演化至玄历 {currentWorld.year} 年 {currentWorld.month} 月。</Typography></DialogContent><DialogActions><Button onClick={() => setConfirming(false)}>取消</Button><Button color="error" variant="contained" onClick={generate}>确认生成</Button></DialogActions></Dialog>
    </>
  );
}

function Section({ title, id, children }: { title: string; id: string; children: React.ReactNode }) {
  return <Box component="section" sx={{ p: { xs: 1.75, sm: 2.25 } }}><Stack direction="row" justifyContent="space-between" alignItems="center" mb={1.5}><Typography variant="subtitle1" fontWeight={700}>{title}</Typography><Typography component="code" variant="caption" color="text.secondary">{id}</Typography></Stack>{children}</Box>;
}

function DynamicsSlider({ label, value, maximum = 1, onChange }: { label: string; value: number; maximum?: number; onChange: (value: number) => void }) {
  const step = maximum === 1 ? 0.01 : 1;
  return <Box><Stack direction="row" justifyContent="space-between"><Typography variant="body2" color="text.secondary">{label}</Typography><Typography variant="body2" fontWeight={700} color="secondary.main">{maximum === 1 ? `${Math.round(value * 100)}%` : Math.round(value)}</Typography></Stack><Slider value={value} min={0} max={maximum} step={step} onChange={(_, next) => onChange(next as number)} valueLabelDisplay="auto" valueLabelFormat={(next) => maximum === 1 ? `${Math.round(next * 100)}%` : String(Math.round(next))} /></Box>;
}
