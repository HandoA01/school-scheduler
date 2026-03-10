import React, { useState } from 'react';
import { X, Trash2 } from 'lucide-react';
import { useScheduleStore } from '../store/scheduleStore';
import { Priority } from '../types';

interface SchedulePanelProps {
  date: string | null;
  onClose: () => void;
}

const priorityOptions: { value: Priority; label: string }[] = [
  { value: 'important-urgent', label: '중요 & 긴급' },
  { value: 'urgent', label: '긴급' },
  { value: 'important', label: '중요' },
  { value: 'none', label: '해당 없음' },
];

const priorityLabels: Record<Priority, string> = {
  'important-urgent': '중요/긴급',
  'urgent':           '긴급',
  'important':        '중요',
  'none':             '해당없음',
};

const formatDate = (date: string) => {
  const d = new Date(date);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
};

export const SchedulePanel: React.FC<SchedulePanelProps> = ({ date, onClose }) => {
  const { schedules, addSchedule, removeSchedule } = useScheduleStore();
  const [newTitle, setNewTitle] = useState('');
  const [priority, setPriority] = useState<Priority>('important-urgent');
  const [memo, setMemo] = useState('');

  if (!date) return null;

  const daySchedules = schedules.filter((s) => s.date === date);

  const handleAdd = () => {
    if (!newTitle.trim()) return;
    addSchedule({ title: newTitle.trim(), priority, memo: memo.trim(), date });
    setNewTitle('');
    setMemo('');
    setPriority('important-urgent');
  };

  return (
    <div className="schedule-panel">
      <div className="panel-header">
        <h3>{formatDate(date)}</h3>
        <button onClick={onClose}><X size={18} /></button>
      </div>

      <div className="panel-section">
        <label className="panel-label">일정</label>
        <div className="schedule-list">
          {daySchedules.length === 0 ? (
            <p className="no-schedule">등록된 일정이 없습니다</p>
          ) : (
            daySchedules.map((s) => (
              <div key={s.id} className="schedule-item">
                <span className={`schedule-dot priority-${s.priority}`} />
                <span className="schedule-title">{s.title}</span>
                <span className={`priority-badge badge-${s.priority}`}>
                  {priorityLabels[s.priority]}
                </span>
                <button className="delete-btn" onClick={() => removeSchedule(s.id)}>
                  <Trash2 size={13} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="panel-section">
        <label className="panel-label">중요정도</label>
        <select
          className="panel-select"
          value={priority}
          onChange={(e) => setPriority(e.target.value as Priority)}
        >
          {priorityOptions.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>

      <div className="panel-section">
        <label className="panel-label">추가할 일정</label>
        <input
          className="panel-input"
          placeholder="일정명을 입력하세요"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
        />
        <textarea
          className="panel-textarea"
          placeholder="메모 (선택사항)"
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          rows={2}
        />
      </div>

      <button className="add-schedule-btn" onClick={handleAdd}>
        일정 추가하기
      </button>
    </div>
  );
};