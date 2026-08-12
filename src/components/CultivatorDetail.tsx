import {
  Activity,
  X,
  BookOpen,
  Coins,
  Eye,
  EyeOff,
  HeartPulse,
  MapPin,
  Shield,
  Sparkles,
  Swords,
  Users,
} from 'lucide-react';
import {
  Box,
  Button,
  Chip,
  Divider,
  FormControl,
  InputLabel,
  LinearProgress,
  Link,
  MenuItem,
  Paper,
  Select,
  Stack,
  Tab,
  Tabs,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { useMemo, useState } from 'react';
import type { RegisteredCultivatorTrait } from '../content/types';
import type {
  CommandDraft,
  CultivatorSummary,
  FamilyMemberState,
  WorldDate,
  WorldRelation,
  WorldSnapshot,
} from '../simulation/model';
import { CultivatorLinkCard } from './CultivatorLinkCard';

interface Props {
  cultivator: CultivatorSummary;
  snapshot: WorldSnapshot;
  readOnly: boolean;
  onBack: () => void;
  onToggleFocus: (cultivatorId: number) => void;
  onCultivator: (cultivatorId: number) => void;
  onLocation: (locationId: string) => void;
  onFaction: (factionIdOrName: string) => void;
  onFamily: (familyId: string) => void;
  onCombat: (combatId: string) => void;
  onCommand: (command: CommandDraft) => void;
}

const GOAL_LABELS: Record<CultivatorSummary['goal'], string> = {
  advance: '境界精进',
  wealth: '积累财富',
  safety: '趋避风险',
  influence: '经营影响',
};

const ACTION_LABELS: Record<CultivatorSummary['currentAction'], string> = {
  cultivate: '修炼',
  breakthrough: '突破',
  trade: '交易',
  travel: '迁移',
  recover: '休养',
  explore: '探索',
  'join-faction': '加入势力',
  'leave-faction': '退出势力',
  'learn-technique': '研习功法',
  'transmit-technique': '传授功法',
  family: '家族事务',
};

const POSTURE_LABELS = { avoid: '避战', restrained: '克制', contest: '争胜', lethal: '致死' } as const;
const RELATION_LABELS: Record<string, string> = {
  master: '师父', disciple: '弟子', peer: '同门', ally: '盟友', enemy: '仇敌', faction: '势力隶属',
  partner: '伴侣', parent: '父母', child: '子女',
};

function dateLabel(value?: WorldDate) {
  return value ? `${value.year}年${value.month}月` : '未记录';
}

function percent(value?: number) {
  return value === undefined ? '未设置' : `${Math.round(value * 100)}%`;
}

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, minWidth: 0 }}>
    <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} mb={1.5}>
      <Typography variant="h6">{title}</Typography>{action}
    </Stack>
    {children}
  </Paper>;
}

function Stat({ icon: Icon, label, value, detail }: { icon: typeof Activity; label: string; value: string | number; detail?: string }) {
  return <Paper variant="outlined" sx={{ p: 1.5, minWidth: 0 }}>
    <Stack direction="row" spacing={0.75} alignItems="center"><Icon size={16} /><Typography variant="caption" color="text.secondary">{label}</Typography></Stack>
    <Typography variant="h6" mt={0.5}>{value}</Typography>
    {detail && <Typography variant="caption" color="text.secondary">{detail}</Typography>}
  </Paper>;
}

interface FamilyLink {
  id: string;
  name: string;
  role: string;
  cultivatorId?: number;
  deceased: boolean;
}

interface RelationRow {
  id: string;
  otherId: number;
  labels: string[];
  outgoing?: number;
  incoming?: number;
  createdAt: WorldDate;
  positiveInteractions?: number;
  lastChangedAt?: WorldDate;
  reason?: string;
}

