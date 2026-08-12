import type { WorldFact } from '../simulation/model';
import type { CultivatorSummary } from '../simulation/model';
import { Stack } from '@mui/material';
import { CultivatorLinkCard } from './CultivatorLinkCard';

interface ChronicleListProps {
  facts: WorldFact[];
  limit?: number;
  cultivators?: CultivatorSummary[];
  onCultivator?: (cultivatorId: number) => void;
}

const KIND_LABELS: Record<WorldFact['kind'], string> = {
  world: '世界',
  cultivation: '修炼',
  breakthrough: '突破',
  death: '生灭',
  trade: '交易',
  travel: '迁移',
  recruitment: '招募',
  faction: '势力',
  expansion: '扩张',
  combat: '战斗',
  succession: '继承',
  resource: '资源',
  diagnostic: '诊断',
  intervention: '干预',
  birth: '出生', marriage: '婚配', awakening: '觉醒', technique: '功法', inheritance: '传承', discipleship: '师徒', family: '家族', relationship: '关系', debt: '债务', opportunity: '机缘', exploration: '探索', provocation: '挑衅', reputation: '名望', disaster: '灾害', anomaly: '异变',
};

export function ChronicleList({ facts, limit, cultivators = [], onCultivator }: ChronicleListProps) {
  const visibleFacts = typeof limit === 'number' ? facts.slice(0, limit) : facts;
  const byId = new Map(cultivators.map((item) => [item.id, item]));

  return (
    <div className="chronicle-list">
      {visibleFacts.map((fact) => (
        <article className={`chronicle-entry importance-${fact.importance}`} key={fact.id}>
          <div className="chronicle-time">
            <span>{fact.year}年</span>
            <small>{fact.month}月</small>
          </div>
          <div className="chronicle-mark" />
          <div className="chronicle-copy">
            <span className={`fact-kind ${fact.kind}`}>{KIND_LABELS[fact.kind]}</span>
            <h3>{fact.title}</h3>
            <p>{fact.detail}</p>
            <Stack direction="row" spacing={0.75} flexWrap="wrap">{fact.participantIds.filter((id): id is number => typeof id === 'number' && byId.has(id)).map((id) => <CultivatorLinkCard key={id} cultivator={byId.get(id)} compact onClick={() => onCultivator?.(id)} />)}</Stack>
          </div>
        </article>
      ))}
      {visibleFacts.length === 0 && <div className="empty-state">暂无可记录的世界事实</div>}
    </div>
  );
}
