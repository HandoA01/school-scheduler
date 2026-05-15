import React, { useState, useEffect, useRef } from 'react';
import { Calendar } from '../components/Calendar';
import { SchedulePanel } from '../components/SchedulePanel';
import { MonthlyReport } from '../components/MonthlyReport';
import { YearlyReport } from '../components/YearlyReport';
import { useScheduleStore } from '../store/scheduleStore';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';

type TabType = 'calendar' | 'report-monthly' | 'report-yearly';

const tabs: { key: TabType; label: string }[] = [
  { key: 'report-monthly', label: '월 실적표' },
  { key: 'report-yearly',  label: '연말 실적표' },
  { key: 'calendar',       label: '달력' },
];

const getTodayString = () => {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`;
};

const now = new Date();
const currentYear  = now.getFullYear();
const currentMonth = now.getMonth() + 1;
const currentDay   = now.getDate();

export interface DateRange {
  startYear: number; startMonth: number; startDay: number;
  endYear: number;   endMonth: number;   endDay: number;
}

/* ── 미니 캘린더 팝업 ── */
const MiniCalendar: React.FC<{
  value: { year: number; month: number; day: number };
  onChange: (y: number, m: number, d: number) => void;
  onClose: () => void;
  highlight?: { year: number; month: number; day: number }; // 시작일 표시용
}> = ({ value, onChange, onClose, highlight }) => {
  const [viewYear,  setViewYear]  = useState(value.year);
  const [viewMonth, setViewMonth] = useState(value.month);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const prevMonth = () => {
    if (viewMonth === 1) { setViewYear(y => y - 1); setViewMonth(12); }
    else setViewMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 12) { setViewYear(y => y + 1); setViewMonth(1); }
    else setViewMonth(m => m + 1);
  };

  const firstDay    = new Date(viewYear, viewMonth - 1, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
  const prevDays    = new Date(viewYear, viewMonth - 1, 0).getDate();

  const days: { day: number; current: boolean }[] = [];
  for (let i = firstDay - 1; i >= 0; i--) days.push({ day: prevDays - i, current: false });
  for (let i = 1; i <= daysInMonth; i++) days.push({ day: i, current: true });
  while (days.length % 7 !== 0) days.push({ day: days.length - daysInMonth - firstDay + 1, current: false });

  const weeks: typeof days[] = [];
  for (let i = 0; i < days.length / 7; i++) weeks.push(days.slice(i * 7, i * 7 + 7));

  const isSelected = (d: number, current: boolean) =>
    current && d === value.day && viewMonth === value.month && viewYear === value.year;

  const isToday = (d: number, current: boolean) => {
    const t = new Date();
    return current && d === t.getDate() && viewMonth === t.getMonth() + 1 && viewYear === t.getFullYear();
  };

  return (
    <div ref={ref} style={{
      position: 'absolute', zIndex: 300, top: 'calc(100% + 8px)', right: 0,
      background: '#fff', borderRadius: 16, boxShadow: '0 8px 40px rgba(0,0,0,0.18)',
      padding: '20px 18px', width: 280,
    }}>
      {/* 헤더 */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <button onClick={prevMonth} style={navBtn}>
          <ChevronLeft size={16} />
        </button>
        <span style={{ fontSize: 16, fontWeight: 700 }}>{viewMonth}월</span>
        <button onClick={nextMonth} style={navBtn}>
          <ChevronRight size={16} />
        </button>
      </div>

      {/* 요일 헤더 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', marginBottom: 6 }}>
        {['S','M','T','W','T','F','S'].map((d, i) => (
          <div key={i} style={{ textAlign: 'center', fontSize: 12, fontWeight: 600, color: i === 0 ? '#f87171' : '#9ca3af', padding: '4px 0' }}>
            {d}
          </div>
        ))}
      </div>

      {/* 날짜 */}
      {weeks.map((week, wi) => (
        <div key={wi} style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)' }}>
          {week.map(({ day, current }, di) => {
            const selected = isSelected(day, current);
            const today    = isToday(day, current);
            return (
              <div
                key={di}
                onClick={() => {
                  if (!current) return;
                  onChange(viewYear, viewMonth, day);
                }}
                style={{
                  textAlign: 'center', padding: '7px 0', fontSize: 14, borderRadius: '50%',
                  cursor: current ? 'pointer' : 'default',
                  color: selected ? '#fff' : !current ? '#d1d5db' : di === 0 ? '#f87171' : '#111',
                  background: selected ? '#2A6EF0' : (!!highlight && current && day === highlight.day && viewMonth === highlight.month && viewYear === highlight.year) ? '#93c5fd' : today ? '#f0f4ff' : 'none',
                  fontWeight: selected || today || (!!highlight && current && day === highlight.day && viewMonth === highlight.month && viewYear === highlight.year) ? 700 : 400,
                  margin: '2px auto',
                  width: 32, height: 32, lineHeight: '32px',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}
              >
                {day}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
};

const navBtn: React.CSSProperties = {
  width: 30, height: 30, borderRadius: '50%', border: 'none',
  background: '#f3f4f6', cursor: 'pointer', display: 'flex',
  alignItems: 'center', justifyContent: 'center',
};

/* ── 날짜 선택 버튼 ── */
const DatePicker: React.FC<{
  dateRange: DateRange;
  onChange: (d: DateRange) => void;
  open: boolean;
  onToggle: () => void;
}> = ({ dateRange, onChange, open, onToggle }) => {
  const ref = useRef<HTMLDivElement>(null);
  // step: 'start' = 시작일 선택 중, 'end' = 종료일 선택 중
  const [step, setStep] = useState<'start' | 'end'>('start');
  const [tempStart, setTempStart] = useState<{ year: number; month: number; day: number } | null>(null);

  useEffect(() => {
    if (open) { setStep('start'); setTempStart(null); }
  }, [open]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onToggle();
    };
    if (open) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const handleDayClick = (y: number, m: number, d: number) => {
    if (step === 'start') {
      setTempStart({ year: y, month: m, day: d });
      setStep('end');
    } else {
      // 종료일 확정
      const s = tempStart!;
      // 시작 > 종료면 swap
      const startTs = new Date(s.year, s.month - 1, s.day).getTime();
      const endTs   = new Date(y, m - 1, d).getTime();
      if (startTs <= endTs) {
        onChange({ startYear: s.year, startMonth: s.month, startDay: s.day, endYear: y, endMonth: m, endDay: d });
      } else {
        onChange({ startYear: y, startMonth: m, startDay: d, endYear: s.year, endMonth: s.month, endDay: s.day });
      }
      onToggle();
    }
  };

  // 버튼 라벨: 1일~말일이면 "N월", 아니면 날짜 범위
  const isFullMonth =
    dateRange.startDay === 1 &&
    dateRange.startMonth === dateRange.endMonth &&
    dateRange.startYear === dateRange.endYear &&
    dateRange.endDay === new Date(dateRange.endYear, dateRange.endMonth, 0).getDate();

  const isSameMonth = dateRange.startMonth === dateRange.endMonth && dateRange.startYear === dateRange.endYear;

  const btnLabel = isFullMonth
    ? `${dateRange.startYear}년 ${dateRange.startMonth}월`
    : `${dateRange.startYear}.${String(dateRange.startMonth).padStart(2,'0')}.${String(dateRange.startDay).padStart(2,'0')} ~ ${dateRange.endYear}.${String(dateRange.endMonth).padStart(2,'0')}.${String(dateRange.endDay).padStart(2,'0')}`;

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        onClick={onToggle}
        style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '9px 16px', background: '#2A6EF0', color: '#fff', border: 'none', borderRadius: 10, fontSize: 13, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}
      >
        <span>날짜 선택: {btnLabel}</span>
        <ChevronDown size={15} style={{ transform: open ? 'rotate(180deg)' : 'none', transition: '0.2s' }} />
      </button>

      {open && (
        <div style={{ position: 'absolute', right: 0, top: 'calc(100% + 8px)', zIndex: 200 }}>
          {/* 안내 텍스트 */}
          <div style={{ textAlign: 'center', marginBottom: 6, fontSize: 12, fontWeight: 600, color: '#2A6EF0' }}>
            {step === 'start' ? '시작 날짜를 선택하세요' : '종료 날짜를 선택하세요'}
          </div>
          <MiniCalendar
            value={step === 'start'
              ? { year: dateRange.startYear, month: dateRange.startMonth, day: dateRange.startDay }
              : (tempStart ?? { year: dateRange.endYear, month: dateRange.endMonth, day: dateRange.endDay })}
            onChange={handleDayClick}
            onClose={onToggle}
            highlight={tempStart ?? undefined}
          />
        </div>
      )}
    </div>
  );
};

/* ── 메인 ── */
export const HomePage: React.FC<{ userId: string; schoolName: string; teacherName: string }> = ({
  userId, schoolName, teacherName
}) => {
  const [selectedDate, setSelectedDate] = useState<string | null>(getTodayString());
  const [activeTab, setActiveTab]       = useState<TabType>('calendar');
  const [pickerOpen, setPickerOpen]     = useState(false);
  const [dateRange, setDateRange]       = useState<DateRange>({
    startYear: currentYear, startMonth: currentMonth, startDay: 1,
    endYear:   currentYear, endMonth:   currentMonth, endDay:   currentDay,
  });
  const { init } = useScheduleStore();

  useEffect(() => { init(userId); }, [userId]);

  const showDatePicker = activeTab === 'report-monthly' || activeTab === 'report-yearly';

  return (
    <main className="home-page">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div className="home-tabs">
          {tabs.map(({ key, label }) => (
            <button
              key={key}
              className={`home-tab-btn ${activeTab === key ? 'active' : ''}`}
              onClick={() => setActiveTab(key)}
            >
              <span className="tab-label">{label}</span>
            </button>
          ))}
        </div>

        {showDatePicker && (
          <DatePicker
            dateRange={dateRange}
            onChange={setDateRange}
            open={pickerOpen}
            onToggle={() => setPickerOpen(p => !p)}
          />
        )}
      </div>

      {activeTab === 'calendar' && (
        <div className="calendar-section">
          <div className="calendar-card">
            <Calendar selectedDate={selectedDate} onSelectDate={setSelectedDate} />
          </div>
          <SchedulePanel date={selectedDate} onClose={() => setSelectedDate(null)} />
        </div>
      )}

      {activeTab === 'report-monthly' && (
        <div className="calendar-card" style={{ padding: '28px 32px' }}>
          <MonthlyReport schoolName={schoolName} teacherName={teacherName} dateRange={dateRange} />
        </div>
      )}

      {activeTab === 'report-yearly' && (
        <div className="calendar-card" style={{ padding: '28px 32px' }}>
          <YearlyReport schoolName={schoolName} teacherName={teacherName} dateRange={dateRange} />
        </div>
      )}
    </main>
  );
};