export function CultivatorDetail({ cultivator, snapshot, readOnly, onBack, onToggleFocus, onCultivator, onLocation, onFaction, onFamily, onCombat, onCommand }: Props) {
  const [experienceView, setExperienceView] = useState<'recent' | 'lifetime'>('recent');
  const contentNames = useMemo(() => Object.fromEntries([
    ...snapshot.content.genders,
    ...snapshot.content.populationTypes,
    ...snapshot.content.cultivatorTraits,
    ...snapshot.content.cultivationAssets,
    ...snapshot.content.resources,
    ...snapshot.content.goals,
    ...snapshot.content.decisionProfiles,
    ...snapshot.content.planTemplates,
  ].map((item) => [item.id, item.name])), [snapshot.content]);
  const personality = snapshot.content.cultivatorTraits.find((item) => item.id === cultivator.personalityTagId);
  const spiritRoot = snapshot.content.cultivatorTraits.find((item) => item.id === cultivator.spiritRootId);
  const constitutions = cultivator.constitutionIds.map((id) => snapshot.content.cultivatorTraits.find((item) => item.id === id)).filter((item): item is NonNullable<typeof item> => Boolean(item));
  const familyMember = snapshot.familyMembers.find((item) => item.id === cultivator.familyMemberId);
  const faction = snapshot.factions.find((item) => item.id === cultivator.faction || item.name === cultivator.faction);
  const plan = snapshot.plans.find((item) => item.id === cultivator.currentPlanId);
  const combat = snapshot.combats.find((item) => item.id === cultivator.currentCombatId);
  const expedition = snapshot.expeditionTeams.find((item) => item.id === cultivator.currentExpeditionTeamId);
  const relatedDebts = snapshot.debts.filter((item) => item.creditorId === cultivator.id || item.debtorId === cultivator.id);
  const reputation = snapshot.reputationKnowledge.find((item) => item.subjectId === cultivator.id);
  const relationshipRows = useMemo(() => normalizeRelations(cultivator.id, snapshot.relations), [cultivator.id, snapshot.relations]);
  const familyLinks = useMemo(() => buildFamilyLinks(cultivator, snapshot.familyMembers, snapshot.partnerships), [cultivator, snapshot.familyMembers, snapshot.partnerships]);
  const legacyDisciple = snapshot.familyMembers.find((item) => item.id === cultivator.legacyDiscipleMemberId);
  const totalAssets = Object.values(cultivator.assets).reduce((sum, value) => sum + value, 0);
  const currentMonthIndex = snapshot.summary.year * 12 + snapshot.summary.month;
  const recentExperiences = cultivator.experiences.filter((fact) => currentMonthIndex - (fact.year * 12 + fact.month) <= 24).slice(0, 30);
  const lifetimeExperiences = cultivator.experiences.filter((fact) => fact.importance >= 2).slice().sort((left, right) => left.year - right.year || left.month - right.month);

  return <>
    <Button startIcon={<X size={17} />} onClick={onBack} sx={{ mb: 1.5 }}>关闭人物详情</Button>
    <div className="page-heading">
      <div>
        <span className="eyebrow">CULTIVATOR PROFILE</span>
        <h1>{cultivator.name}</h1>
        <Stack direction="row" gap={0.75} flexWrap="wrap" mt={0.75}>
          <Chip size="small" color="primary" variant="outlined" label={cultivator.realm} />
          <Chip size="small" variant="outlined" label={cultivator.alive ? '在世' : '已故'} />
          <Chip size="small" variant="outlined" label={contentNames[cultivator.personalityTagId] ?? cultivator.personalityTagId} />
        </Stack>
      </div>
      <Button
        variant={cultivator.focus ? 'outlined' : 'contained'}
        color={cultivator.focus ? 'error' : 'primary'}
        disabled={readOnly}
        startIcon={cultivator.focus ? <EyeOff size={17} /> : <Eye size={17} />}
        onClick={() => onToggleFocus(cultivator.id)}
      >{cultivator.focus ? '取消重点关注' : '设为重点关注'}</Button>
    </div>

    <Box display="grid" gridTemplateColumns={{ xs: '1fr 1fr', md: 'repeat(6, minmax(0, 1fr))' }} gap={1.25} mb={1.5}>
      <Stat icon={Sparkles} label="资质" value={cultivator.aptitude} />
      <Stat icon={Shield} label="年龄 / 总寿命" value={`${cultivator.age} / ${cultivator.lifespan}`} detail={`自然寿命 ${cultivator.baseLifespan} 年`} />
      <Stat icon={HeartPulse} label="健康 / 伤势" value={`${cultivator.health} / ${cultivator.injury}`} />
      <Stat icon={Users} label="影响力" value={cultivator.influence} />
      <Stat icon={Sparkles} label="名望 / 恶名" value={`${cultivator.renown} / ${cultivator.infamy}`} />
      <Stat icon={Coins} label="资产总量" value={totalAssets.toLocaleString('zh-CN')} />
    </Box>

    <Box display="grid" gridTemplateColumns={{ xs: '1fr', lg: 'minmax(0, 1.1fr) minmax(360px, .9fr)' }} gap={1.5} alignItems="start">
      <Stack spacing={1.5} minWidth={0}>
        <Section title="身份与人物词条">
          <Box display="grid" gridTemplateColumns={{ xs: '1fr 1fr', sm: 'repeat(3, 1fr)' }} gap={1.5}>
            <Value label="性别" value={contentNames[cultivator.genderId] ?? cultivator.genderId} />
            <Value label="种族" value={contentNames[cultivator.raceId] ?? cultivator.raceId} />
            <Value label="性格" value={contentNames[cultivator.personalityTagId] ?? cultivator.personalityTagId} />
            <Value label="灵根" value={contentNames[cultivator.spiritRootId] ?? cultivator.spiritRootId} />
            <Value label="体质" value={cultivator.constitutionIds.map((id) => contentNames[id] ?? id).join('、')} />
            <Value label="法术 / 装备" value={`${contentNames[cultivator.spellId] ?? cultivator.spellId} / ${contentNames[cultivator.equippedItemId ?? ''] ?? cultivator.equippedItemId ?? '无'}`} />
          </Box>
          <Divider sx={{ my: 1.5 }} />
          <TraitDetails title="性格倾向" trait={personality} personality />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} mt={1.5}>
            <Box flex={1}><TraitDetails title="灵根修正" trait={spiritRoot} /></Box>
            <Box flex={1}><Typography variant="subtitle2" mb={0.75}>体质修正（完整叠加）</Typography><Stack spacing={1}>{constitutions.map((trait) => <TraitDetails key={trait.id} title={trait.name} trait={trait} />)}</Stack></Box>
          </Stack>
        </Section>

        <Section title="修炼、功法与突破">
          <Stack direction="row" justifyContent="space-between"><Typography variant="body2">修炼进度</Typography><Typography fontWeight={700}>{cultivator.progress}%</Typography></Stack>
          <LinearProgress variant="determinate" value={cultivator.progress} sx={{ mt: 0.75, mb: 1.5, height: 8 }} />
          <Stack direction="row" justifyContent="space-between"><Typography variant="body2">突破准备</Typography><Typography fontWeight={700}>{Math.round(cultivator.breakthroughPreparation)}</Typography></Stack>
          <LinearProgress color="secondary" variant="determinate" value={Math.min(100, cultivator.breakthroughPreparation)} sx={{ mt: 0.75, mb: 1.5, height: 8 }} />
          <Typography variant="subtitle2">功法收藏</Typography>
          <Stack direction="row" gap={0.75} flexWrap="wrap" mt={0.75}>
            {cultivator.techniques.map((item) => <Chip key={item.techniqueId} size="small" color={item.techniqueId === cultivator.mainTechniqueId ? 'primary' : 'default'} variant={item.techniqueId === cultivator.mainTechniqueId ? 'filled' : 'outlined'} label={`${contentNames[item.techniqueId] ?? item.techniqueId} · 熟练 ${item.mastery}%${item.inherited ? ' · 传承' : ''}`} />)}
          </Stack>
          <Typography variant="body2" mt={1}>主修：<strong>{contentNames[cultivator.mainTechniqueId] ?? cultivator.mainTechniqueId}</strong>{cultivator.techniqueStudy ? `；正在研习 ${contentNames[cultivator.techniqueStudy.techniqueId] ?? cultivator.techniqueStudy.techniqueId}（${cultivator.techniqueStudy.monthsCompleted} 月）` : ''}</Typography>
          {cultivator.lastBreakthrough && <Box mt={1.5} p={1.25} border={1} borderColor="divider" bgcolor="action.hover">
            <Typography variant="subtitle2">最近一次突破构成</Typography>
            <Typography variant="body2" mt={0.5}>结果 {cultivator.lastBreakthrough.outcome} · 综合 {Math.round(cultivator.lastBreakthrough.score)} · 随机波动 {cultivator.lastBreakthrough.randomShift.toFixed(1)}</Typography>
            <Typography variant="caption" color="text.secondary">准备 {Math.round(cultivator.lastBreakthrough.preparation)} · 能力 {Math.round(cultivator.lastBreakthrough.aptitudeTraits)} · 功法 {Math.round(cultivator.lastBreakthrough.technique)} · 环境 {Math.round(cultivator.lastBreakthrough.environment)} · 资源 {Math.round(cultivator.lastBreakthrough.resources)} · 健康与支持 {Math.round(cultivator.lastBreakthrough.conditionSupport)} · 难度 {Math.round(cultivator.lastBreakthrough.difficulty)}</Typography>
          </Box>}
        </Section>

        <Section title="人物关系与家谱" action={<Chip size="small" variant="outlined" label={`${familyLinks.length} 名家谱关联`} />}>
          {cultivator.familyId && <Typography variant="body2" mb={1}>所属家族：<Link component="button" onClick={() => onFamily(cultivator.familyId!)}>{cultivator.familyName ?? cultivator.familyId}</Link> · 忠诚度 {cultivator.familyLoyalty}</Typography>}
          <Stack direction="row" gap={0.75} flexWrap="wrap">
            {familyLinks.map((item) => <Chip key={`${item.role}:${item.id}`} size="small" variant="outlined" clickable={item.cultivatorId !== undefined} onClick={item.cultivatorId !== undefined ? () => onCultivator(item.cultivatorId!) : undefined} label={`${item.role} · ${item.name}${item.deceased ? ' · 已故' : ''}`} />)}
            {!familyLinks.length && <Typography variant="body2" color="text.secondary">暂无家谱关联人物。</Typography>}
          </Stack>
          {legacyDisciple && <Typography variant="body2" mt={1}>指定衣钵弟子：{legacyDisciple.cultivatorId ? <CultivatorLinkCard name={legacyDisciple.name} onClick={() => onCultivator(legacyDisciple.cultivatorId!)} compact /> : legacyDisciple.name}</Typography>}
          <Divider sx={{ my: 1.5 }} />
          <Typography variant="subtitle2" mb={1}>所有已记录关系值</Typography>
          <TableContainer sx={{ maxHeight: 480 }}>
            <Table size="small" stickyHeader aria-label="人物关系值">
              <TableHead><TableRow><TableCell>关联人物</TableCell><TableCell>关系标签</TableCell><TableCell align="right">本方 → 对方</TableCell><TableCell align="right">对方 → 本方</TableCell><TableCell>相识 / 互动</TableCell><TableCell>最近变化</TableCell></TableRow></TableHead>
              <TableBody>{relationshipRows.map((relation) => {
                const other = snapshot.cultivators.find((item) => item.id === relation.otherId);
                return <TableRow key={relation.id} hover>
                <TableCell><CultivatorLinkCard cultivator={other} name={`修士 ${relation.otherId}`} onClick={() => onCultivator(relation.otherId)} compact /></TableCell>
                  <TableCell>{relation.labels.map((label) => RELATION_LABELS[label] ?? label).join('、') || '一般关系'}</TableCell>
                  <TableCell align="right"><RelationValue value={relation.outgoing} /></TableCell>
                  <TableCell align="right"><RelationValue value={relation.incoming} /></TableCell>
                  <TableCell>{dateLabel(relation.createdAt)}<Typography variant="caption" color="text.secondary" display="block">正向互动 {relation.positiveInteractions ?? 0} 次</Typography></TableCell>
                  <TableCell>{relation.reason ?? '未记录'}<Typography variant="caption" color="text.secondary" display="block">{dateLabel(relation.lastChangedAt)}</Typography></TableCell>
                </TableRow>;
              })}</TableBody>
            </Table>
          </TableContainer>
          {!relationshipRows.length && <Typography variant="body2" color="text.secondary" mt={1}>暂无可量化的人物关系。</Typography>}
        </Section>

        <Section title="人物经历" action={<Tabs value={experienceView} onChange={(_, value) => setExperienceView(value)} sx={{ minHeight: 32 }}><Tab value="recent" label="最近经历" sx={{ minHeight: 32, py: 0 }} /><Tab value="lifetime" label="生平" sx={{ minHeight: 32, py: 0 }} /></Tabs>}>
          <Stack spacing={1}>
            {experienceView === 'recent' && recentExperiences.map((fact) => <Box key={fact.id} pl={1.25} borderLeft={2} borderColor={fact.importance >= 2 ? 'secondary.main' : 'divider'}>
              <Typography variant="body2" fontWeight={700}>{fact.title}</Typography>
              <Typography variant="caption" color="text.secondary">{fact.year}年{fact.month}月 · {fact.detail || fact.reason}</Typography>
              <Stack direction="row" gap={1} flexWrap="wrap" mt={0.25}>
                {[...new Set(fact.participantIds.filter((id): id is number => typeof id === 'number'))].map((id) => <CultivatorLinkCard key={id} cultivator={snapshot.cultivators.find((item) => item.id === id)} name={String(id)} compact onClick={() => onCultivator(id)} />)}
                {fact.locationId && <Link component="button" variant="caption" onClick={() => onLocation(fact.locationId!)}>{snapshot.locations.find((item) => item.id === fact.locationId)?.name ?? fact.locationId}</Link>}
                {fact.factionIds.map((id) => <Link key={id} component="button" variant="caption" onClick={() => onFaction(id)}>{snapshot.factions.find((item) => item.id === id)?.name ?? id}</Link>)}
                {fact.familyIds.map((id) => <Link key={id} component="button" variant="caption" onClick={() => onFamily(id)}>{snapshot.families.find((item) => item.id === id)?.name ?? id}</Link>)}
                {fact.combatId && <Link component="button" variant="caption" onClick={() => onCombat(fact.combatId!)}>查看战斗</Link>}
              </Stack>
            </Box>)}
            {experienceView === 'lifetime' && lifetimeExperiences.map((fact) => { const monthsAgo = Math.max(0, currentMonthIndex - (fact.year * 12 + fact.month)); const ageAtEvent = Math.max(0, Math.floor((cultivator.age * 12 - monthsAgo) / 12)); return <Box key={fact.id} display="grid" gridTemplateColumns="56px minmax(0,1fr)" gap={1} alignItems="start"><Typography variant="body2" fontWeight={700} color="secondary.main">{ageAtEvent}岁</Typography><Box><Typography variant="body2">发生“{fact.title}”</Typography><Typography variant="caption" color="text.secondary">{fact.detail || fact.reason}</Typography></Box></Box>; })}
            {experienceView === 'recent' && !recentExperiences.length && <Typography variant="body2" color="text.secondary">最近两年暂无经历。</Typography>}
            {experienceView === 'lifetime' && !lifetimeExperiences.length && <Typography variant="body2" color="text.secondary">暂无重要生平事件。</Typography>}
          </Stack>
        </Section>
      </Stack>

      <Stack spacing={1.5} minWidth={0}>
        <Section title="当前位置与归属">
          <Stack spacing={1}>
            <Value label="区域" value={cultivator.regionName} />
            <Box><Typography variant="caption" color="text.secondary">地点</Typography><br />{cultivator.locationId ? <Link component="button" onClick={() => onLocation(cultivator.locationId!)}>{cultivator.locationName}</Link> : <Typography component="span">{cultivator.locationName}</Typography>}</Box>
            <Box><Typography variant="caption" color="text.secondary">势力</Typography><br />{faction ? <Link component="button" onClick={() => onFaction(faction.id)}>{faction.name}</Link> : <Typography component="span">{cultivator.faction}</Typography>}</Box>
          </Stack>
          {cultivator.journey && <Box mt={1.5} p={1.25} border={1} borderColor="warning.main">
            <Typography variant="subtitle2">旅途中</Typography>
            <Typography variant="body2" mt={0.5}><Link component="button" onClick={() => onLocation(cultivator.journey!.originLocationId)}>{snapshot.locations.find((item) => item.id === cultivator.journey!.originLocationId)?.name ?? '起点'}</Link> → <Link component="button" onClick={() => onLocation(cultivator.journey!.destinationLocationId)}>{snapshot.locations.find((item) => item.id === cultivator.journey!.destinationLocationId)?.name ?? '终点'}</Link></Typography>
            <Typography variant="caption" color="text.secondary">剩余 {cultivator.journey.remainingMonths}/{cultivator.journey.totalMonths} 月 · 路径危险 {Math.round(cultivator.journey.pathDanger)} · {cultivator.journey.lastIncident ?? '本月平安'}</Typography>
          </Box>}
        </Section>

        <Section title="当前行动与计划">
          <Stack direction="row" spacing={3}><Value label="长期目标" value={contentNames[cultivator.goalId] ?? GOAL_LABELS[cultivator.goal]} /><Value label="当前行动" value={`${ACTION_LABELS[cultivator.currentAction]} · 已持续 ${cultivator.actionMonths} 月`} /></Stack>
          <Box mt={1.25} p={1.25} bgcolor="action.hover"><Typography variant="caption" color="text.secondary">行动原因</Typography><Typography variant="body2">{cultivator.actionReason}</Typography></Box>
          <Typography variant="body2" mt={1.25}>决策档案：{contentNames[cultivator.decisionProfileId] ?? cultivator.decisionProfileId} · 活跃计划期至第 {cultivator.activePlannerUntilMonth} 月</Typography>
          {plan ? <Box mt={1.25} p={1.25} border={1} borderColor="divider">
            <Typography fontWeight={700}>{contentNames[plan.templateId] ?? plan.templateId} · {plan.status}</Typography>
            <Typography variant="caption" color="text.secondary">步骤 {plan.currentStepIndex + 1}/{plan.steps.length}：{plan.steps[plan.currentStepIndex]?.action ?? '已完成'} · {plan.statusReason}</Typography>
            {cultivator.focus && <Stack direction="row" gap={1} mt={1}><Button size="small" disabled={readOnly} onClick={() => onCommand({ kind: 'cancel-plan', source: 'player', actorId: cultivator.id, planId: plan.id, reason: '玩家取消计划' })}>取消计划</Button><Button size="small" disabled={readOnly} onClick={() => onCommand({ kind: 'replan', source: 'player', actorId: cultivator.id, reason: '玩家要求重新规划' })}>重新规划</Button></Stack>}
          </Box> : <Typography variant="body2" color="text.secondary" mt={1}>当前没有多阶段计划。</Typography>}
          {cultivator.lastDecisionBreakdown && <Box mt={1.5}><Typography variant="subtitle2">最近候选行动评分</Typography>{[...cultivator.lastDecisionBreakdown.candidates].sort((a, b) => b.total - a.total).map((item) => <Stack key={`${item.commandKind}:${item.action}`} direction="row" justifyContent="space-between" gap={1} py={0.4}><Box minWidth={0}><Typography variant="body2">{item.action}</Typography>{item.vetoReasons.length > 0 && <Typography variant="caption" color="error.main">否决：{item.vetoReasons.join('、')}</Typography>}</Box><Typography fontWeight={700}>{item.total}</Typography></Stack>)}</Box>}
        </Section>

        <Section title="战斗、探索与声誉">
          <Typography variant="body2">战意：<strong>{POSTURE_LABELS[cultivator.combatPolicy.posture]}</strong> · 撤退线：健康 {cultivator.combatPolicy.retreatHealthThreshold}</Typography>
          {combat ? <Typography variant="body2" mt={1}>当前战斗：<Link component="button" onClick={() => onCombat(combat.id)}>{combat.cause}</Link> · 第 {combat.round} 次交锋 · {combat.lastSummary}</Typography> : <Typography variant="body2" color="text.secondary" mt={1}>当前未参与战斗。</Typography>}
          {expedition ? <Typography variant="body2" mt={1}>探索队伍：{expedition.id} · {expedition.status} · 个人探索贡献 {expedition.members.find((item) => item.cultivatorId === cultivator.id)?.exploration ?? 0} · 战斗贡献 {expedition.members.find((item) => item.cultivatorId === cultivator.id)?.combat ?? 0}</Typography> : <Typography variant="body2" color="text.secondary" mt={1}>当前未加入探索队伍。</Typography>}
          <Typography variant="body2" mt={1}>声誉知情：{reputation?.cultivatorIds.length ?? 0} 名修士、{reputation?.factionIds.length ?? 0} 个势力</Typography>
        </Section>

        <Section title="资产与债务">
          <Stack spacing={0.75}>{Object.entries(cultivator.assets).map(([id, value]) => <Stack key={id} direction="row" justifyContent="space-between"><Typography variant="body2">{contentNames[id] ?? id}</Typography><Typography fontWeight={700}>{value.toLocaleString('zh-CN')}</Typography></Stack>)}{!Object.keys(cultivator.assets).length && <Typography variant="body2" color="text.secondary">没有登记资产。</Typography>}</Stack>
          {relatedDebts.length > 0 && <><Divider sx={{ my: 1.5 }} /><Typography variant="subtitle2" mb={0.75}>资源债务</Typography><Stack spacing={0.75}>{relatedDebts.map((debt) => { const otherId = debt.creditorId === cultivator.id ? debt.debtorId : debt.creditorId; return <Stack key={debt.id} direction="row" justifyContent="space-between" gap={1}><CultivatorLinkCard cultivator={snapshot.cultivators.find((item) => item.id === otherId)} name={String(otherId)} compact onClick={() => onCultivator(otherId)} /><Typography variant="body2">{debt.creditorId === cultivator.id ? '应收' : '应付'} {debt.balance} {contentNames[debt.resourceId] ?? debt.resourceId} · {debt.status}</Typography></Stack>; })}</Stack></>}
        </Section>

        {cultivator.alive && cultivator.position.kind === 'location' && <CultivationActions cultivator={cultivator} snapshot={snapshot} contentNames={contentNames} readOnly={readOnly} onCommand={onCommand} />}
      </Stack>
    </Box>
  </>;
}

