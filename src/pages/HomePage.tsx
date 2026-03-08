import React, { useState } from 'react';
import { PriorityCard } from '../components/PriorityCard';
import { Calendar } from '../components/Calendar';
import { SchedulePanel } from '../components/SchedulePanel';
import { useScheduleStore } from '../store/scheduleStore';
import { Priority } from '../types';

const priorities: Priority[] = ['important-urgent', 'urgent', 'important', 'none'];

export const HomePage: React.FC = () => {
  const [selectedDate, setSelectedDate] = useState<string | null>('2026-03-21');
  const { getByPriority } = useScheduleStore();

  return (
    <main className="home-page">
      <div className="top-cards">
        {priorities.map((p) => (
          <PriorityCard
            key={p}
            priority={p}
            count={getByPriority(p).length}
          />
        ))}
      </div>

      <div className="calendar-section">
        <Calendar selectedDate={selectedDate} onSelectDate={setSelectedDate} />
        <SchedulePanel date={selectedDate} onClose={() => setSelectedDate(null)} />
      </div>
    </main>
  );
};
