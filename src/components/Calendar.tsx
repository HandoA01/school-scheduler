import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useScheduleStore } from '../store/scheduleStore';
import { Priority } from '../types';

interface CalendarProps {
  selectedDate: string | null;
  onSelectDate: (date: string) => void;
}

const priorityColors: Record<Priority, string> = {
  'important-urgent': '#4f6ef7',
  'urgent':           '#22c55e',
  'important':        '#f472b6',
  'none':             '#f59e0b',
};

export const Calendar: React.FC<CalendarProps> = ({ selectedDate, onSelectDate }) => {
  const [viewDate, setViewDate] = useState(new Date(2026, 2, 1));
  const { schedules } = useScheduleStore();

  const year  = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const firstDay   = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevDays   = new Date(year, month, 0).getDate();

  const prevMonth = () => setViewDate(new Date(year, month - 1, 1));
  const nextMonth = () => setViewDate(new Date(year, month + 1, 1));

  const pad     = (n: number) => String(n).padStart(2, '0');
  const dateStr = (d: number) => `${year}-${pad(month + 1)}-${pad(d)}`;

  /** 해당 날짜의 우선순위별 바 목록 (중복 제거, 최대 4개) */
  const getBars = (d: number) => {
    const ds = dateStr(d);
    const seen = new Set<Priority>();
    return schedules
      .filter(sc => sc.date === ds)
      .filter(sc => {
        if (seen.has(sc.priority)) return false;
        seen.add(sc.priority);
        return true;
      })
      .slice(0, 4);
  };

  const days: { day: number; current: boolean }[] = [];
  for (let i = firstDay - 1; i >= 0; i--) days.push({ day: prevDays - i, current: false });
  for (let i = 1; i <= daysInMonth; i++) days.push({ day: i, current: true });
  while (days.length < 42) days.push({ day: days.length - daysInMonth - firstDay + 1, current: false });

  const weeks = [];
  for (let i = 0; i < 6; i++) weeks.push(days.slice(i * 7, i * 7 + 7));

  const today  = new Date();
  const isToday = (d: number) =>
    d === today.getDate() && month === today.getMonth() && year === today.getFullYear();

  return (
    <div className="calendar-container">
      <div className="calendar-header">
        <h2 className="calendar-title">{year}.{pad(month + 1)}</h2>
        <div className="calendar-nav">
          <button onClick={prevMonth}><ChevronLeft size={20} /></button>
          <button onClick={nextMonth}><ChevronRight size={20} /></button>
        </div>
      </div>

      <div className="calendar-grid">
        {['일', '월', '화', '수', '목', '금', '토'].map((d) => (
          <div key={d} className="calendar-weekday">{d}</div>
        ))}

        {weeks.map((week, wi) =>
          week.map(({ day, current }, di) => {
            const ds   = current ? dateStr(day) : '';
            const bars = current ? getBars(day) : [];
            const selected = ds === selectedDate;
            const tod  = current && isToday(day);
            const col  = di === 0 ? 'day-sun' : di === 6 ? 'day-sat' : '';

            return (
              <div
                key={`${wi}-${di}`}
                className={`calendar-day ${!current ? 'other-month' : ''} ${selected ? 'selected' : ''} ${tod ? 'today' : ''} ${col}`}
                onClick={() => current && onSelectDate(ds)}
              >
                <span className="day-number">{day}</span>

                {bars.length > 0 && (
                  <div className="day-bars">
                    {bars.map((sc) => (
                      <span
                        key={sc.id}
                        className="priority-bar"
                        style={{ background: priorityColors[sc.priority] }}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};