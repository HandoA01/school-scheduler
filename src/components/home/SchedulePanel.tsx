import React, { useState } from 'react';
import { X, Trash2 } from 'lucide-react';
import { useScheduleStore } from '../../store/scheduleStore';
import { auth } from '../../firebase';
import { Category } from '../../types';
import ConfirmDialog from '../ui/ConfirmDialog';
import type { AutoEvent } from '../../lib/calendarAuto';

interface SchedulePanelProps {
  date: string | null;
  onClose: () => void;
  autoEvents?: AutoEvent[];
}

const formatDate = (date: string) => {
  const d = new Date(date);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
};

const categories: { key: Category; label: string }[] = [
  { key: 'counseling', label: '상담' },
  { key: 'meeting',    label: '협의회' },
  { key: 'donation',   label: '후원물품' },
];

export const SchedulePanel: React.FC<SchedulePanelProps> = ({ date, onClose, autoEvents = [] }) => {
  const { schedules, addSchedule, removeSchedule } = useScheduleStore();
  const [inputs, setInputs] = useState<Record<Category, string>>({
    counseling: '',
    meeting: '',
    donation: '',
  });
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  if (!date) return null;

  const daySchedules = schedules.filter((s) => s.date === date);
  const dayAuto = autoEvents.filter((e) => e.date === date);

  const handleAdd = (category: Category) => {
    const title = inputs[category].trim();
    if (!title) return;
    const uid = auth.currentUser?.uid ?? '';
    addSchedule({ title, date, category, userId: uid });
    setInputs(prev => ({ ...prev, [category]: '' }));
  };

  return (
    <div className="schedule-panel">
      <div className="panel-header">
        <h3>{formatDate(date)}</h3>
        <button onClick={onClose}><X size={18} /></button>
      </div>

      {categories.map(({ key, label }) => {
        const items = daySchedules.filter(s => s.category === key);
        const autoItems = dayAuto.filter(e => e.category === key);
        return (
          <div key={key} className="panel-section">
            <label className="panel-label">{label}</label>
            <div className="schedule-list">
              {items.length === 0 && autoItems.length === 0 ? (
                <p className="no-schedule">등록된 항목이 없습니다</p>
              ) : (
                <>
                {autoItems.map((e) => (
                  <div key={e.id} className="schedule-item">
                    <span className="schedule-title">{e.title}</span>
                    <span style={{ fontSize: 9, color: 'var(--text-muted)', flexShrink: 0 }}>자동</span>
                  </div>
                ))}
                {items.map((s) => (
                  <div key={s.id} className="schedule-item">
                    <span className="schedule-title">{s.title}</span>
                    <button className="delete-btn" onClick={() => setConfirmDeleteId(s.id)}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
                </>
              )}
            </div>
            <div className="panel-input-row">
              <input
                className="panel-input"
                placeholder={`${label} 입력`}
                value={inputs[key]}
                onChange={(e) => setInputs(prev => ({ ...prev, [key]: e.target.value }))}
                onKeyDown={(e) => e.key === 'Enter' && handleAdd(key)}
              />
              <button className="panel-add-btn" onClick={() => handleAdd(key)}>추가</button>
            </div>
          </div>
        );
      })}
      <ConfirmDialog open={confirmDeleteId !== null} title="일정" message="정말 삭제하시겠습니까?"
        onConfirm={() => { if (confirmDeleteId) removeSchedule(confirmDeleteId); setConfirmDeleteId(null); }}
        onCancel={() => setConfirmDeleteId(null)} />
    </div>
  );
};