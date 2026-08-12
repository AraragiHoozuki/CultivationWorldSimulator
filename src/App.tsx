import {
  BookOpenCheck,
  ChevronRight,
  Database,
  Download,
  Search,
  Upload,
} from 'lucide-react';
import { Alert, AppBar, Box, Button, Chip, Dialog, DialogContent, IconButton, LinearProgress, Link, Snackbar, Stack, Tab, Tabs, Toolbar, Tooltip, Typography } from '@mui/material';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { ChronicleList } from './components/ChronicleList';
import { ContentCatalogView } from './components/ContentCatalogView';
import { CultivatorDetail } from './components/CultivatorDetail';
import { CultivatorTable } from './components/CultivatorTable';
import { CreatorInterventionView } from './components/CreatorInterventionView';
import { FactionLedger } from './components/FactionLedger';
import { FactionDetail } from './components/FactionDetail';
import { FamilyDirectory } from './components/FamilyDirectory';
import { LocationDrawer } from './components/LocationDrawer';
import { MetricStrip } from './components/MetricStrip';
import { RegionInspector } from './components/RegionInspector';
import { RulesEditorView } from './components/RulesEditorView';
import { Sidebar } from './components/Sidebar';
import { TimeControls } from './components/TimeControls';
import { WorldCreationView } from './components/WorldCreationView';
import { WorldTrendChart } from './components/WorldTrendChart';
import type { WorldSnapshot } from './simulation/model';
import { useWorldStore } from './state/worldStore';
import { formatCompact, formatDate } from './utils/format';

const WorldMap = lazy(() =>
  import('./components/WorldMap').then((module) => ({ default: module.WorldMap })),
);

type DetailModal =
  | { key: number; kind: 'cultivator'; id: number }
  | { key: number; kind: 'faction' | 'family' | 'combat'; id: string };

function OverviewView({ snapshot }: { snapshot: WorldSnapshot }) {
  const selectedRegionId = useWorldStore((state) => state.selectedRegionId);
  const setSelectedRegion = useWorldStore((state) => state.setSelectedRegion);
  const selectedLocationId = useWorldStore((state) => state.selectedLocationId);
  const setSelectedLocation = useWorldStore((state) => state.setSelectedLocation);
  const setSelectedCultivator = useWorldStore((state) => state.setSelectedCultivator);
  const toggleFocus = useWorldStore((state) => state.toggleFocus);
  const setView = useWorldStore((state) => state.setView);
  const setSelectedFaction = useWorldStore((state) => state.setSelectedFaction);
  const setSelectedCombat = useWorldStore((state) => state.setSelectedCombat);
  const openFaction = (name: string) => { const faction = snapshot.factions.find((item) => item.name === name); if (faction) { setSelectedFaction(faction.id); setView('factions'); } };
  const selectedRegion = snapshot.regions.find((region) => region.id === selectedRegionId);

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">WORLD OBSERVATORY</span>
          <h1>世界观测台</h1>
        </div>
        <div className="heading-stat">
          <span>平均灵气</span>
          <strong>{snapshot.summary.averageAura}</strong>
        </div>
      </div>
      <MetricStrip summary={snapshot.summary} />
      <WorldTrendChart snapshot={snapshot} />
      <section className="world-grid">
        <div className="map-panel panel-frame">
          <div className="panel-titlebar">
            <div>
              <span className="eyebrow">大陆态势</span>
              <h2>{snapshot.summary.worldName}</h2>
            </div>
            <span className="live-indicator"><i />实时结算</span>
          </div>
          <Suspense fallback={<div className="map-loading">正在绘制大陆</div>}>
            <WorldMap
              regions={snapshot.regions}
              locations={snapshot.locations}
              opportunities={snapshot.opportunities}
              combats={snapshot.combats}
              environmentalEvents={snapshot.environmentalEvents}
              selectedRegionId={selectedRegionId}
              selectedLocationId={selectedLocationId}
              onSelect={setSelectedRegion}
              onSelectLocation={(locationId, regionId) => { setSelectedRegion(regionId); setSelectedLocation(locationId); }}
              onSelectCombat={(combatId) => { setSelectedCombat(combatId); setView('combats'); }}
            />
          </Suspense>
        </div>
        <RegionInspector region={selectedRegion} locations={snapshot.locations} factions={snapshot.factions} content={snapshot.content} onSelectLocation={setSelectedLocation} />
      </section>
      <section className="lower-grid">
        <div className="panel-frame roster-panel">
          <div className="panel-titlebar compact-heading">
            <div><span className="eyebrow">境界排行</span><h2>活跃修士</h2></div>
            <button type="button" className="text-button" onClick={() => setView('cultivators')}>完整名录<ChevronRight size={15} /></button>
          </div>
          <CultivatorTable
            cultivators={snapshot.cultivators}
            search=""
            compact
            onSelect={setSelectedCultivator}
            onToggleFocus={toggleFocus}
            onSelectLocation={setSelectedLocation}
            onSelectFaction={openFaction}
          />
        </div>
        <div className="panel-frame chronicle-panel">
          <div className="panel-titlebar compact-heading">
            <div><span className="eyebrow">事实流</span><h2>近期编年</h2></div>
            <button type="button" className="text-button" onClick={() => setView('chronicle')}>全部记录<ChevronRight size={15} /></button>
          </div>
          <ChronicleList facts={snapshot.recentFacts} limit={8} cultivators={snapshot.cultivators} onCultivator={setSelectedCultivator} />
        </div>
      </section>
    </>
  );
}

