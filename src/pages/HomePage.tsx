import React, { useState, useEffect } from 'react';
import { PriorityCard } from '../components/PriorityCard';
import { Calendar } from '../components/Calendar';
import { SchedulePanel } from '../components/SchedulePanel';
import { useScheduleStore } from '../store/scheduleStore';
import { Priority } from '../types';

const priorities: Priority[] = ['important-urgent', 'urgent', 'important', 'none'];

export const HomePage: React.FC<{ userId: string }> = ({ userId }) => {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [filterPriority, setFilterPriority] = useState<Priority | null>(null);
  const { getByPriority, init } = useScheduleStore();

  useEffect(() => {
    const unsubscribe = init(userId);
    return () => unsubscribe();
  }, [userId]);

  return (
    <main className="home-page">
      <div className="top-cards">
        {priorities.map((p) => (
          <PriorityCard
            key={p}
            priority={p}
            count={getByPriority(p).length}
            onClick={() => setFilterPriority(prev => prev === p ? null : p)}
            active={filterPriority === p}
          />
        ))}
      </div>
      <div className="calendar-section">
        <Calendar
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
          filterPriority={filterPriority}
          onClearFilter={() => setFilterPriority(null)}
        />
        <SchedulePanel date={selectedDate} onClose={() => setSelectedDate(null)} />
      </div>
    </main>
  );
};