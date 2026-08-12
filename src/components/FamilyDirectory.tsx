import { Box, Button, Chip, Divider, IconButton, Link, Stack, TextField, Tooltip, Typography } from '@mui/material';
import { ChevronDown, ChevronRight, Maximize2, Search, UserRound, UsersRound, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CommandDraft, FamilyMemberState, PartnershipState, WorldSnapshot } from '../simulation/model';
import { CultivatorLinkCard } from './CultivatorLinkCard';

interface Props { snapshot: WorldSnapshot; selectedId: string | null; onSelect: (id: string | null) => void; onCultivator: (id: number) => void; onLocation: (id: string) => void; onCommand: (command: CommandDraft) => void }

function livingCount(family: WorldSnapshot['families'][number], members: FamilyMemberState[]) {
  return family.memberIds.reduce((total, id) => total + (members.find((member) => member.id === id && !member.deathDate) ? 1 : 0), 0);
}

export function FamilyDirectory({ snapshot, selectedId, onSelect, onCultivator, onLocation }: Props) {
  const [search, setSearch] = useState('');
  const threshold = snapshot.summary.minimumRecognizedFamilyMembers;
  const families = useMemo(() => snapshot.families
    .filter((family) => livingCount(family, snapshot.familyMembers) >= threshold && family.name.includes(search))
    .sort((left, right) => right.prestige - left.prestige || livingCount(right, snapshot.familyMembers) - livingCount(left, snapshot.familyMembers) || left.id.localeCompare(right.id)), [search, snapshot.families, snapshot.familyMembers, threshold]);
  const selected = snapshot.families.find((family) => family.id === selectedId);

  if (selected) {
    const members = selected.memberIds.map((id) => snapshot.familyMembers.find((member) => member.id === id)).filter((member): member is FamilyMemberState => Boolean(member));
    const head = snapshot.familyMembers.find((member) => member.id === selected.headMemberId);
    const facts = snapshot.familyFacts.filter((fact) => fact.familyIds.includes(selected.id)).slice(0, 30);
    const recognized = livingCount(selected, snapshot.familyMembers) >= threshold;
    const parentFamily = snapshot.families.find((family) => family.id === selected.parentFamilyId);
    const branchFamilies = snapshot.families.filter((family) => family.parentFamilyId === selected.id && family.memberIds.length > 0)
      .sort((left, right) => right.prestige - left.prestige || left.id.localeCompare(right.id));
    return <>
      <Button startIcon={<X size={17} />} onClick={() => onSelect(null)} sx={{ mb: 1.5 }}>关闭家族详情</Button>
      <Box className="page-heading"><Box><Typography variant="overline" color="secondary.main">FAMILY PROFILE</Typography><Typography variant="h4" component="h1">{selected.name}</Typography></Box><Stack direction="row" gap={1}><Chip label={parentFamily ? `${parentFamily.name}分家` : recognized ? '正式家族' : '血缘家谱'} color={recognized ? 'primary' : 'default'} /><Box className="heading-stat"><span>家族威望</span><strong>{selected.prestige}</strong></Box></Stack></Box>
      <Box className="panel-frame" sx={{ p: 2.5 }}>
        <Box display="grid" gridTemplateColumns={{ xs: '1fr', md: '250px minmax(0, 1fr)' }} gap={2.5}>
          <Box>
            <Typography variant="subtitle2">家族概况</Typography>
            <Typography mt={1}>家主：{head?.cultivatorId ? <CultivatorLinkCard name={head.name} onClick={() => onCultivator(head.cultivatorId!)} compact /> : head?.name ?? '无'}</Typography>
            <Typography>总成员：{members.length} · 在世：{members.filter((member) => !member.deathDate).length} · 修士：{members.filter((member) => member.cultivatorId).length}</Typography>
            <Typography>正式家族门槛：{threshold} 名在世成员</Typography>
            <Typography>历史峰值：{selected.peakPrestige}</Typography>
            {parentFamily && <Typography>主家：<Link component="button" onClick={() => onSelect(parentFamily.id)}>{parentFamily.name}</Link></Typography>}
            <Link component="button" onClick={() => onLocation(selected.homeLocationId)}>查看主家地点</Link>
          </Box>
          <Box minWidth={0}><Typography variant="subtitle2" mb={1}>树形家谱</Typography><FamilyTree members={members} partnerships={snapshot.partnerships} cultivators={snapshot.cultivators} onCultivator={onCultivator} /></Box>
        </Box>
        {branchFamilies.length > 0 && <><Divider sx={{ my: 2 }} /><Typography variant="subtitle2" mb={1}>分家</Typography><Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' }, gap: 1 }}>{branchFamilies.map((family) => <Button key={family.id} variant="outlined" onClick={() => onSelect(family.id)} sx={{ justifyContent: 'space-between', px: 1.25, py: 0.8 }}><Box textAlign="left"><Typography variant="body2" fontWeight={700}>{family.name}</Typography><Typography variant="caption" color="text.secondary">在世 {livingCount(family, snapshot.familyMembers)} · 修士 {family.memberIds.filter((id) => snapshot.familyMembers.find((member) => member.id === id)?.cultivatorId).length}</Typography></Box><Chip size="small" label={`威望 ${family.prestige}`} /></Button>)}</Box></>}
        <Divider sx={{ my: 2 }} /><Typography variant="subtitle2">家族事实</Typography><Stack mt={1} spacing={1}>{facts.map((fact) => <Box key={fact.id} sx={{ pl: 1, borderLeft: 2, borderColor: 'divider' }}><Typography variant="body2" fontWeight={700}>{fact.title}</Typography><Typography variant="caption" color="text.secondary">{fact.year}年{fact.month}月 · {fact.detail}</Typography></Box>)}{!facts.length && <Typography color="text.secondary">暂无家族事实</Typography>}</Stack>
      </Box>
    </>;
  }

  return <><Box className="page-heading"><Box><Typography variant="overline" color="secondary.main">FAMILY INDEX</Typography><Typography variant="h4" component="h1">家族目录</Typography></Box><Box className="heading-stat"><span>正式家族</span><strong>{families.length}</strong></Box></Box><Typography variant="body2" color="text.secondary" mb={1.5}>仅显示在世成员不少于 {threshold} 人的家族；分家保留独立家谱，不会被平铺进主家家谱。</Typography><Stack direction="row" mb={1.5}><TextField size="small" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="搜索家族" InputProps={{ startAdornment: <Search size={16} /> }} /></Stack><Box className="panel-frame" sx={{ p: 2 }}><Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, gap: 1 }}>{families.map((family) => { const members = family.memberIds.map((id) => snapshot.familyMembers.find((member) => member.id === id)).filter(Boolean); const parent = snapshot.families.find((candidate) => candidate.id === family.parentFamilyId); return <Button key={family.id} onClick={() => onSelect(family.id)} sx={{ justifyContent: 'space-between', border: 1, borderColor: 'divider', p: 1.5 }}><span>{family.name}{parent && <small style={{ display: 'block' }}>{parent.name}分家</small>}<small style={{ display: 'block' }}>在世 {livingCount(family, snapshot.familyMembers)} · 总成员 {members.length} · 修士 {members.filter((member) => member?.cultivatorId).length}</small></span><strong>{family.prestige}</strong></Button>; })}{!families.length && <Typography color="text.secondary">当前没有达到人数门槛的正式家族。</Typography>}</Box></Box></>;
}

