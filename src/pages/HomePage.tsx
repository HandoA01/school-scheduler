import React, { useState, useEffect, useRef } from 'react';
import { Calendar } from '../components/Calendar';
import { SchedulePanel } from '../components/SchedulePanel';
import { MonthlyReport } from '../components/MonthlyReport';
import { YearlyReport } from '../components/YearlyReport';
import { useScheduleStore } from '../store/scheduleStore';
import { ChevronLeft, ChevronRight, ChevronDown, ChevronUp, Check } from 'lucide-react';
import type { DateRange } from '../types';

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

const now          = new Date();
const currentYear  = now.getFullYear();
const currentMonth = now.getMonth() + 1;
const currentDay   = now.getDate();

const WEEKDAYS = ['일','월','화','수','목','금','토'];

// ─── 달력 기반 구간 피커 ───────────────────────────────────
const RangePicker: React.FC<{
  dateRange: DateRange;
  onChange: (d: DateRange) => void;
  open: boolean;
  onToggle: () => void;
}> = ({ dateRange, onChange, open, onToggle }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [viewYear,  setViewYear]  = useState(dateRange.startYear);
  const [viewMonth, setViewMonth] = useState(dateRange.startMonth - 1); // 0-based
  const [step, setStep]           = useState<'start' | 'end'>('start');
  const [tempStart, setTempStart] = useState<{ y: number; m: number; d: number } | null>(null);
  // 년/월 선택 모드
  const [ymMode, setYmMode]       = useState(false);

  useEffect(() => {
    if (open) { setStep('start'); setTempStart(null); setYmMode(false); }
  }, [open]);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onToggle();
    };
    if (open) document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);

  const moveMonth = (dir: number) => {
    let m = viewMonth + dir, y = viewYear;
    if (m < 0)  { m = 11; y--; }
    if (m > 11) { m = 0;  y++; }
    setViewMonth(m); setViewYear(y);
  };

  const firstDow    = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const toTs  = (y: number, m: number, d: number) => new Date(y, m, d).getTime();
  const startTs = tempStart ? toTs(tempStart.y, tempStart.m, tempStart.d) : null;

  const inRange = (d: number) => {
    if (!tempStart || step !== 'end') return false;
    const ts = toTs(viewYear, viewMonth, d);
    return startTs !== null && ts > startTs;
  };

  const handleDayClick = (d: number) => {
    if (step === 'start') {
      setTempStart({ y: viewYear, m: viewMonth, d });
      setStep('end');
    } else {
      const s = tempStart!;
      const sTs = toTs(s.y, s.m, s.d);
      const eTs = toTs(viewYear, viewMonth, d);
      if (sTs <= eTs) {
        onChange({ startYear: s.y, startMonth: s.m + 1, startDay: s.d, endYear: viewYear, endMonth: viewMonth + 1, endDay: d });
      } else {
        onChange({ startYear: viewYear, startMonth: viewMonth + 1, startDay: d, endYear: s.y, endMonth: s.m + 1, endDay: s.d });
      }
      onToggle();
    }
  };

  // 버튼 라벨
  const lastDay = new Date(dateRange.endYear, dateRange.endMonth, 0).getDate();
  const isFullMonth =
    dateRange.startDay === 1 &&
    dateRange.startMonth === dateRange.endMonth &&
    dateRange.startYear === dateRange.endYear &&
    dateRange.endDay === lastDay;

  const btnLabel = isFullMonth
    ? `${dateRange.startYear}년 ${dateRange.startMonth}월`
    : `${dateRange.startYear}.${String(dateRange.startMonth).padStart(2,'0')}.${String(dateRange.startDay).padStart(2,'0')} ~ ${dateRange.endYear}.${String(dateRange.endMonth).padStart(2,'0')}.${String(dateRange.endDay).padStart(2,'0')}`;

  const years = Array.from({ length: 15 }, (_, i) => currentYear - 7 + i); // 5열 3행 = 15개
  const months = Array.from({ length: 12 }, (_, i) => i);

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button onClick={onToggle}
        style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '9px 16px', background: '#2A6EF0', color: '#fff', border: 'none', borderRadius: 10, fontSize: 15, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}>
        <span>날짜 선택: {btnLabel}</span>
        {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
      </button>

      {open && (
        <div style={{ position: 'absolute', right: 0, top: 'calc(100% + 8px)', background: '#fff', borderRadius: 16, boxShadow: '0 8px 40px rgba(0,0,0,0.18)', padding: '18px 16px', zIndex: 200, width: 300, border: '1px solid #e5e7eb' }}>
          {/* 안내 */}
          <div style={{ textAlign: 'center', fontSize: 14, fontWeight: 600, color: '#2A6EF0', marginBottom: 12 }}>
            {step === 'start' ? '🗓 시작 날짜를 선택하세요' : '🗓 종료 날짜를 선택하세요'}
          </div>

          {/* 헤더 */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <button onClick={() => moveMonth(-1)} style={navBtn}><ChevronLeft size={16} color="#6b7280" /></button>

            {/* 년/월 클릭 → ymMode */}
            <button
              onClick={() => setYmMode(p => !p)}
              style={{ fontSize: 17, fontWeight: 700, color: '#1a1a2e', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, padding: '4px 8px', borderRadius: 8 }}
              onMouseEnter={e => e.currentTarget.style.background = '#f3f4f6'}
              onMouseLeave={e => e.currentTarget.style.background = 'none'}
            >
              {viewYear}년 {viewMonth + 1}월
              <ChevronDown size={13} style={{ transform: ymMode ? 'rotate(180deg)' : 'none', transition: '0.2s' }} />
            </button>

            <button onClick={() => moveMonth(1)} style={navBtn}><ChevronRight size={16} color="#6b7280" /></button>
          </div>

          {/* 년/월 선택 패널 - 이미지처럼 년도 5열 그리드 */}
          {ymMode && (
            <div style={{ marginBottom: 12 }}>
              {/* 연도 그리드 */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 4, marginBottom: 10 }}>
                {years.map(y => (
                  <button key={y} onClick={() => setViewYear(y)}
                    style={{ padding: '7px 4px', borderRadius: 10, border: 'none', cursor: 'pointer', fontSize: 15, fontWeight: y === viewYear ? 700 : 400, background: y === viewYear ? '#2A6EF0' : '#f3f4f6', color: y === viewYear ? '#fff' : '#374151' }}>
                    {y}
                  </button>
                ))}
              </div>
              {/* 월 그리드 */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
                {months.map(m => (
                  <button key={m} onClick={() => { setViewMonth(m); setYmMode(false); }}
                    style={{ padding: '8px 0', borderRadius: 10, border: 'none', cursor: 'pointer', fontSize: 15, fontWeight: m === viewMonth ? 700 : 400, background: m === viewMonth ? '#2A6EF0' : '#f3f4f6', color: m === viewMonth ? '#fff' : '#374151' }}>
                    {m + 1}월
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 요일 헤더 */}
          {!ymMode && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', marginBottom: 4 }}>
                {WEEKDAYS.map((w, i) => (
                  <div key={w} style={{ textAlign: 'center', fontSize: 13, fontWeight: 600, padding: '3px 0', color: i === 0 ? '#ef4444' : i === 6 ? '#2A6EF0' : '#9ca3af' }}>{w}</div>
                ))}
              </div>

              {/* 날짜 그리드 */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2 }}>
                {Array.from({ length: firstDow }).map((_, i) => <div key={`e${i}`} />)}
                {Array.from({ length: daysInMonth }).map((_, i) => {
                  const d   = i + 1;
                  const col = (firstDow + i) % 7;
                  const isToday  = d === currentDay && viewMonth === now.getMonth() && viewYear === currentYear;
                  const isStart  = tempStart && d === tempStart.d && viewMonth === tempStart.m && viewYear === tempStart.y;
                  const isIn     = inRange(d);
                  return (
                    <div key={d} onClick={() => handleDayClick(d)}
                      style={{
                        height: 34, display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: 15, cursor: 'pointer', borderRadius: '50%',
                        background: isStart ? '#1a1a2e' : isIn ? '#EBF2FF' : 'transparent',
                        color: isStart ? '#fff' : isToday ? '#ef4444' : col === 0 ? '#ef4444' : col === 6 ? '#2A6EF0' : '#1a1a2e',
                        fontWeight: isStart || isToday ? 700 : 400,
                        transition: 'background .1s',
                      }}
                      onMouseEnter={e => { if (!isStart) (e.currentTarget as HTMLDivElement).style.background = '#f3f4f6'; }}
                      onMouseLeave={e => { if (!isStart) (e.currentTarget as HTMLDivElement).style.background = isIn ? '#EBF2FF' : 'transparent'; }}
                    >
                      {d}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

const navBtn: React.CSSProperties = {
  width: 30, height: 30, borderRadius: '50%', border: 'none',
  background: '#f3f4f6', cursor: 'pointer', display: 'flex',
  alignItems: 'center', justifyContent: 'center',
};

// ─── 연도 드롭다운 (연말 보고서) ──────────────────────────
const YearPicker: React.FC<{
  selectedYear: number;
  onChange: (y: number) => void;
  open: boolean;
  onToggle: () => void;
}> = ({ selectedYear, onChange, open, onToggle }) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onToggle();
    };
    if (open) document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);

  const years = Array.from({ length: currentYear - 2018 + 1 }, (_, i) => currentYear - i);

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button onClick={onToggle}
        style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '9px 16px', background: '#2A6EF0', color: '#fff', border: 'none', borderRadius: 10, fontSize: 15, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}>
        <span>날짜 선택: {selectedYear}년</span>
        {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
      </button>

      {open && (
        <div style={{ position: 'absolute', right: 0, top: 'calc(100% + 8px)', background: '#fff', borderRadius: 12, boxShadow: '0 8px 32px rgba(0,0,0,0.15)', zIndex: 200, width: 200, border: '1px solid #e5e7eb', overflow: 'hidden' }}>
          <div style={{ maxHeight: 240, overflowY: 'auto' }}>
            {years.map((y, idx) => (
              <div key={y} onClick={() => { onChange(y); onToggle(); }}
                style={{ padding: '12px 16px', fontSize: 16, cursor: 'pointer', color: selectedYear === y ? '#2A6EF0' : '#1a1a2e', fontWeight: selectedYear === y ? 700 : 400, borderBottom: idx < years.length - 1 ? '1px solid #f3f4f6' : 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.background = '#f3f4f6'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.background = 'transparent'; }}
              >
                {y}년
                {selectedYear === y && <Check size={15} color="#2A6EF0" />}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ─── 메인 ────────────────────────────────────────────────
export const HomePage: React.FC<{ userId: string; schoolName: string; teacherName: string }> = ({
  userId, schoolName, teacherName
}) => {
  const [selectedDate, setSelectedDate] = useState<string | null>(getTodayString());
  const [activeTab, setActiveTab]       = useState<TabType>('calendar');
  const [pickerOpen, setPickerOpen]     = useState(false);
  const [dateRange, setDateRange]       = useState<DateRange>({
    startYear: currentYear, startMonth: currentMonth, startDay: 1,
    endYear: currentYear, endMonth: currentMonth,
    endDay: new Date(currentYear, currentMonth, 0).getDate(),
  });
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const { loadSchedules } = useScheduleStore();

  useEffect(() => { loadSchedules(userId); }, [userId]);

  return (
    <main className="home-page">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border)', paddingBottom: 4 }}>
        <div className="home-tabs">
          {tabs.map(({ key, label }) => (
            <button key={key} className={`home-tab-btn ${activeTab === key ? 'active' : ''}`}
              onClick={() => { setActiveTab(key); setPickerOpen(false); }}>
              <span className="tab-label">{label}</span>
            </button>
          ))}
        </div>

        {activeTab === 'report-monthly' && (
          <RangePicker dateRange={dateRange} onChange={setDateRange} open={pickerOpen} onToggle={() => setPickerOpen(p => !p)} />
        )}
        {activeTab === 'report-yearly' && (
          <YearPicker selectedYear={selectedYear} onChange={setSelectedYear} open={pickerOpen} onToggle={() => setPickerOpen(p => !p)} />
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
          <YearlyReport schoolName={schoolName} teacherName={teacherName} dateRange={{ startYear: selectedYear, startMonth: 1, startDay: 1, endYear: selectedYear, endMonth: 12, endDay: 31 }} />
        </div>
      )}
    </main>
  );
};