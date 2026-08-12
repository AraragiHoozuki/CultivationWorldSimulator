import { Box, Button, ButtonGroup, CircularProgress, LinearProgress, Stack, Typography } from '@mui/material';
import type { CalculationProgress } from '../simulation/model';
import { CalendarClock } from 'lucide-react';

interface TimeControlsProps {
  calculating: boolean;
  calculationMonths: number | null;
  progress: CalculationProgress | null;
  onAdvance: (months: 1 | 12 | 120 | 1200) => void;
}

const STEPS: Array<{ months: 1 | 12 | 120 | 1200; label: string }> = [{ months: 1, label: '推进1月' }, { months: 12, label: '推进1年' }, { months: 120, label: '推进10年' }, { months: 1200, label: '推进百年' }];

export function TimeControls({ calculating, calculationMonths, progress, onAdvance }: TimeControlsProps) {
  return (
    <Stack direction="row" spacing={1} alignItems="center" className="time-controls" aria-label="时间推进">
      {calculating ? <><CircularProgress size={18} /><Box sx={{ width: { xs: 108, md: 165 } }}><Typography variant="caption" color="primary.main" noWrap display="block">{progress?.percent ?? 0}% · {progress?.module ?? `正在计算${calculationMonths ? ` ${calculationMonths} 个月` : ''}`}</Typography><LinearProgress variant="determinate" value={progress?.percent ?? 0} sx={{ mt: 0.25, height: 3 }} /></Box></> : <CalendarClock size={18} />}
      <ButtonGroup size="small" disabled={calculating} aria-label="固定时间推进">
        {STEPS.map((step) => <Button key={step.months} onClick={() => onAdvance(step.months)}>{step.label}</Button>)}
      </ButtonGroup>
    </Stack>
  );
}
