import {
  Box,
  Checkbox,
  Chip,
  FormControl,
  InputLabel,
  ListItemText,
  MenuItem,
  Paper,
  Select,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { ChartNoAxesCombined } from 'lucide-react';
import { useMemo, useState, type MouseEvent } from 'react';
import type { WorldSnapshot, WorldStatisticsSample } from '../simulation/model';
import { formatCompact } from '../utils/format';

type Mode = 'realms' | 'world';
type Granularity = 1 | 12 | 120 | 1200;
type ScaleMode = 'independent' | 'absolute';
type MetricKey = keyof WorldStatisticsSample['metrics'];

interface SeriesDefinition {
  id: string;
  label: string;
  color: string;
  value: (sample: WorldStatisticsSample) => number;
  format: (value: number) => string;
}

const PALETTE = ['#2563eb', '#dc2626', '#059669', '#d97706', '#7c3aed', '#0891b2', '#be123c', '#4d7c0f', '#9333ea', '#475569', '#c2410c', '#0f766e'];
const GRANULARITIES: Array<{ value: Granularity; label: string }> = [
  { value: 1, label: '月' }, { value: 12, label: '年' }, { value: 120, label: '十年' }, { value: 1200, label: '百年' },
];
const METRICS: Array<{ key: MetricKey; label: string; format?: (value: number) => string }> = [
  { key: 'mortalPopulation', label: '凡俗人口', format: formatCompact },
  { key: 'livingCultivators', label: '在世修士', format: formatCompact },
  { key: 'averageAura', label: '平均灵气' },
  { key: 'averageDanger', label: '平均危险度' },
  { key: 'averageProsperity', label: '平均繁荣度' },
  { key: 'circulatingCurrency', label: '地点流通主货币', format: formatCompact },
  { key: 'factionCurrency', label: '势力主货币库存', format: formatCompact },
  { key: 'activeFactions', label: '活跃势力' },
  { key: 'activeCombats', label: '进行中战斗' },
  { key: 'activeOpportunities', label: '活跃机缘' },
];

function aggregate(samples: WorldStatisticsSample[], interval: Granularity) {
  const byBucket = new Map<number, WorldStatisticsSample>();
  for (const sample of samples) byBucket.set(Math.floor(sample.elapsedMonths / interval), sample);
  return [...byBucket.values()].sort((left, right) => left.elapsedMonths - right.elapsedMonths);
}

function dateLabel(sample: WorldStatisticsSample, granularity: Granularity) {
  if (granularity === 1) return `${sample.year}年${sample.month}月`;
  if (granularity === 12) return `${sample.year}年`;
  const years = granularity / 12;
  const start = Math.floor((sample.year - 1) / years) * years + 1;
  return `${start}-${start + years - 1}年`;
}

export function WorldTrendChart({ snapshot }: { snapshot: WorldSnapshot }) {
  const [mode, setMode] = useState<Mode>('realms');
  const [granularity, setGranularity] = useState<Granularity>(12);
  const [scaleMode, setScaleMode] = useState<ScaleMode>('absolute');
  const [metricKeys, setMetricKeys] = useState<MetricKey[]>(['mortalPopulation', 'livingCultivators', 'averageAura']);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const samples = useMemo(() => aggregate(snapshot.statisticsHistory, granularity), [granularity, snapshot.statisticsHistory]);
  const definitions = useMemo<SeriesDefinition[]>(() => {
    if (mode === 'realms') return snapshot.content.realms.map((realm, index) => ({ id: `realm:${realm.id}`, label: realm.name, color: PALETTE[index % PALETTE.length]!, value: (sample) => sample.realmCounts[realm.id] ?? 0, format: formatCompact }));
    return metricKeys.map((key, index) => { const metric = METRICS.find((item) => item.key === key)!; return { id: `metric:${key}`, label: metric.label, color: PALETTE[index % PALETTE.length]!, value: (sample) => sample.metrics[key], format: metric.format ?? ((value) => value.toFixed(1)) }; });
  }, [metricKeys, mode, snapshot.content.realms]);
  const visible = definitions.filter((item) => !hidden.has(item.id));
  const pointCount = samples.length;

  return <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, mb: 1.5, overflow: 'hidden' }}>
    <Stack direction={{ xs: 'column', lg: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', lg: 'center' }} gap={1.5}>
      <Stack direction="row" spacing={1} alignItems="center"><ChartNoAxesCombined size={20} /><Box><Typography variant="h6">世界历史趋势</Typography><Typography variant="caption" color="text.secondary">每月末采样，按所选时间颗粒度显示该周期最后状态</Typography></Box></Stack>
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} alignItems={{ sm: 'center' }}>
        <ToggleButtonGroup exclusive size="small" value={mode} onChange={(_, value: Mode | null) => { if (value) { setMode(value); setHidden(new Set()); } }} aria-label="趋势数据分类">
          <ToggleButton value="realms">境界人数</ToggleButton><ToggleButton value="world">世界数据</ToggleButton>
        </ToggleButtonGroup>
        {mode === 'world' && <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 220 } }}><InputLabel>显示项目</InputLabel><Select multiple label="显示项目" value={metricKeys} onChange={(event) => { const value = event.target.value; setMetricKeys((typeof value === 'string' ? value.split(',') : value) as MetricKey[]); setHidden(new Set()); }} renderValue={(selected) => `已选择 ${selected.length} 项`}>{METRICS.map((item) => <MenuItem key={item.key} value={item.key}><Checkbox size="small" checked={metricKeys.includes(item.key)} /><ListItemText primary={item.label} /></MenuItem>)}</Select></FormControl>}
        <ToggleButtonGroup exclusive size="small" value={granularity} onChange={(_, value: Granularity | null) => { if (value) setGranularity(value); }} aria-label="时间颗粒度">
          {GRANULARITIES.map((item) => <ToggleButton key={item.value} value={item.value}>{item.label}</ToggleButton>)}
        </ToggleButtonGroup>
        <ToggleButtonGroup exclusive size="small" value={scaleMode} onChange={(_, value: ScaleMode | null) => { if (value) setScaleMode(value); }} aria-label="数值量程">
          <ToggleButton value="independent">独立量程</ToggleButton><ToggleButton value="absolute">绝对数值</ToggleButton>
        </ToggleButtonGroup>
      </Stack>
    </Stack>

    <Stack direction="row" gap={0.75} flexWrap="wrap" my={1.5}>
      {definitions.map((item) => <Chip key={item.id} size="small" clickable variant={hidden.has(item.id) ? 'outlined' : 'filled'} onClick={() => setHidden((current) => { const next = new Set(current); if (next.has(item.id)) next.delete(item.id); else next.add(item.id); return next; })} label={item.label} sx={{ opacity: hidden.has(item.id) ? 0.48 : 1, bgcolor: hidden.has(item.id) ? undefined : `${item.color}18`, borderColor: item.color, color: 'text.primary', '&::before': { content: '""', width: 8, height: 8, bgcolor: item.color, mr: 0.75 } }} />)}
    </Stack>

    {pointCount > 1 && visible.length > 0 ? <TrendSvg samples={samples} series={visible} granularity={granularity} scaleMode={scaleMode} /> : <Box sx={{ minHeight: 260, display: 'grid', placeItems: 'center', borderTop: 1, borderColor: 'divider' }}><Typography color="text.secondary">{pointCount <= 1 ? '推进世界后将逐步形成历史曲线。' : '请选择至少一个显示项目。'}</Typography></Box>}
  </Paper>;
}

