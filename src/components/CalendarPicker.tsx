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
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <input
            readOnly value={parts[0] || ''} onClick={openPicker}
            placeholder="시작일" style={{ ...style, cursor: 'pointer', caretColor: 'transparent', flex: 1 }}
          />
          <span style={{ color: 'var(--text-muted)', fontSize: 14 }}>~</span>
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
          position: 'absolute', top: '100%', ...(align === 'right' ? { right: 0 } : { left: 0 }), zIndex: 200, marginTop: 4,
          background: '#fff', borderRadius: 12, padding: '16px 14px',
          boxShadow: '0 6px 24px rgba(0,0,0,0.13)', border: '1px solid #E7E7ED',
          width: 268, userSelect: 'none', fontFamily: 'inherit'
        }}>
          {/* 월 네비 — 가운데 "YYYY년 M월"을 누르면 연/월 그리드로 바로 점프 */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <button onClick={prevM} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 17, color: '#6B7280', padding: '2px 8px', lineHeight: 1 }}>{'<'}</button>
            <button onClick={e => { e.stopPropagation(); setYmMode(m => !m); }}
              style={{ fontWeight: 700, fontSize: 15, color: '#1a1a2e', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', padding: '4px 8px', borderRadius: 8 }}>
              {vy}년 {vm + 1}월 ▾
            </button>
            <button onClick={nextM} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 17, color: '#6B7280', padding: '2px 8px', lineHeight: 1 }}>{'>'}</button>
          </div>

          {ymMode ? (
            <>
              {/* 연도 그리드 */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 4, marginBottom: 10 }}>
                {yearOptions.map(y => (
                  <button key={y} onClick={e => { e.stopPropagation(); setVy(y); }}
                    style={{ padding: '7px 4px', borderRadius: 10, border: 'none', cursor: 'pointer', fontSize: 14, fontWeight: y === vy ? 700 : 400, background: y === vy ? '#2A6EF0' : '#f3f4f6', color: y === vy ? '#fff' : '#374151', fontFamily: 'inherit' }}>
                    {y}
                  </button>
                ))}
              </div>
              {/* 월 그리드 */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
                {Array.from({ length: 12 }, (_, i) => i).map(m => (
                  <button key={m} onClick={e => { e.stopPropagation(); setVm(m); setYmMode(false); }}
                    style={{ padding: '8px 0', borderRadius: 10, border: 'none', cursor: 'pointer', fontSize: 14, fontWeight: m === vm ? 700 : 400, background: m === vm ? '#2A6EF0' : '#f3f4f6', color: m === vm ? '#fff' : '#374151', fontFamily: 'inherit' }}>
                    {m + 1}월
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              {/* 요일 헤더 */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', marginBottom: 4 }}>
                {DAYS.map((d, i) => (
                  <div key={d} style={{ textAlign: 'center', fontSize: 13, fontWeight: 600, color: i === 0 ? '#ef4444' : i === 6 ? '#2A6EF0' : '#9CA3AF', padding: '3px 0' }}>{d}</div>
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
                      style={{ textAlign: 'center', cursor: 'pointer', padding: '2px 0', background: inRange ? '#EBF2FF' : 'transparent' }}>
                      <span style={{
                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                        width: 30, height: 30, borderRadius: '50%', fontSize: 14,
                        background: filled ? '#2A6EF0' : isTod ? '#DBEAFE' : 'transparent',
                        color: filled ? '#fff' : isTod ? '#2A6EF0' : '#374151',
                        fontWeight: filled || isTod ? 700 : 400,
                      }}>{day}</span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
          {/* 하단 */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, paddingTop: 10, borderTop: '1px solid #F3F4F6' }}>
            {picking
              ? <span style={{ fontSize: 13, color: '#2A6EF0' }}>종료일을 선택하세요</span>
              : <span />}
            <button onClick={() => { onChange(''); setStart(null); setEnd(null); setPicking(false); }}
              style={{ background: 'none', border: '1px solid #E7E7ED', borderRadius: 6, padding: '4px 10px', fontSize: 13, cursor: 'pointer', color: '#6B7280', fontFamily: 'inherit' }}>
              초기화
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default CalendarPicker;
