import React, { useState, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, ChevronDown, ChevronUp } from 'lucide-react';
import type { DateRange } from '../../types';

// 메인화면 "월 실적표"의 날짜선택 버튼. 파란 버튼 + 달력 팝업(연/월 그리드 점프 포함).
// HomePage에서 쓰던 것을 프로그램 관리 등에서도 재사용하려고 빼냈다.

const now         = new Date();
const currentYear = now.getFullYear();
const currentDay  = now.getDate();
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

const navBtn: React.CSSProperties = {
  width: 30, height: 30, borderRadius: '50%', border: 'none',
  background: '#f3f4f6', cursor: 'pointer', display: 'flex',
  alignItems: 'center', justifyContent: 'center',
};

const RangePicker: React.FC<{
  dateRange: DateRange;
  onChange: (d: DateRange) => void;
  open: boolean;
  onToggle: () => void;
  light?: boolean;   // 파란 버튼 대신 흰 배경 버튼
  align?: 'left' | 'right';
}> = ({ dateRange, onChange, open, onToggle, light, align = 'right' }) => {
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
        style={{
          display: 'flex', alignItems: 'center', gap: 8, padding: '9px 16px', borderRadius: 10,
          fontSize: 11, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap',
          ...(light
            ? { background: '#fff', color: 'var(--text)', border: '1px solid #E7E7ED' }
            : { background: '#2A6EF0', color: '#fff', border: 'none' }),
        }}>
        <span>날짜 선택: {btnLabel}</span>
        {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
      </button>

      {open && (
        <div style={{ position: 'absolute', ...(align === 'right' ? { right: 0 } : { left: 0 }), top: 'calc(100% + 8px)', background: '#fff', borderRadius: 16, boxShadow: '0 8px 40px rgba(0,0,0,0.18)', padding: '18px 16px', zIndex: 200, width: 300, border: '1px solid #e5e7eb' }}>
          {/* 안내 */}
          <div style={{ textAlign: 'center', fontSize: 10, fontWeight: 600, color: '#2A6EF0', marginBottom: 12 }}>
            {step === 'start' ? '🗓 시작 날짜를 선택하세요' : '🗓 종료 날짜를 선택하세요'}
          </div>

          {/* 헤더 */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <button onClick={() => moveMonth(-1)} style={navBtn}><ChevronLeft size={16} color="#6b7280" /></button>

            {/* 년/월 클릭 → ymMode */}
            <button
              onClick={() => setYmMode(p => !p)}
              style={{ fontSize: 13, fontWeight: 700, color: '#1a1a2e', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, padding: '4px 8px', borderRadius: 8 }}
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
                    style={{ padding: '7px 4px', borderRadius: 10, border: 'none', cursor: 'pointer', fontSize: 11, fontWeight: y === viewYear ? 700 : 400, background: y === viewYear ? '#2A6EF0' : '#f3f4f6', color: y === viewYear ? '#fff' : '#374151' }}>
                    {y}
                  </button>
                ))}
              </div>
              {/* 월 그리드 */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
                {months.map(m => (
                  <button key={m} onClick={() => { setViewMonth(m); setYmMode(false); }}
                    style={{ padding: '8px 0', borderRadius: 10, border: 'none', cursor: 'pointer', fontSize: 11, fontWeight: m === viewMonth ? 700 : 400, background: m === viewMonth ? '#2A6EF0' : '#f3f4f6', color: m === viewMonth ? '#fff' : '#374151' }}>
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
                  <div key={w} style={{ textAlign: 'center', fontSize: 9, fontWeight: 600, padding: '3px 0', color: i === 0 ? '#ef4444' : i === 6 ? '#2A6EF0' : '#9ca3af' }}>{w}</div>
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
                        fontSize: 11, cursor: 'pointer', borderRadius: '50%',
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

export default RangePicker;