function Value({ label, value }: { label: string; value: React.ReactNode }) {
  return <Box minWidth={0}><Typography variant="caption" color="text.secondary">{label}</Typography><Typography variant="body2" fontWeight={700} sx={{ overflowWrap: 'anywhere' }}>{value}</Typography></Box>;
}

function TraitDetails({ title, trait, personality = false }: { title: string; trait?: RegisteredCultivatorTrait; personality?: boolean }) {
  if (!trait) return <Typography variant="body2" color="text.secondary">{title}：未找到词条定义。</Typography>;
  const metrics = personality ? [
    ['自主性', trait.autonomy], ['服从性', trait.obedience], ['社交倾向', trait.sociability], ['记仇倾向', trait.grudge],
    ['攻击性', trait.aggression], ['挑衅倾向', trait.provocation], ['残酷度', trait.cruelty], ['荣誉感', trait.honor],
    ['贪婪倾向', trait.greed], ['社会达尔文倾向', trait.socialDarwinismAffinity],
  ] as const : [
    ['修炼修正', trait.cultivationModifier], ['突破修正', trait.breakthroughModifier], ['恢复修正', trait.recoveryModifier],
    ['生育修正', trait.fertilityModifier], ['遗传权重', trait.inheritanceWeight],
  ] as const;
  return <Box><Typography variant="subtitle2">{title} · {trait.name}</Typography><Typography variant="caption" color="text.secondary">{trait.description}</Typography><Stack direction="row" gap={0.75} flexWrap="wrap" mt={0.75}>{metrics.map(([label, value]) => <Chip key={label} size="small" variant="outlined" label={`${label} ${percent(value)}`} />)}</Stack></Box>;
}

