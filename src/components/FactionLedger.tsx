import { Coins, Crown, MapPinned, UsersRound } from 'lucide-react';
import { Link } from '@mui/material';
import type { CultivatorSummary, FactionState, LocationState, RegionState, WorldSummary } from '../simulation/model';
import { formatCompact } from '../utils/format';

interface FactionLedgerProps {
  factions: FactionState[];
  regions: RegionState[];
  summary: WorldSummary;
  cultivators: CultivatorSummary[];
  locations: LocationState[];
  onSelectFaction: (id: string) => void;
  onSelectCultivator: (id: number) => void;
}

const POLICY_LABELS: Record<FactionState['policy'], string> = {
  cultivation: '灵脉经营',
  commerce: '商贸优先',
  expansion: '疆域扩张',
  stability: '守成稳固',
};

const GOVERNANCE_LABELS: Record<FactionState['governance'], string> = {
  hierarchy: '宗门',
  family: '世家',
  council: '商盟',
  independent: '散修',
};

export function FactionLedger({ factions, regions, summary, cultivators, locations, onSelectFaction, onSelectCultivator }: FactionLedgerProps) {
  const cultivatorById = new Map(cultivators.map((cultivator) => [cultivator.id, cultivator]));
  const activeFactions = factions
    .filter((faction) => faction.governance !== 'independent')
    .map((faction) => ({
      faction,
      controlled: regions.filter((region) => region.controllingFactionId === faction.id),
      owned: locations.filter((location) => location.ownerFactionId === faction.id),
    }))
    .sort((left, right) => (right.faction.inventory[summary.primaryCurrencyId] ?? 0) - (left.faction.inventory[summary.primaryCurrencyId] ?? 0));

  return (
    <>
      <div className="page-heading">
        <div><span className="eyebrow">FACTION LEDGER</span><h1>势力账本</h1></div>
        <div className="heading-stat"><span>势力总金库</span><strong>{formatCompact(summary.totalFactionTreasury)}</strong></div>
      </div>
      <section className="faction-metrics" aria-label="势力经济概览">
        <div><Coins size={16} /><span>总金库</span><strong>{formatCompact(summary.totalFactionTreasury)}</strong></div>
        <div><MapPinned size={16} /><span>季度贸易</span><strong>{formatCompact(summary.quarterlyTrade)}</strong></div>
        <div><UsersRound size={16} /><span>在册成员</span><strong>{factions.reduce((sum, faction) => sum + faction.members, 0).toLocaleString('zh-CN')}</strong></div>
        <div><Crown size={16} /><span>有效势力</span><strong>{summary.activeFactions}</strong></div>
      </section>
      <section className="faction-ledger panel-frame">
        <div className="faction-ledger-header faction-grid">
          <span>势力 / 领袖</span><span>政策</span><span>成员</span><span>控制区域</span><span>金库 / 库存</span><span>本月收支</span><span>影响力</span><span>最近行动</span>
        </div>
        {activeFactions.map(({ faction, controlled, owned }) => {
          const net = faction.lastIncome - faction.lastExpense;
          return (
            <div className="faction-row faction-grid" key={faction.id}>
              <div className="faction-identity">
                <Link component="button" underline="hover" fontWeight={700} textAlign="left" onClick={() => onSelectFaction(faction.id)}>{faction.name}</Link>
                <small>{GOVERNANCE_LABELS[faction.governance]} · 领袖 {faction.leaderId && cultivatorById.get(faction.leaderId) ? <Link component="button" underline="hover" onClick={() => onSelectCultivator(faction.leaderId!)}>{cultivatorById.get(faction.leaderId)?.name}</Link> : '空缺'}</small>
              </div>
              <span className={`policy policy-${faction.policy}`}>{POLICY_LABELS[faction.policy]}</span>
              <span>{faction.members.toLocaleString('zh-CN')}</span>
              <span className="controlled-regions">
                <b>{controlled.length}</b>
                <small>{controlled.map((region) => region.name).join('、') || '无辖地'}</small>
              </span>
              <strong className="treasury-value">{formatCompact(faction.inventory[summary.primaryCurrencyId] ?? 0)}<small>总部 {locations.find((item) => item.id === faction.headquartersLocationId)?.name ?? '缺失'} · 自有地点 {owned.length}</small></strong>
              <span className={net >= 0 ? 'positive' : 'negative'}>
                {net >= 0 ? '+' : ''}{formatCompact(net)}
                <small>入 {formatCompact(faction.lastIncome)} · 出 {formatCompact(faction.lastExpense)}</small>
              </span>
              <span className="influence-value"><i><b style={{ width: `${faction.influence}%` }} /></i>{faction.influence}</span>
              <span className="faction-action">{faction.lastAction}</span>
            </div>
          );
        })}
      </section>
    </>
  );
}
