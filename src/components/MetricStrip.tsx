import { Box, Card, CardContent, Stack, Typography } from '@mui/material';
import { Coins, Landmark, Sparkles, UsersRound } from 'lucide-react';
import type { WorldSummary } from '../simulation/model';
import { formatCompact } from '../utils/format';

interface MetricStripProps {
  summary: WorldSummary;
}

export function MetricStrip({ summary }: MetricStripProps) {
  const metrics = [
    { label: '凡俗人口', value: formatCompact(summary.mortalPopulation), icon: UsersRound, tone: 'cyan' },
    { label: '在世修士', value: formatCompact(summary.livingCultivators), icon: Sparkles, tone: 'jade' },
    { label: '流通灵石', value: formatCompact(summary.spiritualStones), icon: Coins, tone: 'amber' },
    { label: '活跃势力', value: summary.activeFactions.toString(), icon: Landmark, tone: 'red' },
  ];

  return (
    <section className="metric-strip" aria-label="世界概览">
      {metrics.map(({ label, value, icon: Icon, tone }) => (
        <Card component="article" variant="outlined" className="metric" key={label}>
          <CardContent sx={{ '&:last-child': { pb: 1.5 }, display: 'flex', alignItems: 'center', gap: 1.5, p: 1.5 }}>
            <Box className={`metric-icon ${tone}`}><Icon size={19} /></Box>
            <Stack spacing={0.2}>
              <Typography variant="body2" color="text.secondary">{label}</Typography>
              <Typography variant="h6" component="strong">{value}</Typography>
            </Stack>
          </CardContent>
        </Card>
      ))}
    </section>
  );
}