function CultivatorsView({ snapshot }: { snapshot: WorldSnapshot }) {
  const search = useWorldStore((state) => state.search);
  const setSearch = useWorldStore((state) => state.setSearch);
  const setSelectedCultivator = useWorldStore((state) => state.setSelectedCultivator);
  const toggleFocus = useWorldStore((state) => state.toggleFocus);
  const setSelectedLocation = useWorldStore((state) => state.setSelectedLocation);
  const setSelectedFaction = useWorldStore((state) => state.setSelectedFaction);
  const setSelectedFamily = useWorldStore((state) => state.setSelectedFamily);
  const setSelectedCombat = useWorldStore((state) => state.setSelectedCombat);
  const setView = useWorldStore((state) => state.setView);
  const openFaction = (name: string) => { const faction = snapshot.factions.find((item) => item.name === name); if (faction) { setSelectedFaction(faction.id); setView('factions'); } };
  return (
    <>
      <div className="page-heading">
        <div><span className="eyebrow">CULTIVATOR INDEX</span><h1>修士名录</h1></div>
        <div className="heading-stat"><span>重点关注</span><strong>{snapshot.summary.focusedCultivators}</strong></div>
      </div>
      <div className="view-toolbar">
        <label className="search-field wide">
          <Search size={16} />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="搜索姓名、境界、区域或势力" />
        </label>
        <div className="realm-summary">
          {snapshot.summary.realmNames.slice(0, 4).map((realm, index) => <span key={realm}>{realm}<b>{snapshot.summary.realmCounts[index] ?? 0}</b></span>)}
        </div>
      </div>
      <div className="panel-frame full-table-panel">
        <CultivatorTable
          cultivators={snapshot.cultivators}
          search={search}
          onSelect={setSelectedCultivator}
          onToggleFocus={toggleFocus}
          onSelectLocation={setSelectedLocation}
          onSelectFaction={openFaction}
        />
      </div>
    </>
  );
}

function ChronicleView({ snapshot }: { snapshot: WorldSnapshot }) {
  const setSelectedCultivator = useWorldStore((state) => state.setSelectedCultivator);
  const [page, setPage] = useState<'major' | 'actions' | 'breakthroughs' | 'deaths'>('major');
  const facts = useMemo(() => snapshot.chronicleFacts.filter((fact) => page === 'major'
    ? fact.chronicle.scope === 'world' && fact.importance >= 2
    : page === 'actions' ? ['marriage', 'discipleship', 'exploration', 'opportunity', 'technique'].includes(fact.kind)
      : page === 'breakthroughs' ? fact.kind === 'breakthrough' : fact.kind === 'death'), [page, snapshot.chronicleFacts]);
  return (
    <>
      <div className="page-heading">
        <div><span className="eyebrow">WORLD CHRONICLE</span><h1>世界编年</h1></div>
        <div className="heading-stat"><span>重大事实</span><strong>{snapshot.recentFacts.length}</strong></div>
      </div>
      <Tabs value={page} onChange={(_, value) => setPage(value)} variant="scrollable" sx={{ mb: 1.5, borderBottom: 1, borderColor: 'divider' }}><Tab value="major" label="重大事件" /><Tab value="actions" label="角色行动" /><Tab value="breakthroughs" label="角色突破" /><Tab value="deaths" label="死亡事件" /></Tabs>
      <div className="chronicle-view panel-frame">
        <ChronicleList facts={facts} cultivators={snapshot.cultivators} onCultivator={setSelectedCultivator} />
      </div>
    </>
  );
}

