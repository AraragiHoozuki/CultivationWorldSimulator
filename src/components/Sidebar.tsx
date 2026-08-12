import {
  BottomNavigation,
  BottomNavigationAction,
  Box,
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { Building2, LayoutDashboard, LibraryBig, ScrollText, ShieldAlert, SlidersHorizontal, Sparkles, UsersRound, WandSparkles, Waypoints } from 'lucide-react';
import type { AppView } from '../state/worldStore';

interface SidebarProps {
  activeView: AppView;
  onViewChange: (view: AppView) => void;
}

const NAV_ITEMS = [
  { id: 'overview', label: '观测台', icon: LayoutDashboard },
  { id: 'cultivators', label: '修士名录', icon: UsersRound },
  { id: 'families', label: '家族目录', icon: Waypoints },
  { id: 'factions', label: '势力账本', icon: Building2 },
  { id: 'opportunities', label: '机缘异象', icon: Sparkles },
  { id: 'combats', label: '战斗记录', icon: ShieldAlert },
  { id: 'chronicle', label: '世界编年', icon: ScrollText },
  { id: 'rules', label: '天道规则', icon: SlidersHorizontal },
  { id: 'creator', label: '创世者干预', icon: WandSparkles },
  { id: 'content', label: '内容目录', icon: LibraryBig },
  { id: 'creation', label: '创世设置', icon: Sparkles },
] as const;

export function Sidebar({ activeView, onViewChange }: SidebarProps) {
  const theme = useTheme();
  const mobile = useMediaQuery('(max-width:860px)');
  const compact = useMediaQuery('(max-width:1160px)');

  if (mobile) {
    return (
      <BottomNavigation
        component="nav"
        aria-label="主要导航"
        value={activeView}
        onChange={(_, value: AppView) => onViewChange(value)}
        showLabels
        sx={{
          position: 'fixed', zIndex: theme.zIndex.appBar - 1, right: 0, bottom: 0, left: 0,
          height: 66, borderTop: 1, borderColor: 'divider', bgcolor: 'background.paper',
          '& .MuiBottomNavigationAction-root': { minWidth: 0, px: 0.25, color: 'text.secondary' },
          '& .MuiBottomNavigationAction-label': { fontSize: '0.7rem' },
          '& .Mui-selected': { color: 'primary.main', bgcolor: 'action.selected' },
        }}
      >
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
          <BottomNavigationAction key={id} value={id} label={label} icon={<Icon size={20} />} />
        ))}
      </BottomNavigation>
    );
  }

  const width = compact ? 72 : 232;
  return (
    <Drawer
      variant="permanent"
      PaperProps={{
        component: 'aside',
        sx: {
          top: 68, width, height: 'calc(100% - 68px)', borderRight: 1, borderColor: 'divider',
          bgcolor: 'background.paper', overflow: 'hidden', transition: theme.transitions.create('width'),
        },
      }}
      sx={{ width, flexShrink: 0, '& .MuiDrawer-paper': { width } }}
    >
      <List component="nav" aria-label="主要导航" sx={{ px: compact ? 0.75 : 1.25, py: 1.5, flex: 1 }}>
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const button = (
            <ListItemButton
              key={id}
              selected={activeView === id}
              onClick={() => onViewChange(id)}
              sx={{ minHeight: 46, mb: 0.5, px: compact ? 1.25 : 1.5, justifyContent: compact ? 'center' : 'initial' }}
            >
              <ListItemIcon sx={{ minWidth: compact ? 0 : 34, color: 'inherit' }}><Icon size={19} /></ListItemIcon>
              {!compact && <ListItemText primary={label} primaryTypographyProps={{ fontSize: 14 }} />}
            </ListItemButton>
          );
          return compact ? <Tooltip key={id} title={label} placement="right">{button}</Tooltip> : button;
        })}
      </List>
      {!compact && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 2.5, py: 1.5, borderTop: 1, borderColor: 'divider' }}>
          <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: 'primary.main' }} />
          <Typography variant="caption" color="text.secondary">本地世界</Typography>
        </Box>
      )}
    </Drawer>
  );
}