function RelationValue({ value }: { value?: number }) {
  if (value === undefined) return <Typography variant="caption" color="text.secondary">未记录</Typography>;
  return <Typography fontWeight={700} color={value >= 60 ? 'success.main' : value <= -60 ? 'error.main' : 'text.primary'}>{value}</Typography>;
}

function normalizeRelations(actorId: number, relations: WorldRelation[]): RelationRow[] {
  const byOther = new Map<number, RelationRow>();
  const add = (otherId: number, relation: WorldRelation, outgoing?: number, incoming?: number, labels: string[] = []) => {
    const existing = byOther.get(otherId);
    if (!existing) {
      byOther.set(otherId, { id: relation.id, otherId, labels, outgoing, incoming, createdAt: relation.createdAt, positiveInteractions: relation.positiveInteractionCount, lastChangedAt: relation.lastChangedAt, reason: relation.lastReason });
      return;
    }
    existing.labels = [...new Set([...existing.labels, ...labels])];
    existing.outgoing = outgoing ?? existing.outgoing;
    existing.incoming = incoming ?? existing.incoming;
    existing.positiveInteractions = Math.max(existing.positiveInteractions ?? 0, relation.positiveInteractionCount ?? 0);
    if (relation.lastChangedAt && (!existing.lastChangedAt || relation.lastChangedAt.year * 12 + relation.lastChangedAt.month >= existing.lastChangedAt.year * 12 + existing.lastChangedAt.month)) {
      existing.lastChangedAt = relation.lastChangedAt;
      existing.reason = relation.lastReason;
    }
  };
  for (const relation of relations) {
    if (relation.leftId === actorId && typeof relation.rightId === 'number') add(relation.rightId, relation, relation.leftToRight ?? relation.strength, relation.rightToLeft, relation.labels ?? (relation.kind ? [relativeLabel(relation.kind, true)] : []));
    else if (relation.rightId === actorId && typeof relation.leftId === 'number') add(relation.leftId, relation, relation.rightToLeft, relation.leftToRight ?? relation.strength, relation.labels ?? (relation.kind ? [relativeLabel(relation.kind, false)] : []));
    else if (relation.fromId === actorId && typeof relation.toId === 'number') add(relation.toId, relation, relation.strength, undefined, relation.kind ? [relativeLabel(relation.kind, true)] : []);
    else if (relation.toId === actorId && typeof relation.fromId === 'number') add(relation.fromId, relation, undefined, relation.strength, relation.kind ? [relativeLabel(relation.kind, false)] : []);
  }
  return [...byOther.values()].sort((left, right) => Math.max(Math.abs(right.outgoing ?? 0), Math.abs(right.incoming ?? 0)) - Math.max(Math.abs(left.outgoing ?? 0), Math.abs(left.incoming ?? 0)) || left.otherId - right.otherId || left.id.localeCompare(right.id));
}