function FactionsView({ snapshot }: { snapshot: WorldSnapshot }) {
  const setSelectedFaction = useWorldStore((state) => state.setSelectedFaction);
  const setSelectedCultivator = useWorldStore((state) => state.setSelectedCultivator);
  const setSelectedLocation = useWorldStore((state) => state.setSelectedLocation);
  return <FactionLedger factions={snapshot.factions} regions={snapshot.regions} locations={snapshot.locations} summary={snapshot.summary} cultivators={snapshot.cultivators} onSelectFaction={setSelectedFaction} onSelectCultivator={(id) => { setSelectedLocation(null); setSelectedCultivator(id); }} />;
}

function FamiliesView({ snapshot }: { snapshot: WorldSnapshot }) {
  const setSelectedFamily = useWorldStore((state) => state.setSelectedFamily); const setSelectedCultivator = useWorldStore((state) => state.setSelectedCultivator); const setSelectedLocation = useWorldStore((state) => state.setSelectedLocation); const submitCommand = useWorldStore((state) => state.submitCommand);
  return <FamilyDirectory snapshot={snapshot} selectedId={null} onSelect={setSelectedFamily} onCultivator={setSelectedCultivator} onLocation={setSelectedLocation} onCommand={submitCommand} />;
}

function OpportunitiesView({ snapshot }: { snapshot: WorldSnapshot }) {
  const setSelectedLocation = useWorldStore((state) => state.setSelectedLocation);
  const setSelectedCultivator = useWorldStore((state) => state.setSelectedCultivator);
  const activeOpportunities = snapshot.opportunities.filter((item) => !['resolved', 'expired'].includes(item.status));
  const setSelectedCombat = useWorldStore((state) => state.setSelectedCombat);
  const setView = useWorldStore((state) => state.setView);
  const activeEvents = snapshot.environmentalEvents.filter((item) => item.status === 'active');
  const nameOf = (id: number) => snapshot.cultivators.find((item) => item.id === id)?.name ?? String(id);
  return <>
    <div className="page-heading"><div><span className="eyebrow">OPPORTUNITIES & ANOMALIES</span><h1>机缘与异象</h1></div><div className="heading-stat"><span>活跃目标</span><strong>{activeOpportunities.length + activeEvents.length}</strong></div></div>
    <Stack spacing={2}>
      <Box className="panel-frame" sx={{ p: 2 }}><Typography variant="h6" mb={1.5}>活跃机缘</Typography><Stack spacing={1}>{activeOpportunities.map((item) => { const type = snapshot.content.opportunityTypes.find((value) => value.id === item.typeId); const place = snapshot.locations.find((value) => value.id === item.locationId); const combat = snapshot.combats.find((value) => value.opportunityId === item.id); return <Box key={item.id} sx={{ p: 1.25, border: 1, borderColor: 'divider' }}><Stack direction="row" justifyContent="space-between" alignItems="center"><Link component="button" fontWeight={700} onClick={() => setSelectedLocation(item.locationId)}>{type?.name ?? item.typeId} · {place?.name}</Link><Stack direction="row" spacing={1} alignItems="center">{combat && <Link component="button" variant="caption" onClick={() => { setSelectedCombat(combat.id); setView('combats'); }}>查看争夺战斗</Link>}<Chip size="small" label={item.status} /></Stack></Stack><Typography variant="caption" color="text.secondary">阶段 {item.currentStage + 1}/{item.stages.length} · 参与者 {item.participantIds.length}/{item.capacity} · 发现难度 {item.discoveryDifficulty}</Typography><Stack direction="row" gap={1} mt={0.5} flexWrap="wrap">{item.participantIds.map((id) => <Link key={id} component="button" variant="caption" onClick={() => setSelectedCultivator(id)}>{nameOf(id)}</Link>)}</Stack></Box>; })}{!activeOpportunities.length && <Typography color="text.secondary">当前没有活跃机缘</Typography>}</Stack></Box>
      <Box className="panel-frame" sx={{ p: 2 }}><Typography variant="h6" mb={1.5}>灾害与区域异变</Typography><Stack spacing={1}>{activeEvents.map((item) => <Box key={item.id} sx={{ p: 1.25, border: 1, borderColor: 'divider' }}><Stack direction="row" justifyContent="space-between"><Typography fontWeight={700}>{snapshot.content.environmentalEvents.find((value) => value.id === item.typeId)?.name ?? item.typeId}</Typography><Chip size="small" color={item.category === 'disaster' ? 'warning' : 'secondary'} label={item.category === 'disaster' ? '灾害' : '异变'} /></Stack><Typography variant="caption" color="text.secondary">{snapshot.regions.find((value) => value.id === item.regionId)?.name} · 强度 {item.intensity.toFixed(2)} · 剩余 {item.remainingMonths} 月</Typography></Box>)}{!activeEvents.length && <Typography color="text.secondary">当前没有灾害或异变</Typography>}</Stack></Box>
    </Stack>
  </>;
}

