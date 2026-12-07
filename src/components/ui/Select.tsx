import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

// 공용 드롭다운. 기본 <select>는 펼친 목록의 항목 높이를 CSS로 바꿀 수 없어서 직접 그린다.
// 닫힌 칸 모양은 style(보통 fieldInput)을 그대로 따르고, 펼친 항목은 넉넉한 높이(약 36px)로 고정한다.
export interface SelectOption<T> { value: T; label: string }

interface Props<T> {
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  style?: React.CSSProperties;
  disabled?: boolean;
}

const MAX_LIST = 320; // 펼친 목록 최대 높이 (넘치면 스크롤)

export function Select<T extends string | number>({ value, options, onChange, style, disabled }: Props<T>) {
  const [pos, setPos] = useState<{ left: number; top: number; width: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const current = options.find(o => o.value === value);

  useEffect(() => {
    if (!pos) return;
    const close = (e: Event) => { if (!list.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setPos(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setPos(null); };
    document.addEventListener('mousedown', close);
    document.addEventListener('scroll', close, true);
    document.addEventListener('keydown', esc);
    // 고른 항목이 보이게 스크롤
    list.current?.querySelector<HTMLElement>('[data-on="true"]')?.scrollIntoView({ block: 'nearest' });
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('scroll', close, true);
      document.removeEventListener('keydown', esc);
    };
  }, [pos]);

  const toggle = () => {
    if (pos) { setPos(null); return; }
    const r = btn.current!.getBoundingClientRect();
    const h = Math.min(MAX_LIST, options.length * 36 + 8);
    const top = r.bottom + h + 4 > window.innerHeight ? Math.max(4, r.top - h - 4) : r.bottom + 4; // 아래 공간이 모자라면 위로
    setPos({ left: r.left, top, width: r.width });
  };

  return (
    <>
      <button ref={btn} type="button" disabled={disabled} onClick={toggle} aria-haspopup="listbox" aria-expanded={!!pos}
        style={{
          ...style, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--sp-6)', textAlign: 'left',
          cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.6 : 1,
        }}>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{current?.label ?? ''}</span>
        <ChevronDown size={14} style={{ flexShrink: 0, color: 'var(--text-muted)' }} />
      </button>
      {pos && (
        <div ref={list} role="listbox" style={{
          position: 'fixed', zIndex: 3000, left: pos.left, top: pos.top, width: pos.width, maxHeight: MAX_LIST, overflowY: 'auto',
          padding: 'var(--sp-4)', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--r-8)',
          boxShadow: '0 8px 24px rgba(0,0,0,0.15)',
        }}>
          {options.map(o => {
            const on = o.value === value;
            return (
              <button key={String(o.value)} type="button" role="option" aria-selected={on} data-on={on}
                onClick={() => { onChange(o.value); setPos(null); }}
                onMouseEnter={e => { if (!on) e.currentTarget.style.background = 'var(--gray-100)'; }}
                onMouseLeave={e => { if (!on) e.currentTarget.style.background = 'transparent'; }}
                style={{
                  display: 'block', width: '100%', textAlign: 'left', padding: 'var(--sp-10) var(--sp-12)', borderRadius: 'var(--r-6)',
                  fontSize: 'var(--fs-10)', fontFamily: 'inherit', cursor: 'pointer',
                  background: on ? 'var(--primary-tint)' : 'transparent', color: on ? 'var(--primary)' : 'var(--text)', fontWeight: on ? 600 : 400,
                }}>{o.label}</button>
            );
          })}
        </div>
      )}
    </>
  );
}

export default Select;
