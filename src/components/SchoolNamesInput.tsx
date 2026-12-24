import React, { useState } from 'react';
import { fieldInput } from './ui/FieldRow';
import { suggestSchools, type PoolSchool } from '../lib/officeReport';

// 쉼표로 여러 학교를 적는 칸. 마지막에 적는 이름으로 관할 학교를 찾아 아래에 보여 주고, 고르면 정식 이름으로 넣는다.
// ↑↓로 고르고 Enter로 넣기, Esc로 닫기
interface Props { value: string; onChange: (v: string) => void; pool: PoolSchool[]; officeName: string; city: string; placeholder?: string }

const SchoolNamesInput: React.FC<Props> = ({ value, onChange, pool, officeName, city, placeholder }) => {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const parts = value.split(/[,，]/);
  const last = parts[parts.length - 1].trim();
  const list = open ? suggestSchools(pool, last, officeName, city) : [];

  const pick = (name: string) => {
    onChange([...parts.slice(0, -1).map(p => p.trim()).filter(Boolean), name].join(', ') + ', ');
    setOpen(false);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (!list.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(i => (i + 1) % list.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(i => (i - 1 + list.length) % list.length); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(list[active].name); }
    else if (e.key === 'Escape') setOpen(false);
  };

  return (
    <div style={{ position: 'relative' }}>
      <input value={value} placeholder={placeholder} style={fieldInput} onKeyDown={onKey}
        onChange={e => { onChange(e.target.value); setOpen(true); setActive(0); }}
        onBlur={() => setOpen(false)} />
      {list.length > 0 && (
        <div role="listbox" style={{
          position: 'absolute', left: 0, top: '100%', marginTop: 'var(--sp-4)', zIndex: 50, minWidth: 360,
          background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--r-8)', boxShadow: 'var(--shadow-card, none)', padding: 'var(--sp-4)',
        }}>
          {list.map((s, i) => (
            <div key={s.name + s.address} role="option" aria-selected={i === active}
              onMouseDown={e => { e.preventDefault(); pick(s.name); }} onMouseEnter={() => setActive(i)}
              style={{
                display: 'flex', justifyContent: 'space-between', gap: 'var(--sp-12)', padding: 'var(--sp-6) var(--sp-10)', cursor: 'pointer',
                borderRadius: 'var(--r-6)', background: i === active ? 'var(--primary-tint)' : undefined, fontSize: 'var(--fs-10)',
              }}>
              <span style={{ color: s.mine ? 'var(--text)' : 'var(--text-muted)', fontWeight: s.mine ? 600 : 400 }}>{s.name}</span>
              <span style={{ color: 'var(--text-muted)', fontSize: 'var(--fs-9)' }}>{s.mine ? '관할' : s.address.split(' ').slice(0, 2).join(' ')}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default SchoolNamesInput;
