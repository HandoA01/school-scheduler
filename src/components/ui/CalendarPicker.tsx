import React, { useState, useRef, useEffect } from 'react';

interface Props {
  value: string;
  onChange: (value: string) => void;
  style?: React.CSSProperties;
  placeholder?: string;
  split?: boolean;
  singleDate?: boolean;
  align?: 'left' | 'right';
  defaultToday?: boolean; // 값이 비어있을 때 눌러서 열면 오늘 날짜로 바로 채워줌
}

const DAYS = ['일', '월', '화', '수', '목', '금', '토'];

const fmt = (d: Date) =>
  `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;

const parseD = (s: string): Date | null => {
  const cleaned = s.trim().replace(/\./g, '-');
  const d = new Date(cleaned);
  return isNaN(d.getTime()) ? null : d;
};

const CalendarPicker: React.FC<Props> = ({ value, onChange, style, placeholder, split, singleDate, align = 'left', defaultToday }) => {
  const [show, setShow] = useState(false);
  const [vy, setVy] = useState(new Date().getFullYear());
  const [vm, setVm] = useState(new Date().getMonth());
  const [start, setStart] = useState<Date | null>(null);
  const [end, setEnd] = useState<Date | null>(null);
  const [picking, setPicking] = useState(false);
  const [ymMode, setYmMode] = useState(false); // 연/월 그리드 선택 모드
  const ref = useRef<HTMLDivElement>(null);
  const [up, setUp] = useState(false); // 아래 공간이 모자라면 위로 펼친다 (화면·카드 아래에서 잘리지 않게)

  useEffect(() => {
    const parts = value.split('~').map(s => s.trim());
    const s = parseD(parts[0] || '');
    const e = parts[1] ? parseD(parts[1]) : null;
    setStart(s);
    setEnd(e);
    if (s) { setVy(s.getFullYear()); setVm(s.getMonth()); }
  }, [value]);

  useEffect(() => {
    if (!show) return;
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setShow(false);
        setPicking(false);
        setYmMode(false);
      }
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [show]);

  const prevM = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (vm === 0) { setVy(y => y - 1); setVm(11); } else setVm(m => m - 1);
  };
  const nextM = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (vm === 11) { setVy(y => y + 1); setVm(0); } else setVm(m => m + 1);
  };

  const handleDay = (day: number) => {
    const clicked = new Date(vy, vm, day);
    clicked.setHours(0, 0, 0, 0);
    if (singleDate) {
      setStart(clicked);
      setEnd(null);
      onChange(fmt(clicked));
      setShow(false);
      return;
    }
    if (!picking) {
      setStart(clicked);
      setEnd(null);
      setPicking(true);
    } else {
      if (start && clicked < start) {
        setStart(clicked);
        setEnd(null);
      } else if (start && clicked.getTime() === start.getTime()) {
        onChange(fmt(start));
        setPicking(false);
        setShow(false);
      } else {
        onChange(`${fmt(start!)} ~ ${fmt(clicked)}`);
        setEnd(clicked);
        setPicking(false);
        setShow(false);
      }
    }
  };

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const daysInMonth = new Date(vy, vm + 1, 0).getDate();
  const firstDay = new Date(vy, vm, 1).getDay();

  // 연도 드롭다운: 올해 ±5년, 단 현재 보고 있는 연도는 범위를 벗어나도 항상 포함
  const nowY = today.getFullYear();
  const yStart = Math.min(nowY - 5, vy);
  const yEnd = Math.max(nowY + 5, vy);
  const yearOptions = Array.from({ length: yEnd - yStart + 1 }, (_, i) => yStart + i);

  const getState = (day: number) => {
    const d = new Date(vy, vm, day);
    d.setHours(0, 0, 0, 0);
    if (start && d.getTime() === start.getTime()) return 'start';
    if (end && d.getTime() === end.getTime()) return 'end';
    if (start && end && d > start && d < end) return 'range';
    if (d.getTime() === today.getTime()) return 'today';
    return 'none';
  };

  const parts = value.split('~').map(s => s.trim());

  const openPicker = () => {
    const r = ref.current?.getBoundingClientRect();
    setUp(!!r && r.bottom + 340 > window.innerHeight && r.top > 340);
    if (defaultToday && !value) {
      const t = new Date(); t.setHours(0, 0, 0, 0);
      setStart(t); setVy(t.getFullYear()); setVm(t.getMonth());
      onChange(fmt(t));
    }
    setYmMode(false);
    setShow(s => !s);
  };

  return (
    <div ref={ref} style={{ position: 'relative', flex: 1 }}>
      {split ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-10)' }}>
          <input
            readOnly value={parts[0] || ''} onClick={openPicker}
            placeholder="시작일" style={{ ...style, cursor: 'pointer', caretColor: 'transparent', flex: 1 }}
          />
          <span style={{ color: 'var(--text-muted)', fontSize: 'var(--fs-10)' }}>~</span>
          <input
            readOnly value={parts[1] || ''} onClick={openPicker}
            placeholder="종료일" style={{ ...style, cursor: 'pointer', caretColor: 'transparent', flex: 1 }}
          />
        </div>
      ) : (
        <input
          readOnly
          value={value}
          onClick={openPicker}
          placeholder={placeholder || (singleDate ? 'YYYY.MM.DD' : 'YYYY.MM.DD ~ YYYY.MM.DD')}
          style={{ ...style, cursor: 'pointer', caretColor: 'transparent' }}
        />
      )}
      {show && (
        <div style={{
          position: 'absolute', ...(up ? { bottom: '100%', marginBottom: 'var(--sp-4)' } : { top: '100%', marginTop: 'var(--sp-4)' }), ...(align === 'right' ? { right: 0 } : { left: 0 }), zIndex: 200,
          background: 'var(--surface)', borderRadius: 'var(--r-12)', padding: 'var(--sp-16) var(--sp-14)',
          boxShadow: '0 6px 24px rgba(0,0,0,0.13)', border: '1px solid var(--border)',
          width: 268, userSelect: 'none', fontFamily: 'inherit'
        }}>
          {/* 월 네비 — 가운데 "YYYY년 M월"을 누르면 연/월 그리드로 바로 점프 */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--sp-10)' }}>
            <button onClick={prevM} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 'var(--fs-13)', color: 'var(--text-muted)', padding: 'var(--sp-2) var(--sp-8)', lineHeight: 1 }}>{'<'}</button>
            <button onClick={e => { e.stopPropagation(); setYmMode(m => !m); }}
              style={{ fontWeight: 700, fontSize: 'var(--fs-11)', color: 'var(--dark)', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', padding: 'var(--sp-4) var(--sp-8)', borderRadius: 'var(--r-8)' }}>
              {vy}년 {vm + 1}월 ▾
            </button>
            <button onClick={nextM} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 'var(--fs-13)', color: 'var(--text-muted)', padding: 'var(--sp-2) var(--sp-8)', lineHeight: 1 }}>{'>'}</button>
          </div>

          {ymMode ? (
            <>
              {/* 연도 그리드 */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 'var(--sp-4)', marginBottom: 'var(--sp-10)' }}>
                {yearOptions.map(y => (
                  <button key={y} onClick={e => { e.stopPropagation(); setVy(y); }}
                    style={{ padding: 'var(--sp-7) var(--sp-4)', borderRadius: 'var(--r-10)', border: 'none', cursor: 'pointer', fontSize: 'var(--fs-10)', fontWeight: y === vy ? 700 : 400, background: y === vy ? 'var(--primary)' : 'var(--gray-100)', color: y === vy ? 'var(--surface)' : 'var(--gray-700)', fontFamily: 'inherit' }}>
                    {y}
                  </button>
                ))}
              </div>
              {/* 월 그리드 */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 'var(--sp-4)' }}>
                {Array.from({ length: 12 }, (_, i) => i).map(m => (
                  <button key={m} onClick={e => { e.stopPropagation(); setVm(m); setYmMode(false); }}
                    style={{ padding: 'var(--sp-8) 0', borderRadius: 'var(--r-10)', border: 'none', cursor: 'pointer', fontSize: 'var(--fs-10)', fontWeight: m === vm ? 700 : 400, background: m === vm ? 'var(--primary)' : 'var(--gray-100)', color: m === vm ? 'var(--surface)' : 'var(--gray-700)', fontFamily: 'inherit' }}>
                    {m + 1}월
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              {/* 요일 헤더 */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', marginBottom: 'var(--sp-4)' }}>
                {DAYS.map((d, i) => (
                  <div key={d} style={{ textAlign: 'center', fontSize: 'var(--fs-9)', fontWeight: 600, color: i === 0 ? 'var(--danger)' : i === 6 ? 'var(--primary)' : 'var(--text-light)', padding: 'var(--sp-3) 0' }}>{d}</div>
                ))}
              </div>
              {/* 날짜 그리드 */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)' }}>
                {Array.from({ length: firstDay }, (_, i) => <div key={`e${i}`} />)}
                {Array.from({ length: daysInMonth }, (_, i) => {
                  const day = i + 1;
                  const st = getState(day);
                  const filled = st === 'start' || st === 'end';
                  const inRange = st === 'range';
                  const isTod = st === 'today';
                  return (
                    <div key={day} onClick={() => handleDay(day)}
                      style={{ textAlign: 'center', cursor: 'pointer', padding: 'var(--sp-2) 0', background: inRange ? 'var(--accent-light)' : 'transparent' }}>
                      <span style={{
                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                        width: 30, height: 30, borderRadius: '50%', fontSize: 'var(--fs-10)',
                        background: filled ? 'var(--primary)' : isTod ? 'var(--blue-100)' : 'transparent',
                        color: filled ? 'var(--surface)' : isTod ? 'var(--primary)' : 'var(--gray-700)',
                        fontWeight: filled || isTod ? 700 : 400,
                      }}>{day}</span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
          {/* 하단 */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'var(--sp-10)', paddingTop: 'var(--sp-10)', borderTop: '1px solid var(--gray-100)' }}>
            {picking
              ? <span style={{ fontSize: 'var(--fs-9)', color: 'var(--primary)' }}>종료일을 선택하세요</span>
              : <span />}
            <button onClick={() => { onChange(''); setStart(null); setEnd(null); setPicking(false); }}
              style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 'var(--r-6)', padding: 'var(--sp-4) var(--sp-10)', fontSize: 'var(--fs-9)', cursor: 'pointer', color: 'var(--text-muted)', fontFamily: 'inherit' }}>
              초기화
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default CalendarPicker;
