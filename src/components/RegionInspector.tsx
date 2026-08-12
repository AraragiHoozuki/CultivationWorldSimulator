import { Box, Chip, LinearProgress, Paper, Stack, Typography } from '@mui/material';
import { Activity, MapPin, Mountain, ShieldAlert, Sprout, UsersRound } from 'lucide-react';
import type { ContentCatalogSnapshot } from '../content/types';
import type { FactionState, LocationState, RegionState } from '../simulation/model';
import { formatCompact } from '../utils/format';

interface RegionInspectorProps { region?: RegionState; locations: LocationState[]; factions: FactionState[]; content: ContentCatalogSnapshot; onSelectLocation: (id: string) => void }

export function RegionInspector({ region, locations, factions, content, onSelectLocation }: RegionInspectorProps) {
  if (!region) return null;
  const local = locations.filter((item) => item.regionId === region.id);
  const controller = factions.find((item) => item.id === region.controllingFactionId)?.name ?? '无稳定控制者';
  const resourceName = new Map<string, string>(content.resources.map((item) => [item.id, item.name]));
  const stats = [
    { label: '人口', value: formatCompact(region.population), icon: UsersRound }, { label: '灵气', value: region.aura, icon: Activity },
    { label: '危险', value: region.danger, icon: ShieldAlert }, { label: '繁荣', value: region.prosperity, icon: Mountain },
    { label: '地点', value: local.length, icon: MapPin }, { label: '市场活跃', value: `${region.marketActivity}%`, icon: Activity },
  ];
  return <Paper component="aside" variant="outlined" className="region-inspector" sx={{ p: 2 }}>
    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" pb={1.5} borderBottom={1} borderColor="divider"><Box><Typography variant="overline" color="secondary.main">{region.terrain}</Typography><Typography variant="h6">{region.name}</Typography></Box><Typography variant="caption" color="text.secondary">R-{region.id.toString().padStart(2, '0')}</Typography></Stack>
    <Box className="region-stats" sx={{ mt: 1.5 }}>{stats.map(({ label, value, icon: Icon }) => <Box component="div" key={label}><Typography component="dt"><Icon size={16} />{label}</Typography><Typography component="dd">{value}</Typography></Box>)}</Box>
    <Box mt={2} pt={1.5} borderTop={1} borderColor="divider"><Stack direction="row" alignItems="center" spacing={0.75} mb={1}><Sprout size={15} /><Typography variant="caption" color="text.secondary">地点资源汇总</Typography></Stack><Stack spacing={0.5}>{Object.entries(region.resources).filter(([, value]) => value > 0).slice(0, 5).map(([id, value]) => <Stack key={id} direction="row" justifyContent="space-between"><Typography variant="caption">{resourceName.get(id) ?? id}</Typography><Typography variant="caption">库存 {formatCompact(value)} · 净 {region.lastNet.resources[id] ?? 0}</Typography></Stack>)}</Stack></Box>
    <Box mt={2} pt={1.5} borderTop={1} borderColor="divider"><Typography variant="caption" color="text.secondary">地点分组</Typography><Stack direction="row" flexWrap="wrap" gap={0.75} mt={1}>{local.sort((left, right) => left.category.localeCompare(right.category) || left.id.localeCompare(right.id)).map((place) => <Chip key={place.id} size="small" variant="outlined" label={`${place.name} · L${place.level}`} onClick={() => onSelectLocation(place.id)} />)}</Stack></Box>
    <Stack spacing={1.75} mt={2}><Box><Typography variant="caption" color="text.secondary">控制势力</Typography><Typography variant="body1" fontWeight={700} color="secondary.main">{controller}</Typography></Box><Gauge label="灵气浓度" value={region.aura} color="primary" /><Gauge label="环境风险" value={region.danger} color="error" /></Stack>
  </Paper>;
}
function Gauge({ label, value, color }: { label: string; value: number; color: 'primary' | 'error' }) { return <Box><Stack direction="row" justifyContent="space-between" mb={0.75}><Typography variant="caption" color="text.secondary">{label}</Typography><Typography variant="caption" color={`${color}.main`}>{value}%</Typography></Stack><LinearProgress variant="determinate" value={value} color={color} sx={{ height: 6, borderRadius: 1 }} /></Box>; }
