import React from 'react';
import { Calendar, Clock, TrendingUp, Tv } from 'lucide-react';
import { Priority } from '../types';

interface PriorityCardProps {
  priority: Priority;
  count: number;
  onClick?: () => void;
  active?: boolean;
}

const config: Record<Priority, { label: string; icon: React.FC<any>; colorClass: string }> = {
  'important-urgent': {
    label: '중요/긴급한 일을 해결하세요',
    icon: Calendar,
    colorClass: 'card-blue',
  },
  'urgent': {
    label: '긴급한 일을 해결하세요',
    icon: Clock,
    colorClass: 'card-green',
  },
  'important': {
    label: '중요한 일을 해결하세요',
    icon: TrendingUp,
    colorClass: 'card-pink',
  },
  'none': {
    label: '일정을 해결하세요',
    icon: Tv,
    colorClass: 'card-yellow',
  },
};

export const PriorityCard: React.FC<PriorityCardProps> = ({ priority, count, onClick, active }) => {
  const { label, icon: Icon, colorClass } = config[priority];
  return (
    <button
      className={`priority-card ${colorClass} ${active ? 'card-active' : ''}`}
      onClick={onClick}
    >
      <div className="priority-card-icon">
        <Icon size={22} />
      </div>
      <p className="priority-card-label">{label}</p>
      <p className="priority-card-count">{count}</p>
    </button>
  );
};