function CombatsView({ snapshot, showDetail = true, combatId, onClose }: { snapshot: WorldSnapshot; showDetail?: boolean; combatId?: string; onClose?: () => void }) {
  const selectedCombatId = useWorldStore((state) => state.selectedCombatId); const setSelectedCombat = useWorldStore((state) => state.setSelectedCombat); const setSelectedCultivator = useWorldStore((state) => state.setSelectedCultivator); const setSelectedLocation = useWorldStore((state) => state.setSelectedLocation); const setView = useWorldStore((state) => state.setView);
  const combat = snapshot.combats.find((item) => item.id === (combatId ?? selectedCombatId));
  const nameOf = (id: number) => snapshot.cultivators.find((item) => item.id === id)?.name ?? String(id);
  const closeDetail = onClose ?? (() => setSelectedCombat(null));
  const openCultivator = (id: number) => { setSelectedCultivator(id); };
  const openLocation = (id: string) => { closeDetail(); setSelectedLocation(id); setView('overview'); };
  if (combat && showDetail) { const place = snapshot.locations.find((item) => item.id === combat.locationId); const opportunity = snapshot.opportunities.find((item) => item.id === combat.opportunityId); const facts = snapshot.locationFacts.filter((item) => item.combatId === combat.id); return <>
    <div className="page-heading"><div><span className="eyebrow">COMBAT DETAIL</span><h1>{combat.cause}</h1></div><Button variant="outlined" onClick={closeDetail}>关闭战斗详情</Button></div>
    <Stack spacing={2}>
      <Box className="panel-frame" sx={{ p: 2 }}><Stack direction={{ xs: 'column', sm: 'row' }} spacing={4}><Box><Typography variant="caption" color="text.secondary">地点</Typography><br /><Link component="button" fontWeight={700} onClick={() => openLocation(combat.locationId)}>{place?.name ?? combat.locationId}</Link></Box><Box><Typography variant="caption" color="text.secondary">状态 / 轮次</Typography><Typography fontWeight={700}>{combat.status === 'active' ? '进行中' : '已结束'} · {combat.round} 次交锋</Typography></Box><Box><Typography variant="caption" color="text.secondary">结果</Typography><Typography fontWeight={700}>{combat.status === 'active' ? combat.lastSummary : combat.winnerSideId ? `${combat.winnerSideId.toUpperCase()} 方获胜` : '无明确胜者'}</Typography></Box>{opportunity && <Box><Typography variant="caption" color="text.secondary">关联机缘</Typography><Typography fontWeight={700}>{snapshot.content.opportunityTypes.find((item) => item.id === opportunity.typeId)?.name ?? opportunity.typeId}</Typography></Box>}</Stack></Box>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>{combat.sides.map((side) => <Box key={side.id} className="panel-frame" sx={{ p: 2, flex: 1, borderTop: 3, borderColor: side.id === combat.winnerSideId ? 'success.main' : side.id === 'a' ? 'error.main' : 'info.main' }}><Stack direction="row" justifyContent="space-between"><Typography variant="h6">{side.id.toUpperCase()} 方</Typography><Chip size="small" label={`战意：${side.intent}`} /></Stack><Typography variant="caption" color="text.secondary">士气 {side.morale} · {side.retreatRequested ? '已请求撤退' : '继续交战'}</Typography><Stack mt={1.5} spacing={1}>{side.participantIds.map((id) => { const actor = snapshot.cultivators.find((item) => item.id === id); return <Box key={id} sx={{ p: 1, border: 1, borderColor: 'divider' }}><Link component="button" fontWeight={700} onClick={() => openCultivator(id)}>{nameOf(id)}</Link><Typography variant="caption" display="block" color="text.secondary">{actor?.realm} · 健康 {actor?.health} · 伤势 {actor?.injury} · {actor?.faction}</Typography></Box>; })}</Stack></Box>)}</Stack>
      <Box className="panel-frame" sx={{ p: 2 }}><Typography variant="h6" mb={1}>战斗经过</Typography><Stack spacing={1}>{facts.map((fact) => <Box key={fact.id} sx={{ pl: 1, borderLeft: 2, borderColor: 'error.main' }}><Typography fontWeight={700} variant="body2">{fact.title}</Typography><Typography variant="caption" color="text.secondary">{fact.year}年{fact.month}月 · {fact.detail}</Typography></Box>)}{!facts.length && <Typography color="text.secondary">尚无交锋事实</Typography>}</Stack></Box>
    </Stack>
  </>; }
  return <><div className="page-heading"><div><span className="eyebrow">COMBAT ARCHIVE</span><h1>战斗记录</h1></div><div className="heading-stat"><span>进行中</span><strong>{snapshot.combats.filter((item) => item.status === 'active').length}</strong></div></div><Box className="panel-frame" sx={{ p: 2 }}><Stack spacing={1}>{snapshot.combats.slice().reverse().map((item) => { const place = snapshot.locations.find((value) => value.id === item.locationId); return <Box key={item.id} sx={{ p: 1.25, border: 1, borderColor: 'divider' }}><Stack direction="row" justifyContent="space-between" alignItems="center"><Link component="button" fontWeight={700} onClick={() => setSelectedCombat(item.id)}>{item.cause}</Link><Chip size="small" color={item.status === 'active' ? 'error' : 'default'} label={item.status === 'active' ? '进行中' : '已结束'} /></Stack><Typography variant="caption" color="text.secondary"><Link component="button" variant="caption" onClick={() => openLocation(item.locationId)}>{place?.name ?? item.locationId}</Link> · {item.sides.map((side) => side.participantIds.map(nameOf).join('、')).join(' 对 ')} · {item.winnerSideId ? `${item.winnerSideId.toUpperCase()} 方获胜` : item.lastSummary}</Typography></Box>; })}{!snapshot.combats.length && <Typography color="text.secondary">尚无战斗记录</Typography>}</Stack></Box></>;
}