function TrendSvg({ samples, series, granularity, scaleMode }: { samples: WorldStatisticsSample[]; series: SeriesDefinition[]; granularity: Granularity; scaleMode: ScaleMode }) {
  const [hover, setHover] = useState<{ sampleIndex: number; seriesId: string } | null>(null);
  const width = 1000; const height = 330; const left = 62; const right = 22; const top = 18; const bottom = 42;
  const plotWidth = width - left - right; const plotHeight = height - top - bottom;
  const allValues = series.flatMap((item) => samples.map(item.value));
  const absoluteMinimum = Math.min(0, ...allValues);
  const absoluteMaximum = Math.max(1, ...allValues);
  const absolutePadding = Math.max(1, (absoluteMaximum - absoluteMinimum) * 0.05);
  const absoluteRange = { minimum: Math.min(0, absoluteMinimum - absolutePadding), maximum: absoluteMaximum + absolutePadding };
  const ranges = new Map(series.map((item) => {
    if (scaleMode === 'absolute') return [item.id, absoluteRange];
    const values = samples.map(item.value); const minimum = Math.min(...values); const maximum = Math.max(...values); const padding = maximum === minimum ? Math.max(1, Math.abs(maximum) * 0.1) : (maximum - minimum) * 0.08;
    return [item.id, { minimum: Math.max(0, minimum - padding), maximum: maximum + padding }];
  }));
  const x = (index: number) => left + index / Math.max(1, samples.length - 1) * plotWidth;
  const y = (item: SeriesDefinition, value: number) => { const range = ranges.get(item.id)!; return top + (1 - (value - range.minimum) / Math.max(1, range.maximum - range.minimum)) * plotHeight; };
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const labelIndexes = [...new Set([0, Math.floor((samples.length - 1) * 0.25), Math.floor((samples.length - 1) * 0.5), Math.floor((samples.length - 1) * 0.75), samples.length - 1])];
  const onMouseMove = (event: MouseEvent<SVGRectElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const svgX = (event.clientX - rect.left) / rect.width * plotWidth + left;
    const svgY = (event.clientY - rect.top) / rect.height * plotHeight + top;
    const sampleIndex = Math.max(0, Math.min(samples.length - 1, Math.round((svgX - left) / plotWidth * (samples.length - 1))));
    const nearest = [...series].sort((first, second) => Math.abs(y(first, first.value(samples[sampleIndex]!)) - svgY) - Math.abs(y(second, second.value(samples[sampleIndex]!)) - svgY))[0];
    if (nearest) setHover({ sampleIndex, seriesId: nearest.id });
  };
  const hoveredSeries = hover ? series.find((item) => item.id === hover.seriesId) : undefined;
  const hoveredSample = hover ? samples[hover.sampleIndex] : undefined;
  const hoverX = hover ? x(hover.sampleIndex) : 0;
  const hoverY = hoveredSeries && hoveredSample ? y(hoveredSeries, hoveredSeries.value(hoveredSample)) : 0;
  const tooltipWidth = 230;
  const tooltipX = Math.min(width - right - tooltipWidth, Math.max(left, hoverX + 12));
  const tooltipY = Math.max(top + 6, Math.min(top + plotHeight - 58, hoverY - 66));
  return <Box sx={{ width: '100%', overflowX: 'auto' }}>
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="世界历史趋势折线图" style={{ display: 'block', width: '100%', minWidth: 680, height: 'auto' }}>
      {ticks.map((tick) => { const lineY = top + tick * plotHeight; const axisValue = absoluteRange.maximum - tick * (absoluteRange.maximum - absoluteRange.minimum); return <g key={tick}><line x1={left} y1={lineY} x2={width - right} y2={lineY} stroke="currentColor" opacity="0.10" /><text x={left - 10} y={lineY + 4} textAnchor="end" fontSize="11" fill="currentColor" opacity="0.58">{scaleMode === 'absolute' ? formatCompact(Math.max(0, axisValue)) : `${Math.round((1 - tick) * 100)}%`}</text></g>; })}
      {labelIndexes.map((index) => <g key={index}><line x1={x(index)} y1={top} x2={x(index)} y2={top + plotHeight} stroke="currentColor" opacity="0.06" /><text x={x(index)} y={height - 13} textAnchor={index === 0 ? 'start' : index === samples.length - 1 ? 'end' : 'middle'} fontSize="11" fill="currentColor" opacity="0.7">{dateLabel(samples[index]!, granularity)}</text></g>)}
      {series.map((item) => {
        const points = samples.map((sample, index) => `${x(index)},${y(item, item.value(sample))}`).join(' ');
        return <g key={item.id} pointerEvents="none"><polyline points={points} fill="none" stroke={item.color} strokeWidth={hoveredSeries?.id === item.id ? 3.5 : 2.5} strokeLinejoin="round" strokeLinecap="round" opacity={hoveredSeries && hoveredSeries.id !== item.id ? 0.5 : 1} />{samples.map((sample, index) => <circle key={sample.elapsedMonths} cx={x(index)} cy={y(item, item.value(sample))} r={hover?.sampleIndex === index && hover.seriesId === item.id ? 5 : samples.length < 80 ? 3 : 1.5} fill={item.color} />)}</g>;
      })}
      <rect x={left} y={top} width={plotWidth} height={plotHeight} fill="transparent" pointerEvents="all" onMouseMove={onMouseMove} onMouseLeave={() => setHover(null)} />
      {hoveredSeries && hoveredSample && <g pointerEvents="none">
        <line x1={hoverX} y1={top} x2={hoverX} y2={top + plotHeight} stroke={hoveredSeries.color} strokeWidth="1" strokeDasharray="4 4" opacity="0.7" />
        <circle cx={hoverX} cy={hoverY} r="6" fill={hoveredSeries.color} stroke="white" strokeWidth="2" />
        <rect x={tooltipX} y={tooltipY} width={tooltipWidth} height="54" rx="4" fill="#111827" opacity="0.94" />
        <text x={tooltipX + 10} y={tooltipY + 20} fontSize="12" fill="#d1d5db">{dateLabel(hoveredSample, 1)}</text>
        <circle cx={tooltipX + 13} cy={tooltipY + 38} r="4" fill={hoveredSeries.color} />
        <text x={tooltipX + 23} y={tooltipY + 42} fontSize="13" fontWeight="700" fill="white">{hoveredSeries.label}：{hoveredSeries.format(hoveredSeries.value(hoveredSample))}</text>
      </g>}
      <text x={left} y={12} fontSize="10" fill="currentColor" opacity="0.55">{scaleMode === 'absolute' ? '所有曲线使用共同绝对数值轴' : '各曲线按自身历史范围显示'}；悬停曲线查看真实值</text>
    </svg>
  </Box>;
}
