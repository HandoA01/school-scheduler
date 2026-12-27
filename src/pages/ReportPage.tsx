import React, { useState, useEffect, useRef } from 'react';
import { ChevronDown, ChevronUp, Check } from 'lucide-react';
import { currentSchoolYear, schoolYearRange } from '../lib/schoolYear';
import { MonthlyReport } from '../components/report/MonthlyReport';
import { YearlyReport } from '../components/report/YearlyReport';
import RangePicker from '../components/ui/RangePicker';
import type { DateRange } from '../types';

// 통계·조회 > 실적표: 월 실적표(처음 화면) / 연말 실적표 탭
type TabType = 'report-monthly' | 'report-yearly';

const tabs: { key: TabType; label: string }[] = [
  { key: 'report-monthly', label: '월 실적표' },
  { key: 'report-yearly',  label: '연말 실적표' },
];

const now          = new Date();
const currentYear  = now.getFullYear();
const currentMonth = now.getMonth() + 1;

// ─── 연도 드롭다운 (연말 보고서) ──────────────────────────
export const YearPicker: React.FC<{
  selectedYear: number;
  onChange: (y: number) => void;
  open: boolean;
  onToggle: () => void;
  unit?: string;   // 교육청은 '년'(1.1.~12.31.)
  latest?: number; // 목록 맨 위 연도
}> = ({ selectedYear, onChange, open, onToggle, unit = '학년도', latest = currentSchoolYear() }) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onToggle();
    };
    if (open) document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);

  const years = Array.from({ length: latest - 2018 + 1 }, (_, i) => latest - i);

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button onClick={onToggle}
        style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-8)', padding: 'var(--sp-9) var(--sp-16)', background: 'var(--primary)', color: 'var(--on-primary)', border: 'none', borderRadius: 'var(--r-10)', fontSize: 'var(--fs-11)', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}>
        <span>날짜 선택: {selectedYear}{unit}</span>
        {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
      </button>

      {open && (
        <div style={{ position: 'absolute', right: 0, top: 'calc(100% + 8px)', background: 'var(--surface)', borderRadius: 'var(--r-12)', boxShadow: '0 8px 32px rgba(0,0,0,0.15)', zIndex: 200, width: 200, border: '1px solid var(--border)', overflow: 'hidden' }}>
          <div style={{ maxHeight: 240, overflowY: 'auto' }}>
            {years.map((y, idx) => (
              <div key={y} onClick={() => { onChange(y); onToggle(); }}
                style={{ padding: '12px 16px', fontSize: 17, cursor: 'pointer', color: selectedYear === y ? 'var(--primary)' : 'var(--dark)', fontWeight: selectedYear === y ? 700 : 400, borderBottom: idx < years.length - 1 ? '1px solid var(--gray-100)' : 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.background = 'var(--gray-100)'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.background = 'transparent'; }}
              >
                {y}{unit}
                {selectedYear === y && <Check size={15} color="var(--primary)" />}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ─── 실적표 화면 ─────────────────────────────────────────
export const ReportPage: React.FC<{ schoolName: string; teacherName: string }> = ({ schoolName, teacherName }) => {
  const [activeTab, setActiveTab]       = useState<TabType>('report-monthly');
  const [pickerOpen, setPickerOpen]     = useState(false);
  const [dateRange, setDateRange]       = useState<DateRange>({
    startYear: currentYear, startMonth: currentMonth, startDay: 1,
    endYear: currentYear, endMonth: currentMonth,
    endDay: new Date(currentYear, currentMonth, 0).getDate(),
  });
  const [selectedYear, setSelectedYear] = useState(currentSchoolYear());

  return (
    <main className="home-page">
      <div className="no-print" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border)', paddingBottom: 4 }}>
        <div className="home-tabs">
          {tabs.map(({ key, label }) => (
            <button key={key} className={`home-tab-btn ${activeTab === key ? 'active' : ''}`}
              onClick={() => { setActiveTab(key); setPickerOpen(false); }}>
              <span className="tab-label">{label}</span>
            </button>
          ))}
        </div>

        {activeTab === 'report-monthly' && (<span data-tour="report-range">
          <RangePicker dateRange={dateRange} onChange={setDateRange} open={pickerOpen} onToggle={() => setPickerOpen(p => !p)} />
        </span>)}
        {activeTab === 'report-yearly' && (
          <YearPicker selectedYear={selectedYear} onChange={setSelectedYear} open={pickerOpen} onToggle={() => setPickerOpen(p => !p)} />
        )}
      </div>

      {activeTab === 'report-monthly' && (
        <div className="calendar-card" style={{ padding: '28px 32px' }}>
          <MonthlyReport schoolName={schoolName} teacherName={teacherName} dateRange={dateRange} />
        </div>
      )}

      {activeTab === 'report-yearly' && (
        <div className="calendar-card" style={{ padding: '28px 32px' }}>
          <YearlyReport schoolName={schoolName} teacherName={teacherName} dateRange={schoolYearRange(selectedYear)} />
        </div>
      )}
    </main>
  );
};