function FamilyTree({ members, partnerships, cultivators, onCultivator }: { members: FamilyMemberState[]; partnerships: PartnershipState[]; cultivators: WorldSnapshot['cultivators']; onCultivator: (id: number) => void }) {
  const roots = useMemo(() => buildFamilyTree(members, partnerships), [members, partnerships]);
  const viewportRef = useRef<HTMLDivElement>(null); const canvasRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1); const [naturalSize, setNaturalSize] = useState({ width: 1, height: 1 });
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const measure = () => setNaturalSize({ width: Math.max(1, canvas.scrollWidth), height: Math.max(1, canvas.scrollHeight) });
    measure(); const observer = new ResizeObserver(measure); observer.observe(canvas); return () => observer.disconnect();
  }, [roots]);
  const changeZoom = useCallback((value: number) => setZoom(Math.min(1.25, Math.max(0.4, Math.round(value * 10) / 10))), []);
  const fit = useCallback(() => { const viewport = viewportRef.current; if (!viewport) return; changeZoom(Math.min(1, (viewport.clientWidth - 24) / naturalSize.width)); }, [changeZoom, naturalSize.width]);
  return <Box sx={{ border: 1, borderColor: 'divider', bgcolor: 'action.hover', minHeight: 250 }}>
    <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ position: 'sticky', top: 0, zIndex: 3, px: 1, py: 0.5, bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider' }}>
      <Typography variant="caption" color="text.secondary">{members.length} 名成员 · {Math.round(zoom * 100)}%</Typography>
      <Stack direction="row"><Tooltip title="缩小"><IconButton size="small" onClick={() => changeZoom(zoom - 0.1)} disabled={zoom <= 0.4}><ZoomOut size={17} /></IconButton></Tooltip><Tooltip title="恢复 100%"><IconButton size="small" onClick={() => setZoom(1)}>100%</IconButton></Tooltip><Tooltip title="适应窗口"><IconButton size="small" onClick={fit}><Maximize2 size={16} /></IconButton></Tooltip><Tooltip title="放大"><IconButton size="small" onClick={() => changeZoom(zoom + 0.1)} disabled={zoom >= 1.25}><ZoomIn size={17} /></IconButton></Tooltip></Stack>
    </Stack>
    <Box ref={viewportRef} sx={{ overflow: 'auto', maxHeight: '65vh', minHeight: 210, p: 1.5 }}>
      <Box sx={{ position: 'relative', width: naturalSize.width * zoom, height: naturalSize.height * zoom, minWidth: '100%' }}>
        <Stack ref={canvasRef} spacing={3} alignItems="flex-start" sx={{ position: 'absolute', top: 0, left: 0, width: 'max-content', minWidth: '100%', transform: `scale(${zoom})`, transformOrigin: 'top left' }}>
          {roots.map((root) => <FamilyBranch key={root.primary.id} node={root} cultivators={cultivators} onCultivator={onCultivator} collapsed={collapsed} onToggle={(id) => setCollapsed((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; })} />)}
        </Stack>
      </Box>
    </Box>
  </Box>;
}

