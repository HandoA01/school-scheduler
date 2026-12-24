import React from 'react';
import Select from './ui/Select';

// 연도 없는 날짜('MM.DD') 고르기. 2월은 28·29일 대신 '말일'(02.29) 하나만 둔다 → 윤년이면 29일, 평년이면 28일 (officeReport.onYear)
const pad = (n: number) => String(n).padStart(2, '0');
const maxDay = (m: number) => (m === 2 ? 29 : new Date(2001, m, 0).getDate());
const MONTHS = Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: `${i + 1}월` }));

const MonthDaySelect: React.FC<{ value: string; onChange: (v: string) => void }> = ({ value, onChange }) => {
  const [m, d0] = value.split('.').map(Number);
  const d = m === 2 && d0 >= 28 ? 29 : d0;
  const days = Array.from({ length: maxDay(m) }, (_, i) => ({ value: i + 1, label: `${i + 1}일` }))
    .filter(o => m !== 2 || o.value !== 28).map(o => (m === 2 && o.value === 29 ? { ...o, label: '말일' } : o));
  return (
    <div style={{ display: 'flex', gap: 'var(--sp-6)' }}>
      <Select value={m} options={MONTHS} onChange={v => onChange(`${pad(v)}.${pad(v === 2 && d >= 28 ? 29 : Math.min(d, maxDay(v)))}`)} style={{ width: 90 }} />
      <Select value={d} options={days} onChange={v => onChange(`${pad(m)}.${pad(v)}`)} style={{ width: 90 }} />
    </div>
  );
};

export default MonthDaySelect;
