import { createTheme } from '@mui/material/styles';

export const appTheme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#1976d2', light: '#42a5f5', dark: '#1565c0' },
    secondary: { main: '#5c6bc0', light: '#7986cb', dark: '#3949ab' },
    background: { default: '#f5f7fa', paper: '#ffffff' },
    text: { primary: '#1f2937', secondary: '#607080' },
    divider: 'rgba(31, 41, 55, 0.12)',
    error: { main: '#d32f2f' },
    warning: { main: '#ed6c02' },
    success: { main: '#2e7d32' },
    info: { main: '#0288d1' },
  },
  typography: {
    fontFamily: 'Inter, "Microsoft YaHei", "PingFang SC", system-ui, sans-serif',
    fontSize: 15,
    h1: { fontSize: '1.65rem', fontWeight: 600, lineHeight: 1.28 },
    h2: { fontSize: '1.1rem', fontWeight: 600, lineHeight: 1.35 },
    body1: { fontSize: '0.95rem', lineHeight: 1.6 },
    body2: { fontSize: '0.9rem', lineHeight: 1.55 },
    caption: { fontSize: '0.8rem', lineHeight: 1.45 },
    overline: { fontSize: '0.72rem', fontWeight: 700, lineHeight: 1.5, letterSpacing: '0.08em' },
    button: { fontSize: '0.875rem', fontWeight: 600, textTransform: 'none' },
  },
  shape: { borderRadius: 8 },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: { backgroundColor: '#f5f7fa' },
        '*': { scrollbarColor: '#b8c2ce #f5f7fa' },
      },
    },
    MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
    MuiAppBar: { styleOverrides: { root: { backgroundImage: 'none' } } },
    MuiButton: { defaultProps: { disableElevation: true } },
    MuiIconButton: { styleOverrides: { root: { borderRadius: 8 } } },
    MuiTextField: { defaultProps: { size: 'small', variant: 'outlined' } },
    MuiInputBase: { styleOverrides: { input: { fontSize: '0.9rem' } } },
    MuiTableCell: { styleOverrides: { root: { fontSize: '0.875rem' }, head: { fontWeight: 700, backgroundColor: '#f8fafc' } } },
    MuiTooltip: { defaultProps: { arrow: true } },
  },
});