interface FamilyTreeNode { primary: FamilyMemberState; partner?: FamilyMemberState; children: FamilyTreeNode[] }

function buildFamilyTree(members: FamilyMemberState[], partnerships: PartnershipState[]): FamilyTreeNode[] {
  const byId = new Map(members.map((member) => [member.id, member])); const memberIds = new Set(byId.keys()); const claimed = new Set<string>();
  const partnerOf = (id: string) => { const pair = partnerships.find((item) => !item.endedAt && (item.leftMemberId === id || item.rightMemberId === id)); const partnerId = pair ? pair.leftMemberId === id ? pair.rightMemberId : pair.leftMemberId : undefined; return partnerId ? byId.get(partnerId) : undefined; };
  const build = (member: FamilyMemberState, lineage: Set<string>): FamilyTreeNode => {
    const partner = partnerOf(member.id); const group = [member, ...(partner && !lineage.has(partner.id) ? [partner] : [])].filter((item, index, all) => all.findIndex((candidate) => candidate.id === item.id) === index);
    group.forEach((item) => claimed.add(item.id)); const groupIds = new Set(group.map((item) => item.id)); const nextLineage = new Set([...lineage, ...groupIds]);
    const children = members.filter((candidate) => !claimed.has(candidate.id) && candidate.parentIds.some((parentId) => groupIds.has(parentId))).sort(compareMembers).map((child) => build(child, nextLineage));
    return { primary: member, partner: group.find((item) => item.id !== member.id), children };
  };
  const roots = members.filter((member) => !member.parentIds.some((id) => memberIds.has(id))).sort(compareMembers); const nodes: FamilyTreeNode[] = [];
  for (const root of roots) { if (claimed.has(root.id)) continue; const partner = partnerOf(root.id); if (partner?.parentIds.some((id) => memberIds.has(id))) continue; nodes.push(build(root, new Set())); }
  for (const member of [...members].sort(compareMembers)) if (!claimed.has(member.id)) nodes.push(build(member, new Set()));
  return nodes;
}

