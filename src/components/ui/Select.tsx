import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { fieldInput } from './FieldRow';

// 공용 드롭다운. 기본 <select>는 펼친 목록의 항목 높이를 CSS로 바꿀 수 없어서 직접 그린다.
// 닫힌 칸 모양은 variant로 고르고(모양은 이 파일에서만 정한다), 쓰는 곳 style에는 너비·여백 같은 배치만 준다.
// 펼친 항목은 넉넉한 높이(약 36px)로 고정한다.
export interface SelectOption<T> { value: T; label: string }

interface Props<T> {
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  style?: React.CSSProperties;
  disabled?: boolean;
  variant?: 'box' | 'sm' | 'pill'; // box: 흰 입력칸(기본), sm: 좁은 줄용 작은 칸, pill: 연파랑 알약
  title?: string;
  className?: string;
}

const VARIANTS: Record<'box' | 'sm' | 'pill', React.CSSProperties> = {
  box: fieldInput,
  sm: { ...fieldInput, padding: 'var(--sp-4) var(--sp-6)', fontSize: 'var(--fs-9)', borderRadius: 'var(--r-6)' },
  pill: { padding: 'var(--sp-4) var(--sp-10)', fontSize: 'var(--fs-8-5)', fontWeight: 600, border: 'none', borderRadius: 'var(--r-8)', background: 'var(--primary-tint)', color: 'var(--primary)', fontFamily: 'inherit' },
};

const MAX_LIST = 320; // 펼친 목록 최대 높이 (넘치면 스크롤)

export function Select<T extends string | number>({ value, options, onChange, style, disabled, title, className, variant = 'box' }: Props<T>) {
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
      <button ref={btn} type="button" disabled={disabled} onClick={toggle} title={title} className={className} aria-haspopup="listbox" aria-expanded={!!pos}
        style={{
          ...VARIANTS[variant], ...style, display: 'inline-flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--sp-6)', textAlign: style?.textAlign ?? 'left',
          cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.6 : 1,
        }}>
        <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{current?.label ?? ''}</span>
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

// 여러 개 고르는 드롭다운: 닫힌 칸은 Select와 같은 모양, 펼친 목록은 체크 표시로 켜고 끄며 고르는 동안 닫히지 않는다.
// 아무것도 안 고르면 allLabel(전체)로 본다
export function MultiSelect<T extends string | number>({ values, options, onChange, allLabel, style, variant = 'box' }: {
  values: T[]; options: SelectOption<T>[]; onChange: (values: T[]) => void; allLabel: string; style?: React.CSSProperties; variant?: 'box' | 'sm' | 'pill';
}) {
  const [pos, setPos] = useState<{ left: number; top: number; width: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!pos) return;
    const close = (e: Event) => { if (!list.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setPos(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setPos(null); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [pos]);
  const picked = options.filter(o => values.includes(o.value));
  const label = picked.length === 0 || picked.length === options.length ? allLabel : picked.map(o => o.label).join(', ');
  const toggle = (v: T) => onChange(values.includes(v) ? values.filter(x => x !== v) : [...values, v]);
  const row = (on: boolean, text: string, onClick: () => void) => (
    <button key={text} type="button" role="option" aria-selected={on} onClick={onClick}
      onMouseEnter={e => { e.currentTarget.style.background = 'var(--gray-100)'; }} onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
      style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-8)', width: '100%', textAlign: 'left', padding: 'var(--sp-10) var(--sp-12)', borderRadius: 'var(--r-6)', fontSize: 'var(--fs-10)', fontFamily: 'inherit', cursor: 'pointer', background: 'transparent', color: 'var(--text)', fontWeight: on ? 600 : 400 }}>
      <input type="checkbox" readOnly checked={on} tabIndex={-1} style={{ accentColor: 'var(--primary)', pointerEvents: 'none', margin: 0 }} />{text}
    </button>
  );
  return (
    <>
      <button ref={btn} type="button" aria-haspopup="listbox" aria-expanded={!!pos} title={label}
        onClick={() => { if (pos) { setPos(null); return; } const r = btn.current!.getBoundingClientRect(); setPos({ left: r.left, top: r.bottom + 4, width: Math.max(r.width, 150) }); }}
        style={{ ...VARIANTS[variant], ...style, display: 'inline-flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--sp-6)', textAlign: 'left', cursor: 'pointer' }}>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
        <ChevronDown size={14} style={{ flexShrink: 0, color: 'var(--text-muted)' }} />
      </button>
      {pos && (
        <div ref={list} role="listbox" aria-multiselectable style={{
          position: 'fixed', zIndex: 3000, left: pos.left, top: pos.top, width: pos.width, maxHeight: MAX_LIST, overflowY: 'auto',
          padding: 'var(--sp-4)', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--r-8)', boxShadow: '0 8px 24px rgba(0,0,0,0.15)',
        }}>
          {row(values.length === 0, allLabel, () => onChange([]))}
          {options.map(o => row(values.includes(o.value), o.label, () => toggle(o.value)))}
        </div>
      )}
    </>
  );
}

export default Select;
