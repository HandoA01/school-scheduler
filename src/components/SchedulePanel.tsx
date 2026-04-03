import React, { useState } from 'react';
import { X, Trash2 } from 'lucide-react';
import { useScheduleStore } from '../store/scheduleStore';

interface SchedulePanelProps {
  date: string | null;
  onClose: () => void;
}

const formatDate = (date: string) => {
  const d = new Date(date);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
};

export const SchedulePanel: React.FC<SchedulePanelProps> = ({ date, onClose }) => {
  const { schedules, addSchedule, removeSchedule } = useScheduleStore();
  const [newTitle, setNewTitle] = useState('');

  if (!date) return null;

  const daySchedules = schedules.filter((s) => s.date === date);

  const handleAdd = () => {
    if (!newTitle.trim()) return;
    addSchedule({ title: newTitle.trim(), date, priority: 'none' });
    setNewTitle('');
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
                <span className="schedule-title">{s.title}</span>
                <button className="delete-btn" onClick={() => removeSchedule(s.id)}>
                  <Trash2 size={13} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="panel-section">
        <label className="panel-label">추가할 일정</label>
        <input
          className="panel-input"
          placeholder="일정을 입력하세요."
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
        />
      </div>

      <button className="add-schedule-btn" onClick={handleAdd}>
        추가하기
      </button>
    </div>
  );
};