function FamilyBranch({ node, cultivators, onCultivator, collapsed, onToggle }: { node: FamilyTreeNode; cultivators: WorldSnapshot['cultivators']; onCultivator: (id: number) => void; collapsed: Set<string>; onToggle: (id: string) => void }) {
  const hasChildren = node.children.length > 0;
  const isCollapsed = collapsed.has(node.primary.id);
  return <Stack alignItems="center" width="max-content"><PartnerGroup primary={node.primary} partner={node.partner} cultivators={cultivators} onCultivator={onCultivator} hasChildren={hasChildren} collapsed={isCollapsed} onToggle={() => onToggle(node.primary.id)} />{hasChildren && !isCollapsed && <><Box sx={{ width: 2, height: 18, bgcolor: 'primary.main' }} /><Box className="family-tree-children" sx={{ display: 'flex', alignItems: 'flex-start', '& > .family-tree-child': { position: 'relative', pt: '20px', px: '6px' }, '& > .family-tree-child::before, & > .family-tree-child::after': { content: '""', position: 'absolute', top: 0, width: '50%', height: 20, borderTop: 2, borderColor: 'primary.main' }, '& > .family-tree-child::before': { right: '50%', borderRight: 2 }, '& > .family-tree-child::after': { left: '50%', borderLeft: 2 }, '& > .family-tree-child:first-of-type::before, & > .family-tree-child:last-of-type::after': { borderTop: 0 }, '& > .family-tree-child:only-of-type::before, & > .family-tree-child:only-of-type::after': { borderTop: 0 } }}>{node.children.map((child) => <Box className="family-tree-child" key={child.primary.id}><FamilyBranch node={child} cultivators={cultivators} onCultivator={onCultivator} collapsed={collapsed} onToggle={onToggle} /></Box>)}</Box></>}</Stack>;
}

function PartnerGroup({ primary, partner, cultivators, onCultivator, hasChildren, collapsed, onToggle }: { primary: FamilyMemberState; partner?: FamilyMemberState; cultivators: WorldSnapshot['cultivators']; onCultivator: (id: number) => void; hasChildren: boolean; collapsed: boolean; onToggle: () => void }) { return <Stack direction="row" alignItems="center"><MemberCard member={primary} cultivator={primary.cultivatorId ? cultivators.find((item) => item.id === primary.cultivatorId) : undefined} onCultivator={onCultivator} />{partner && <><Box sx={{ width: 12, height: 2, bgcolor: 'secondary.main' }} /><Typography variant="caption" color="secondary.main" fontWeight={700} px={0.4}>伴侣</Typography><Box sx={{ width: 12, height: 2, bgcolor: 'secondary.main' }} /><MemberCard member={partner} cultivator={partner.cultivatorId ? cultivators.find((item) => item.id === partner.cultivatorId) : undefined} onCultivator={onCultivator} /></>}{hasChildren && <Tooltip title={collapsed ? '展开后代' : '收起后代'}><IconButton size="small" aria-label={collapsed ? '展开后代' : '收起后代'} onClick={onToggle} sx={{ ml: 0.5, bgcolor: 'background.paper', border: 1, borderColor: 'divider' }}>{collapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}</IconButton></Tooltip>}</Stack>; }

function MemberCard({ member, cultivator, onCultivator }: { member: FamilyMemberState; cultivator?: WorldSnapshot['cultivators'][number]; onCultivator: (id: number) => void }) { return <Box component={member.cultivatorId ? 'button' : 'div'} onClick={member.cultivatorId ? () => onCultivator(member.cultivatorId!) : undefined} sx={{ width: 126, minHeight: 68, p: 0.8, border: 1, borderColor: member.deathDate ? 'divider' : member.cultivatorId ? 'primary.main' : 'divider', bgcolor: member.deathDate ? 'action.disabledBackground' : 'background.paper', color: 'text.primary', cursor: member.cultivatorId ? 'pointer' : 'default', textAlign: 'left', font: 'inherit' }}><Stack direction="row" gap={0.5} alignItems="center">{member.cultivatorId ? <UsersRound size={14} /> : <UserRound size={14} />}<Typography variant="body2" fontWeight={700} noWrap>{member.name}</Typography></Stack><Typography variant="caption" color="text.secondary" display="block">{member.cultivatorId ? '修士' : '凡俗成员'} · {member.deathDate ? '已故' : '在世'}</Typography><Typography variant="caption" color="text.secondary">{cultivator ? `${cultivator.age}岁 · ${cultivator.realm}` : `${member.birthDate.year} 年生`}</Typography></Box>; }

function compareMembers(left: FamilyMemberState, right: FamilyMemberState) { return left.birthDate.year - right.birthDate.year || left.birthDate.month - right.birthDate.month || left.id.localeCompare(right.id); }