function relativeLabel(kind: string, actorIsSource: boolean) {
  if (kind === 'master') return actorIsSource ? 'disciple' : 'master';
  if (kind === 'disciple') return actorIsSource ? 'master' : 'disciple';
  if (kind === 'parent') return actorIsSource ? 'child' : 'parent';
  if (kind === 'child') return actorIsSource ? 'parent' : 'child';
  return kind;
}

function buildFamilyLinks(cultivator: CultivatorSummary, members: FamilyMemberState[], partnerships: WorldSnapshot['partnerships']): FamilyLink[] {
  const current = members.find((item) => item.id === cultivator.familyMemberId);
  if (!current) return [];
  const memberById = new Map(members.map((item) => [item.id, item]));
  const values: FamilyLink[] = [];
  const add = (member: FamilyMemberState | undefined, role: string) => { if (member) values.push({ id: member.id, name: member.name, role, cultivatorId: member.cultivatorId, deceased: Boolean(member.deathDate) }); };
  partnerships.filter((item) => !item.endedAt && (item.leftMemberId === current.id || item.rightMemberId === current.id)).forEach((item) => add(memberById.get(item.leftMemberId === current.id ? item.rightMemberId : item.leftMemberId), '伴侣'));
  current.parentIds.forEach((id) => add(memberById.get(id), '父母'));
  members.filter((item) => item.parentIds.includes(current.id)).forEach((item) => add(item, '子女'));
  members.filter((item) => item.id !== current.id && item.parentIds.some((id) => current.parentIds.includes(id))).forEach((item) => add(item, '兄弟姐妹'));
  return [...new Map(values.map((item) => [`${item.role}:${item.id}`, item])).values()];
}

