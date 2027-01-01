import React, { useEffect, useRef } from 'react';

// HH:MM → 총 분
function toMins(t: string): number | null {
  if (!t) return null;
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

// 시작~종료 소요시간(분) 계산
export function calcDuration(from: string, to: string): number | null {
  const a = toMins(from), b = toMins(to);
  if (a === null || b === null || b <= a) return null;
  return b - a;
}

const HOURS   = Array.from({ length: 24 }, (_, i) => i); // 0~23
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5); // 0,5,...55

// 지금 시각을 5분 단위로 반올림한 "HH:MM" (분 선택 그리드가 5분 단위라 여기에 맞춘다)
function nowHHMM(): string {
  const d = new Date();
  const h = d.getHours();
  const m = Math.round(d.getMinutes() / 5) * 5;
  const carry = m === 60;
  return `${String(carry ? (h + 1) % 24 : h).padStart(2, '0')}:${String(carry ? 0 : m).padStart(2, '0')}`;
}

interface Props {
  value: string;
  onChange: (v: string) => void;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  iS: React.CSSProperties;
}

const TimeRangePicker: React.FC<Props> = ({ value, onChange, open, onOpen, onClose, iS }) => {
  // value = "HH:MM" (24시간제, 예: "15:00") — 표시도 그대로 24시간제로 보여준다 (오전/오후 접두어 없음)
  const raw = value ? value.split(':').map(Number) : [null, null];
  const h = raw[0], mm = raw[1];
  const display = value || '--:--';

  const apply = (newH: number, newMm: number) => {
    onChange(`${String(newH).padStart(2, '0')}:${String(newMm).padStart(2, '0')}`);
  };

  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  return (
    <div ref={ref} style={{ position: 'relative', flex: '0 1 56px', minWidth: 56 }}>
      <button onClick={() => { if (!open && !value) onChange(nowHHMM()); onOpen(); }}
        style={{ ...iS, padding: 'var(--sp-4) var(--sp-6)', cursor: 'pointer', textAlign: 'left', background: open ? 'var(--program-tint)' : iS.background, borderColor: open ? 'var(--program)' : 'var(--gray-200)' }}>
        <span style={{ fontSize: 'var(--fs-10)', color: value ? 'var(--dark)' : 'var(--text-light)', whiteSpace: 'nowrap' }}>{display}</span>
      </button>
      {open && (
        <div style={{ position: 'absolute', top: 'calc(100% + 4px)', left: 0, background: 'var(--surface)', border: '1.5px solid var(--gray-200)', borderRadius: 'var(--r-12)', boxShadow: '0 8px 24px rgba(0,0,0,0.12)', zIndex: 200, padding: 'var(--sp-14)', width: 220 }}>
          {/* 시 (0~23) */}
          <div style={{ fontSize: 'var(--fs-9)', color: 'var(--text-light)', marginBottom: 'var(--sp-6)', textAlign: 'center' }}>시</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 'var(--sp-4)', marginBottom: 'var(--sp-12)' }}>
            {HOURS.map(hh => (
              <button key={hh} onClick={() => apply(hh, mm ?? 0)}
                style={{ padding: 'var(--sp-5) 0', borderRadius: 'var(--r-6)', border: 'none', background: h === hh ? 'var(--program)' : 'var(--gray-100)', color: h === hh ? 'var(--surface)' : 'var(--gray-700)', fontSize: 'var(--fs-9)', fontWeight: h === hh ? 700 : 400, cursor: 'pointer', fontFamily: 'inherit' }}>
                {hh}
              </button>
            ))}
          </div>
          {/* 분 */}
          <div style={{ fontSize: 'var(--fs-9)', color: 'var(--text-light)', marginBottom: 'var(--sp-6)', textAlign: 'center' }}>분</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 'var(--sp-4)' }}>
            {MINUTES.map(m => (
              <button key={m} onClick={() => { apply(h ?? 0, m); onClose(); }}
                style={{ padding: 'var(--sp-5) 0', borderRadius: 'var(--r-6)', border: 'none', background: mm === m ? 'var(--program)' : 'var(--gray-100)', color: mm === m ? 'var(--surface)' : 'var(--gray-700)', fontSize: 'var(--fs-9)', fontWeight: mm === m ? 700 : 400, cursor: 'pointer', fontFamily: 'inherit' }}>
                {String(m).padStart(2, '0')}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default TimeRangePicker;
