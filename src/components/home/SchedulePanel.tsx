import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useScheduleStore } from '../../store/scheduleStore';
import { Category } from '../../types';
import ConfirmDialog from '../ui/ConfirmDialog';
import type { AutoEvent } from '../../lib/calendarAuto';

// 고른 날짜의 상담·협의회·후원물품 기록을 가로로 나란히 보여준다.
// 기록은 각 메뉴에서 입력한 것을 자동으로 모은다(직접 입력칸은 없앰). 예전에 직접 입력한 일정은 보이고 지울 수만 있다.
interface SchedulePanelProps {
  date: string;
  autoEvents?: AutoEvent[];
}

const formatDate = (date: string) => {
  const [, m, d] = date.split('-').map(Number);
  return `${m}월 ${d}일`;
};

const categories: { key: Category; label: string }[] = [
  { key: 'counseling', label: '상담' },
  { key: 'meeting',    label: '협의회' },
  { key: 'donation',   label: '후원물품' },
];

export const SchedulePanel: React.FC<SchedulePanelProps> = ({ date, autoEvents = [] }) => {
  const { schedules, removeSchedule } = useScheduleStore();
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const daySchedules = schedules.filter((s) => s.date === date);
  const dayAuto = autoEvents.filter((e) => e.date === date);

  return (
    <section className="side-card">
      <div className="side-card-header"><h3>{formatDate(date)} 기록</h3></div>
      <div className="day-summary">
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
            </div>
          );
        })}
      </div>
      <ConfirmDialog open={confirmDeleteId !== null} title="일정" message="정말 삭제하시겠습니까?"
        onConfirm={() => { if (confirmDeleteId) removeSchedule(confirmDeleteId); setConfirmDeleteId(null); }}
        onCancel={() => setConfirmDeleteId(null)} />
    </section>
  );
};