function CultivationActions({ cultivator, snapshot, contentNames, readOnly, onCommand }: { cultivator: CultivatorSummary; snapshot: WorldSnapshot; contentNames: Record<string, string>; readOnly: boolean; onCommand: (command: CommandDraft) => void }) {
  const [techniqueId, setTechniqueId] = useState('');
  const [targetId, setTargetId] = useState('');
  const techniques = snapshot.content.cultivationAssets.filter((item) => item.category === 'technique');
  const local = snapshot.cultivators.filter((item) => item.alive && item.id !== cultivator.id && item.locationId === cultivator.locationId);
  const disciples = new Set(snapshot.relations.filter((item) => item.kind === 'master' && item.fromId === cultivator.id).map((item) => item.toId));
  const target = Number(targetId);
  return <Section title="修炼与传承操作" action={readOnly ? <Chip size="small" color="info" label="计算中，只读" /> : undefined}>
    <Stack spacing={1.25}>
      <FormControl size="small" fullWidth disabled={readOnly}><InputLabel>功法</InputLabel><Select label="功法" value={techniqueId} onChange={(event) => setTechniqueId(event.target.value)}>{techniques.map((item) => <MenuItem key={item.id} value={item.id}>{item.name}</MenuItem>)}</Select></FormControl>
      <Stack direction="row" gap={1} flexWrap="wrap"><Button size="small" variant="outlined" disabled={readOnly || !techniqueId} startIcon={<BookOpen size={15} />} onClick={() => onCommand({ kind: 'learn-technique', source: 'player', actorId: cultivator.id, techniqueId, reason: '玩家安排研习功法' })}>研习</Button><Button size="small" variant="outlined" disabled={readOnly || !techniqueId} onClick={() => onCommand({ kind: 'switch-technique', source: 'player', actorId: cultivator.id, techniqueId, reason: '玩家切换主修功法' })}>切换主修</Button></Stack>
      <FormControl size="small" fullWidth disabled={readOnly}><InputLabel>同地点修士</InputLabel><Select label="同地点修士" value={targetId} onChange={(event) => setTargetId(event.target.value)}>{local.map((item) => <MenuItem key={item.id} value={String(item.id)}>{item.name} · {item.realm}</MenuItem>)}</Select></FormControl>
      <Stack direction="row" gap={1} flexWrap="wrap"><Button size="small" disabled={readOnly || !targetId} onClick={() => onCommand({ kind: 'accept-disciple', source: 'player', actorId: cultivator.id, targetId: target, reason: '玩家安排收徒' })}>收徒</Button><Button size="small" disabled={readOnly || !targetId || !techniqueId || !disciples.has(target)} onClick={() => onCommand({ kind: 'transmit-technique', source: 'player', actorId: cultivator.id, targetId: target, techniqueId, reason: '玩家安排传功' })}>传功</Button><Button size="small" disabled={readOnly || !targetId || !disciples.has(target)} onClick={() => onCommand({ kind: 'designate-legacy-disciple', source: 'player', actorId: cultivator.id, targetId: target, reason: '玩家指定衣钵弟子' })}>定衣钵</Button></Stack>
    </Stack>
  </Section>;
}