function RulesView({ snapshot }: { snapshot: WorldSnapshot }) {
  return (
    <>
      <div className="page-heading">
        <div><span className="eyebrow">HEAVENLY RULES</span><h1>天道规则</h1></div>
        <div className="heading-stat"><span>启用规则</span><strong>{snapshot.rules.filter((rule) => rule.enabled).length}</strong></div>
      </div>
      {snapshot.diagnostics.some((item) => !item.accepted) && <Stack spacing={1} mb={1.5}>{snapshot.diagnostics.filter((item) => !item.accepted).slice(0, 5).map((item) => <Alert key={item.commandId} severity="warning" variant="outlined"><strong>{item.kind}</strong> · {item.commandId}：{item.reason}</Alert>)}</Stack>}
      <div className="rules-panel panel-frame">
        <div className="rules-header rules-grid"><span>状态</span><span>规则</span><span>作用域</span><span>触发器</span><span>命中次数</span></div>
        {snapshot.rules.map((rule) => (
          <div className="rule-row rules-grid" key={rule.id}>
            <span><i className={rule.enabled ? 'rule-on' : 'rule-off'} />{rule.enabled ? '运行中' : '已停用'}</span>
            <strong>{rule.name}<small>{rule.id}</small></strong>
            <span>{rule.scope}</span>
            <span>{rule.trigger}</span>
            <b>{rule.hitCount.toLocaleString('zh-CN')}</b>
          </div>
        ))}
      </div>
    </>
  );
}

