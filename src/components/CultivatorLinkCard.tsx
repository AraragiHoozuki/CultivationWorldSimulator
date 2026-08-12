import { Box, Typography } from '@mui/material';
import type { CultivatorSummary } from '../simulation/model';

interface Props {
  cultivator?: CultivatorSummary;
  name?: string;
  onClick: () => void;
  compact?: boolean;
}

export function CultivatorLinkCard({ cultivator, name, onClick, compact = false }: Props) {
  const label = cultivator?.name ?? name ?? '未知修士';
  return <Box component="button" type="button" onClick={onClick} sx={{ display: 'inline-flex', alignItems: 'center', gap: compact ? 0.55 : 0.8, maxWidth: '100%', px: compact ? 0.7 : 0.9, py: compact ? 0.35 : 0.55, border: 1, borderColor: 'divider', borderRadius: 1, bgcolor: 'background.paper', color: 'text.primary', cursor: 'pointer', textAlign: 'left', font: 'inherit', verticalAlign: 'middle', '&:hover': { borderColor: 'primary.main', bgcolor: 'action.hover' } }}>
    <Box minWidth={0}>
      <Typography variant={compact ? 'caption' : 'body2'} fontWeight={700} noWrap>{label}</Typography>
      {cultivator && <Typography variant="caption" color="text.secondary" display="block" noWrap>{cultivator.age}岁 · {cultivator.realm}</Typography>}
    </Box>
  </Box>;
}
