import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
} from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import { ButtonBase, Chip, IconButton, LinearProgress, Link, Tooltip } from '@mui/material';
import { ArrowDown, ArrowUp, ArrowUpDown, Eye, EyeOff } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import type { CultivatorSummary } from '../simulation/model';

interface CultivatorTableProps {
  cultivators: CultivatorSummary[];
  search: string;
  compact?: boolean;
  onSelect: (cultivatorId: number) => void;
  onToggleFocus: (cultivatorId: number) => void;
  onSelectLocation: (locationId: string) => void;
  onSelectFaction: (factionName: string) => void;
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

export function CultivatorTable({
  cultivators,
  search,
  compact = false,
  onSelect,
  onToggleFocus,
  onSelectLocation,
  onSelectFaction,
}: CultivatorTableProps) {
  const [sorting, setSorting] = useState<SortingState>([{ id: 'realmIndex', desc: true }]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const normalizedSearch = search.trim().toLocaleLowerCase('zh-CN');
  const data = useMemo(() => {
    const living = cultivators.filter((item) => item.alive);
    if (!normalizedSearch) return living;
    return living.filter((item) =>
      `${item.name} ${item.realm} ${item.regionName} ${item.locationName} ${item.journey ? '旅途中' : ''} ${item.faction} ${GOAL_LABELS[item.goal]} ${ACTION_LABELS[item.currentAction]}`
        .toLocaleLowerCase('zh-CN')
        .includes(normalizedSearch),
    );
  }, [cultivators, normalizedSearch]);

  const columns = useMemo<ColumnDef<CultivatorSummary>[]>(() => [
    {
      id: 'focus',
      header: '',
      enableSorting: false,
      cell: ({ row }) => (
        <Tooltip title={row.original.focus ? '取消重点关注' : '设为重点关注'}>
          <IconButton
            size="small"
            color={row.original.focus ? 'primary' : 'default'}
            className={`focus-button ${row.original.focus ? 'active' : ''}`}
            onClick={(event) => {
              event.stopPropagation();
              onToggleFocus(row.original.id);
            }}
            aria-label={row.original.focus ? '取消重点关注' : '设为重点关注'}
          >
            {row.original.focus ? <Eye size={16} /> : <EyeOff size={16} />}
          </IconButton>
        </Tooltip>
      ),
    },
    { accessorKey: 'name', header: '姓名' },
    { accessorKey: 'realmIndex', header: '境界', cell: ({ row }) => <Chip className={`realm realm-${row.original.realmIndex}`} label={row.original.realm} size="small" /> },
    { accessorKey: 'progress', header: '修为', cell: ({ getValue }) => <span className="progress-cell"><LinearProgress variant="determinate" value={getValue<number>()} />{getValue<number>()}%</span> },
    { accessorKey: 'age', header: '年龄', cell: ({ row }) => `${row.original.age} / ${row.original.lifespan}` },
    { accessorKey: 'aptitude', header: '资质' },
    { accessorKey: 'regionName', header: '位置', cell: ({ row }) => row.original.journey ? <span>旅途中<small style={{ display: 'block' }}>剩余 {row.original.journey.remainingMonths} 月</small></span> : <span><Link component="button" underline="hover" onClick={(event) => { event.stopPropagation(); if (row.original.locationId) onSelectLocation(row.original.locationId); }}>{row.original.locationName}</Link><small style={{ display: 'block' }}>{row.original.regionName}</small></span> },
    { accessorKey: 'faction', header: '所属势力', cell: ({ row }) => <Link component="button" underline="hover" onClick={(event) => { event.stopPropagation(); onSelectFaction(row.original.faction); }}>{row.original.faction}</Link> },
    { accessorKey: 'goal', header: '当前目标', cell: ({ row }) => GOAL_LABELS[row.original.goal] },
    { accessorKey: 'currentAction', header: '当前行动', cell: ({ row }) => <Chip className={`action action-${row.original.currentAction}`} label={row.original.journey ? '旅途中' : ACTION_LABELS[row.original.currentAction]} size="small" /> },
  ], [onSelectFaction, onSelectLocation, onToggleFocus]);

  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });
  const rows = [...table.getRowModel().rows].sort((left, right) => Number(right.original.focus) - Number(left.original.focus));
  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 43,
    overscan: 12,
  });

  return (
    <div className={`cultivator-table ${compact ? 'compact' : ''}`}>
      <div className="table-result-count">{data.length.toLocaleString('zh-CN')} 名在世修士</div>
      <div className="table-scroller" ref={scrollRef}>
        <div className="table-header table-grid">
          {table.getHeaderGroups()[0]?.headers.map((header) => {
            const sorted = header.column.getIsSorted();
            return (
              <ButtonBase
                component="button"
                key={header.id}
                onClick={header.column.getToggleSortingHandler()}
                disabled={!header.column.getCanSort()}
              >
                {flexRender(header.column.columnDef.header, header.getContext())}
                {header.column.getCanSort() && (
                  sorted === 'asc' ? <ArrowUp size={12} /> : sorted === 'desc' ? <ArrowDown size={12} /> : <ArrowUpDown size={12} />
                )}
              </ButtonBase>
            );
          })}
        </div>
      <div className="table-virtual-body" style={{ height: `${rowVirtualizer.getTotalSize() + 42}px` }}>
          {rowVirtualizer.getVirtualItems().map((virtualRow) => {
            const row = rows[virtualRow.index];
            if (!row) return null;
            return (
              <div
                role="button"
                tabIndex={0}
                className="table-row table-grid"
                key={row.id}
                onClick={() => onSelect(row.original.id)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onSelect(row.original.id);
                  }
                }}
                style={{ transform: `translateY(${virtualRow.start + 42}px)` }}
              >
                {row.getVisibleCells().map((cell) => (
                  <span className="table-cell" key={cell.id}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </span>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
