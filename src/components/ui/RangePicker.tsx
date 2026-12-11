import React, { useState, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, ChevronDown, ChevronUp } from 'lucide-react';
import type { DateRange } from '../../types';

// 통계·조회 > 실적표 "월 실적표"의 날짜선택 버튼. 파란 버튼 + 달력 팝업(연/월 그리드 점프 포함).
// HomePage에서 쓰던 것을 프로그램 관리 등에서도 재사용하려고 빼냈다.

const now         = new Date();
const currentYear = now.getFullYear();
const currentDay  = now.getDate();
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

const navBtn: React.CSSProperties = {
  width: 30, height: 30, borderRadius: '50%', border: 'none',
  background: 'var(--gray-100)', cursor: 'pointer', display: 'flex',
  alignItems: 'center', justifyContent: 'center',
};

const RangePicker: React.FC<{
  dateRange: DateRange;
  onChange: (d: DateRange) => void;
  open: boolean;
  onToggle: () => void;
  light?: boolean;   // 파란 버튼 대신 흰 배경 버튼
  align?: 'left' | 'right';
  ymFirst?: boolean; // 열 때 날짜 달력 대신 연도·월 화면부터 보여준다
}> = ({ dateRange, onChange, open, onToggle, light, align = 'right', ymFirst }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [viewYear,  setViewYear]  = useState(dateRange.startYear);
  const [viewMonth, setViewMonth] = useState(dateRange.startMonth - 1); // 0-based
  const [step, setStep]           = useState<'start' | 'end'>('start');
  const [tempStart, setTempStart] = useState<{ y: number; m: number; d: number } | null>(null);
  // 년/월 선택 모드
  const [ymMode, setYmMode]       = useState(false);

  useEffect(() => {
    if (open) {
      setStep('start'); setTempStart(null); setYmMode(!!ymFirst);
      setViewYear(dateRange.startYear); setViewMonth(dateRange.startMonth - 1);
    }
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

  // 연도를 누르면 그 학년도(3월 1일 ~ 다음 해 2월 말일)를 바로 선택한다
  const pickSchoolYear = (y: number) => {
    onChange({ startYear: y, startMonth: 3, startDay: 1, endYear: y + 1, endMonth: 2, endDay: new Date(y + 1, 2, 0).getDate() });
    onToggle();
  };

  // 월을 누르면 시작은 그 달 1일, 종료는 그 달 말일로 잡는다. (일 단위는 위쪽 화살표로 날짜 화면에서 고른다)
  const handleMonthClick = (m: number) => {
    if (step === 'start') {
      setTempStart({ y: viewYear, m, d: 1 });
      setStep('end');
      return;
    }
    const s = tempStart!;
    const endOf = (y: number, mo: number) => new Date(y, mo + 1, 0).getDate();
    if (toTs(s.y, s.m, 1) <= toTs(viewYear, m, 1)) {
      onChange({ startYear: s.y, startMonth: s.m + 1, startDay: s.d, endYear: viewYear, endMonth: m + 1, endDay: endOf(viewYear, m) });
    } else {
      onChange({ startYear: viewYear, startMonth: m + 1, startDay: 1, endYear: s.y, endMonth: s.m + 1, endDay: endOf(s.y, s.m) });
    }
    onToggle();
  };

  // 파란색 = 지금 고른 것. 연도: 지금 기간이 딱 그 학년도일 때. 월: 시작으로 고른 달(종료를 고르는 중일 때)
  const pickedSchoolYear = dateRange.startMonth === 3 && dateRange.startDay === 1 && dateRange.endYear === dateRange.startYear + 1
    && dateRange.endMonth === 2 && dateRange.endDay === new Date(dateRange.endYear, 2, 0).getDate() ? dateRange.startYear : null;
  // 버튼 라벨
  const lastDay = new Date(dateRange.endYear, dateRange.endMonth, 0).getDate();
  const isFullMonth =
    dateRange.startDay === 1 &&
    dateRange.startMonth === dateRange.endMonth &&
    dateRange.startYear === dateRange.endYear &&
    dateRange.endDay === lastDay;

  const btnLabel = pickedSchoolYear !== null ? `${pickedSchoolYear}학년도` : isFullMonth
    ? `${dateRange.startYear}년 ${dateRange.startMonth}월`
    : `${dateRange.startYear}.${String(dateRange.startMonth).padStart(2,'0')}.${String(dateRange.startDay).padStart(2,'0')} ~ ${dateRange.endYear}.${String(dateRange.endMonth).padStart(2,'0')}.${String(dateRange.endDay).padStart(2,'0')}`;

  const years = Array.from({ length: 15 }, (_, i) => currentYear - 7 + i); // 5열 3행 = 15개
  const months = Array.from({ length: 12 }, (_, i) => i);
  const isPickedMonth = (m: number) => !!tempStart && tempStart.y === viewYear && tempStart.m === m;

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button onClick={onToggle}
        style={{
          display: 'flex', alignItems: 'center', gap: 'var(--sp-8)', padding: 'var(--sp-9) var(--sp-16)', borderRadius: 'var(--r-10)',
          fontSize: 'var(--fs-11)', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap',
          ...(light
            ? { background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' }
            : { background: 'var(--primary)', color: 'var(--on-primary)', border: 'none' }),
        }}>
        <span>날짜 선택: {btnLabel}</span>
        {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
      </button>

      {open && (
        <div style={{ position: 'absolute', ...(align === 'right' ? { right: 0 } : { left: 0 }), top: 'calc(100% + 8px)', background: 'var(--surface)', borderRadius: 'var(--r-16)', boxShadow: '0 8px 40px rgba(0,0,0,0.18)', padding: 'var(--sp-18) var(--sp-16)', zIndex: 200, width: 300, border: '1px solid var(--gray-200)' }}>
          {/* 안내 */}
          <div style={{ textAlign: 'center', fontSize: 'var(--fs-10)', fontWeight: 600, color: 'var(--primary)', marginBottom: 'var(--sp-12)' }}>
            {ymMode
              ? (step === 'start' ? '🗓 학년도(연도)나 시작 달을 고르세요' : `🗓 ${tempStart!.y}년 ${tempStart!.m + 1}월부터 · 끝 달을 고르세요`)
              : (step === 'start' ? '🗓 시작 날짜를 선택하세요' : '🗓 종료 날짜를 선택하세요')}
          </div>

          {/* 헤더 */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--sp-12)' }}>
            <button onClick={() => moveMonth(-1)} style={navBtn}><ChevronLeft size={16} color="#6b7280" /></button>

            {/* 년/월 클릭 → ymMode */}
            <button
              onClick={() => setYmMode(p => !p)}
              style={{ fontSize: 'var(--fs-13)', fontWeight: 700, color: 'var(--dark)', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 'var(--sp-4)', padding: 'var(--sp-4) var(--sp-8)', borderRadius: 'var(--r-8)' }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--gray-100)'}
              onMouseLeave={e => e.currentTarget.style.background = 'none'}
            >
              {viewYear}년 {viewMonth + 1}월
              <ChevronDown size={13} style={{ transform: ymMode ? 'rotate(180deg)' : 'none', transition: '0.2s' }} />
            </button>

            <button onClick={() => moveMonth(1)} style={navBtn}><ChevronRight size={16} color="#6b7280" /></button>
          </div>

          {/* 년/월 선택 패널 - 이미지처럼 년도 5열 그리드 */}
          {ymMode && (
            <div style={{ marginBottom: 'var(--sp-12)' }}>
              <div style={{ textAlign: 'center', fontSize: 'var(--fs-9)', color: 'var(--text-muted)', marginBottom: 'var(--sp-8)' }}>
                연도 = 학년도(3월~다음 해 2월) · 월 = 한 달({step === 'start' ? '시작' : '종료'})
              </div>
              {/* 월을 고를 연도 (연도 칸은 학년도 전체 선택이라 따로 옮긴다) */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 'var(--sp-10)', marginBottom: 'var(--sp-8)' }}>
                <button onClick={() => setViewYear(y => y - 1)} style={{ ...navBtn, width: 24, height: 24 }}><ChevronLeft size={13} color="#6b7280" /></button>
                <span style={{ fontSize: 'var(--fs-11)', fontWeight: 700 }}>{viewYear}년</span>
                <button onClick={() => setViewYear(y => y + 1)} style={{ ...navBtn, width: 24, height: 24 }}><ChevronRight size={13} color="#6b7280" /></button>
              </div>
              {/* 연도 그리드 */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 'var(--sp-4)', marginBottom: 'var(--sp-10)' }}>
                {years.map(y => (
                  <button key={y} onClick={() => pickSchoolYear(y)}
                    style={{ padding: 'var(--sp-7) var(--sp-4)', borderRadius: 'var(--r-10)', border: 'none', cursor: 'pointer', fontSize: 'var(--fs-11)', fontWeight: y === pickedSchoolYear ? 700 : 400, background: y === pickedSchoolYear ? 'var(--primary)' : 'var(--gray-100)', color: y === pickedSchoolYear ? 'var(--surface)' : 'var(--gray-700)' }}>
                    {y}
                  </button>
                ))}
              </div>
              {/* 월 그리드 */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 'var(--sp-4)' }}>
                {months.map(m => (
                  <button key={m} onClick={() => handleMonthClick(m)}
                    style={{ padding: 'var(--sp-8) 0', borderRadius: 'var(--r-10)', border: 'none', cursor: 'pointer', fontSize: 'var(--fs-11)', fontWeight: isPickedMonth(m) ? 700 : 400, background: isPickedMonth(m) ? 'var(--primary)' : 'var(--gray-100)', color: isPickedMonth(m) ? 'var(--surface)' : 'var(--gray-700)' }}>
                    {m + 1}월
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 요일 헤더 */}
          {!ymMode && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', marginBottom: 'var(--sp-4)' }}>
                {WEEKDAYS.map((w, i) => (
                  <div key={w} style={{ textAlign: 'center', fontSize: 'var(--fs-9)', fontWeight: 600, padding: 'var(--sp-3) 0', color: i === 0 ? 'var(--danger)' : i === 6 ? 'var(--primary)' : 'var(--text-light)' }}>{w}</div>
                ))}
              </div>

              {/* 날짜 그리드 */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 'var(--sp-2)' }}>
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
                        fontSize: 'var(--fs-11)', cursor: 'pointer', borderRadius: '50%',
                        background: isStart ? 'var(--dark)' : isIn ? 'var(--accent-light)' : 'transparent',
                        color: isStart ? 'var(--surface)' : isToday ? 'var(--danger)' : col === 0 ? 'var(--danger)' : col === 6 ? 'var(--primary)' : 'var(--dark)',
                        fontWeight: isStart || isToday ? 700 : 400,
                        transition: 'background .1s',
                      }}
                      onMouseEnter={e => { if (!isStart) (e.currentTarget as HTMLDivElement).style.background = 'var(--gray-100)'; }}
                      onMouseLeave={e => { if (!isStart) (e.currentTarget as HTMLDivElement).style.background = isIn ? 'var(--accent-light)' : 'transparent'; }}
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