export function App() {
  const snapshot = useWorldStore((state) => state.snapshot);
  const activeView = useWorldStore((state) => state.activeView);
  const selectedLocationId = useWorldStore((state) => state.selectedLocationId);
  const notice = useWorldStore((state) => state.notice);
  const error = useWorldStore((state) => state.error);
  const connect = useWorldStore((state) => state.connect);
  const setView = useWorldStore((state) => state.setView);
  const calculating = useWorldStore((state) => state.calculating);
  const calculationMonths = useWorldStore((state) => state.calculationMonths);
  const calculationProgress = useWorldStore((state) => state.calculationProgress);
  const selectedCultivatorId = useWorldStore((state) => state.selectedCultivatorId);
  const selectedFactionId = useWorldStore((state) => state.selectedFactionId);
  const selectedFamilyId = useWorldStore((state) => state.selectedFamilyId);
  const selectedCombatId = useWorldStore((state) => state.selectedCombatId);
  const advanceMonths = useWorldStore((state) => state.advanceMonths);
  const save = useWorldStore((state) => state.save);
  const load = useWorldStore((state) => state.load);
  const clearNotice = useWorldStore((state) => state.clearNotice);
  const setSelectedCultivator = useWorldStore((state) => state.setSelectedCultivator);
  const setSelectedLocation = useWorldStore((state) => state.setSelectedLocation);
  const setSelectedFaction = useWorldStore((state) => state.setSelectedFaction);
  const setSelectedFamily = useWorldStore((state) => state.setSelectedFamily);
  const setSelectedCombat = useWorldStore((state) => state.setSelectedCombat);
  const toggleFocus = useWorldStore((state) => state.toggleFocus);
  const submitCommand = useWorldStore((state) => state.submitCommand);
  const updateContentPack = useWorldStore((state) => state.updateContentPack);
  const removeContentPack = useWorldStore((state) => state.removeContentPack);
  const installedContentPacks = useWorldStore((state) => state.installedContentPacks);
  const toggleContentPack = useWorldStore((state) => state.toggleContentPack);
  const [detailModals, setDetailModals] = useState<DetailModal[]>([]);
  const nextDetailKey = useRef(1);
  const pushDetail = (detail: Omit<DetailModal, 'key'>) => setDetailModals((current) => [...current, { ...detail, key: nextDetailKey.current++ } as DetailModal]);
  const closeDetail = (key: number) => setDetailModals((current) => current.filter((item) => item.key !== key));

  useEffect(() => connect(), [connect]);
  useEffect(() => { if (selectedCultivatorId != null) { pushDetail({ kind: 'cultivator', id: selectedCultivatorId }); setSelectedCultivator(null); } }, [selectedCultivatorId]);
  useEffect(() => { if (selectedFactionId != null) { pushDetail({ kind: 'faction', id: selectedFactionId }); setSelectedFaction(null); } }, [selectedFactionId]);
  useEffect(() => { if (selectedFamilyId != null) { pushDetail({ kind: 'family', id: selectedFamilyId }); setSelectedFamily(null); } }, [selectedFamilyId]);
  useEffect(() => { if (selectedCombatId != null) { pushDetail({ kind: 'combat', id: selectedCombatId }); setSelectedCombat(null); } }, [selectedCombatId]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(clearNotice, 2_800);
    return () => window.clearTimeout(timer);
  }, [clearNotice, notice]);

  if (!snapshot) {
    return (
      <main className="loading-screen">
        <div className="brand-mark large">天</div>
        <h1>万象天演</h1>
        <span>正在生成太初玄洲</span>
      </main>
    );
  }

  const selectedLocation = snapshot.locations.find((item) => item.id === selectedLocationId);
  const navigateFaction = (factionIdOrName: string) => {
    const faction = snapshot.factions.find((item) => item.id === factionIdOrName || item.name === factionIdOrName);
    if (!faction) return;
    setSelectedCultivator(null); setSelectedLocation(null); setSelectedFaction(faction.id); setView('factions');
  };

  return (
    <div className="app-shell">
      <AppBar position="fixed" elevation={1} color="transparent" sx={{ bgcolor: 'background.paper', color: 'text.primary', borderBottom: 1, borderColor: 'divider' }}>
        <Toolbar component="header" sx={{ minHeight: { xs: 112, sm: 68 }, display: 'grid', gridTemplateColumns: { xs: '1fr auto', sm: '230px minmax(180px, 1fr) auto minmax(180px, 1fr)' }, gridTemplateRows: { xs: '56px 48px', sm: '1fr' }, gap: { xs: '0 8px', sm: 2 }, px: { xs: 1.5, sm: 2.5 }, '&.MuiToolbar-root': { minHeight: { xs: 112, sm: 68 } } }}>
          <Stack direction="row" spacing={1.25} alignItems="center" minWidth={0}>
            <Box className="brand-mark">天</Box>
            <Box sx={{ minWidth: 0, display: { xs: 'none', sm: 'block' } }}><Typography fontWeight={700} noWrap>万象天演</Typography><Typography variant="caption" color="text.secondary" display="block">CULTIVATION WORLD</Typography></Box>
          </Stack>
          <Stack direction="row" spacing={1} alignItems="center" justifySelf="end">
            <BookOpenCheck size={18} />
            <Box><Typography variant="body2" fontWeight={700} noWrap>{formatDate(snapshot.summary.year, snapshot.summary.month)}</Typography><Typography variant="caption" color={calculating ? 'primary.main' : 'text.secondary'}>{calculating ? '正在计算，当前为只读状态' : '等待手动推进'}</Typography></Box>
          </Stack>
          <Box sx={{ gridColumn: { xs: 1, sm: 'auto' }, gridRow: { xs: 2, sm: 'auto' } }}><TimeControls calculating={calculating} calculationMonths={calculationMonths} progress={calculationProgress} onAdvance={advanceMonths} /></Box>
          <Stack direction="row" spacing={0.75} alignItems="center" justifySelf="end" sx={{ gridColumn: { xs: 2, sm: 'auto' }, gridRow: { xs: 2, sm: 'auto' } }}>
            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ display: { xs: 'none', lg: 'flex' } }}><Database size={16} /><Typography variant="body2" color="text.secondary">{formatCompact(snapshot.summary.livingCultivators)} 修士</Typography></Stack>
            <Tooltip title="读取本地存档"><span><IconButton disabled={calculating} onClick={() => void load()} aria-label="读取本地存档"><Upload size={19} /></IconButton></span></Tooltip>
            <Tooltip title="保存到本地"><span><IconButton disabled={calculating} onClick={() => void save()} aria-label="保存到本地"><Download size={19} /></IconButton></span></Tooltip>
          </Stack>
        </Toolbar>
      </AppBar>
      <Sidebar activeView={activeView} onViewChange={setView} />
      <main className="main-content" aria-busy={calculating}>
        {calculating && <Alert severity="info" variant="filled" sx={{ mb: 1.5 }}><Stack spacing={0.75}><Stack direction="row" justifyContent="space-between" gap={2}><span>正在计算：{calculationProgress?.module ?? '准备推演'}。此时只能查看，不能修改状态或发出指令。</span><strong>{calculationProgress?.percent ?? 0}%</strong></Stack><LinearProgress color="inherit" variant="determinate" value={calculationProgress?.percent ?? 0} /><Typography variant="caption">已完成 {calculationProgress?.completedMonths ?? 0} / {calculationProgress?.totalMonths ?? calculationMonths ?? 0} 个月 · 当前结算至玄历 {calculationProgress?.year ?? snapshot.summary.year} 年 {calculationProgress?.month ?? snapshot.summary.month} 月</Typography></Stack></Alert>}
        {activeView === 'overview' && <OverviewView snapshot={snapshot} />}
        {activeView === 'cultivators' && <CultivatorsView snapshot={snapshot} />}
        {activeView === 'families' && <FamiliesView snapshot={snapshot} />}
        {activeView === 'factions' && <FactionsView snapshot={snapshot} />}
        {activeView === 'opportunities' && <OpportunitiesView snapshot={snapshot} />}
        {activeView === 'combats' && <CombatsView snapshot={snapshot} showDetail={false} />}
        {activeView === 'chronicle' && <ChronicleView snapshot={snapshot} />}
        {activeView === 'rules' && <RulesEditorView snapshot={calculating ? { ...snapshot, running: true } : snapshot} />}
        {activeView === 'creator' && <CreatorInterventionView snapshot={snapshot} />}
        {activeView === 'content' && <ContentCatalogView catalog={snapshot.content} installedPacks={installedContentPacks} onUpdatePack={updateContentPack} onRemovePack={removeContentPack} onTogglePack={toggleContentPack} />}
        {activeView === 'creation' && <WorldCreationView currentWorld={snapshot.summary} catalog={snapshot.content} />}
      </main>
      {detailModals.map((detail) => {
        const cultivator = detail.kind === 'cultivator' ? snapshot.cultivators.find((item) => item.id === detail.id) : undefined;
        const faction = detail.kind === 'faction' ? snapshot.factions.find((item) => item.id === detail.id) : undefined;
        const family = detail.kind === 'family' ? snapshot.families.find((item) => item.id === detail.id) : undefined;
        const combat = detail.kind === 'combat' ? snapshot.combats.find((item) => item.id === detail.id) : undefined;
        if (!cultivator && !faction && !family && !combat) return null;
        return <Dialog key={detail.key} open onClose={() => closeDetail(detail.key)} fullWidth maxWidth="xl" scroll="paper" aria-label={`${detail.kind}详情`} PaperProps={{ sx: { height: { xs: '100%', sm: 'calc(100vh - 48px)' }, m: { xs: 0, sm: 3 }, maxWidth: '1440px' } }}>
          <DialogContent sx={{ p: { xs: 1.25, sm: 2.5 } }}>
            {cultivator && <CultivatorDetail cultivator={cultivator} snapshot={snapshot} readOnly={calculating} onBack={() => closeDetail(detail.key)} onToggleFocus={toggleFocus} onCultivator={(id) => pushDetail({ kind: 'cultivator', id })} onLocation={(id) => { closeDetail(detail.key); setSelectedLocation(id); setView('overview'); }} onFaction={(idOrName) => { const target = snapshot.factions.find((item) => item.id === idOrName || item.name === idOrName); if (target) pushDetail({ kind: 'faction', id: target.id }); }} onFamily={(id) => pushDetail({ kind: 'family', id })} onCombat={(id) => pushDetail({ kind: 'combat', id })} onCommand={submitCommand} />}
            {faction && <FactionDetail faction={faction} factions={snapshot.factions} regions={snapshot.regions} locations={snapshot.locations} cultivators={snapshot.cultivators} facts={snapshot.factionFacts} content={snapshot.content} summary={snapshot.summary} onBack={() => closeDetail(detail.key)} onCultivator={(id) => pushDetail({ kind: 'cultivator', id })} onLocation={(id) => { closeDetail(detail.key); setSelectedLocation(id); setView('overview'); }} />}
            {family && <FamilyDirectory snapshot={snapshot} selectedId={family.id} onSelect={(id) => id == null ? closeDetail(detail.key) : pushDetail({ kind: 'family', id })} onCultivator={(id) => pushDetail({ kind: 'cultivator', id })} onLocation={(id) => { closeDetail(detail.key); setSelectedLocation(id); setView('overview'); }} onCommand={submitCommand} />}
            {combat && <CombatsView snapshot={snapshot} combatId={combat.id} onClose={() => closeDetail(detail.key)} />}
          </DialogContent>
        </Dialog>;
      })}
      <LocationDrawer location={selectedLocation} content={snapshot.content} factions={snapshot.factions} knowledge={snapshot.locationKnowledge} cultivators={snapshot.cultivators} facts={snapshot.locationFacts} onClose={() => setSelectedLocation(null)} onCultivator={(id) => { setSelectedLocation(null); setSelectedCultivator(id); }} onFaction={navigateFaction} />
      <Snackbar open={Boolean(notice || error)} autoHideDuration={2_800} onClose={clearNotice} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        <Alert severity={error ? 'error' : 'success'} variant="filled" onClose={clearNotice}>{error ?? notice}</Alert>
      </Snackbar>
    </div>
  );
}
