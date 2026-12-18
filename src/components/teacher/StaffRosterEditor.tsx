import React, { useEffect, useRef, useState } from 'react';
import Select from '../ui/Select';
import { DEFAULT_STAFF_ROLES, staffForYear } from '../../lib/staffRoster';
import type { StaffEntry } from '../../types';

// 담임 외 교직원(교장, 교감 등) 직책·성함 표. 흔한 직책은 미리 채워 두고 이름만 적게 한다.
// 칸을 벗어나면 그 학년도 명단을 통째로 저장한다. 불러온 뒤에만 그려야 한다 (학년도를 바꿀 때만 화면 값을 새로 채움)

interface Props {
  roster: StaffEntry[];
  onSave: (year: number, rows: { role: string; name: string }[]) => Promise<void>;
  defaultYear: number;
  fontSize?: number;
}

type Row = { role: string; name: string };

const cellS: React.CSSProperties = { padding: '4px 6px', border: '1px solid var(--border)', color: 'var(--text)' };
const inputS = (fs: number): React.CSSProperties => ({
  border: '1px solid var(--border)', borderRadius: 6, background: 'var(--surface)', outline: 'none',
  fontFamily: 'inherit', color: 'var(--text)', fontSize: fs, padding: '4px 7px', boxSizing: 'border-box',
});

const StaffRosterEditor: React.FC<Props> = ({ roster, onSave, defaultYear, fontSize = 11 }) => {
  const [year, setYear] = useState(defaultYear);
  const [rows, setRows] = useState<Row[]>([]);
  const [fromYear, setFromYear] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [focusedIdx, setFocusedIdx] = useState<number | null>(null);
  const handleRefs = useRef<(HTMLTableCellElement | null)[]>([]);

  useEffect(() => {
    if (focusedIdx !== null) handleRefs.current[focusedIdx]?.focus();
  }, [focusedIdx]);

  useEffect(() => {
    const found = staffForYear(roster, year);
    setRows(found.rows.length ? found.rows.map(r => ({ role: r.role, name: r.name })) : DEFAULT_STAFF_ROLES.map(role => ({ role, name: '' })));
    setFromYear(found.fromYear);
    setDirty(false);
  }, [year]); // eslint-disable-line react-hooks/exhaustive-deps

  const years = Array.from(new Set([defaultYear + 1, defaultYear, defaultYear - 1, defaultYear - 2, ...roster.map(e => e.year)])).sort((a, b) => b - a);

  const reorder = (fromI: number, toI: number) => {
    if (fromI === toI) return;
    const next = [...rows];
    next.splice(toI, 0, next.splice(fromI, 1)[0]);
    setRows(next);
    save(next);
  };

  // 끌고 있는 동안 흐린 줄이 마우스가 올라간 자리로 바로 옮겨가 들어갈 위치가 보인다. 놓으면 그 순서로 저장
  const dragMoved = useRef(false);
  const dragOver = (toI: number) => {
    if (dragIdx === null || dragIdx === toI) return;
    setRows(p => { const n = [...p]; n.splice(toI, 0, n.splice(dragIdx, 1)[0]); return n; });
    setDragIdx(toI);
    dragMoved.current = true;
  };
  const dragEnd = () => {
    if (dragMoved.current) save(rows);
    dragMoved.current = false;
    setDragIdx(null);
  };

  const save = async (next: Row[]) => {
    setDirty(false);
    await onSave(year, next.filter(r => r.role.trim() || r.name.trim()));
    setFromYear(year);
  };
  const change = (i: number, key: keyof Row, v: string) => { setRows(p => p.map((r, j) => (j === i ? { ...r, [key]: v } : r))); setDirty(true); };
  const onBlur = () => { if (dirty) save(rows); };
  const remove = (i: number) => { const next = rows.filter((_, j) => j !== i); setRows(next); save(next); };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12 }}>
        <span style={{ fontSize: fontSize - 1, color: 'var(--text-muted)' }}>
          {fromYear !== null && fromYear !== year ? `${fromYear}학년도 명단을 불러왔어요. 바뀐 분만 고치면 ${year}학년도로 저장돼요.` : ''}
        </span>
        <Select value={year} onChange={setYear} style={inputS(fontSize)}
          options={years.map(y => ({ value: y, label: `${y} 학년도` }))} />
      </div>

      <table style={{ borderCollapse: 'collapse', fontSize }}>
        <thead>
          <tr>
            <th style={{ ...cellS, background: 'var(--surface-th)', width: 20 }} />
            <th style={{ ...cellS, background: 'var(--surface-th)', fontWeight: 600 }}>직책</th>
            <th style={{ ...cellS, background: 'var(--surface-th)', fontWeight: 600 }}>성함</th>
            <th style={{ ...cellS, background: 'var(--surface-th)' }} />
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}
              onDragOver={e => { e.preventDefault(); dragOver(i); }}
              onDrop={e => e.preventDefault()}
              style={{ opacity: dragIdx === i ? 0.4 : 1 }}>
              {/* 핸들: 이걸 클릭하면 행 선택, ↑↓ 키로 이동 */}
              <td ref={el => { handleRefs.current[i] = el; }}
                style={{ ...cellS, textAlign: 'center', cursor: 'grab', color: focusedIdx === i ? 'var(--primary)' : 'var(--text-muted)', userSelect: 'none', width: 20 }}
                tabIndex={0}
                draggable
                onDragStart={e => { setDragIdx(i); e.dataTransfer.effectAllowed = 'move'; }}
                onDragEnd={dragEnd}
                onClick={() => setFocusedIdx(i)}
                onKeyDown={e => {
                  if (e.key === 'ArrowUp'   && i > 0)             { e.preventDefault(); reorder(i, i - 1); setFocusedIdx(i - 1); }
                  if (e.key === 'ArrowDown' && i < rows.length - 1) { e.preventDefault(); reorder(i, i + 1); setFocusedIdx(i + 1); }
                }}>
                ⠿
              </td>
              <td style={cellS}>
                <input value={r.role} onChange={e => change(i, 'role', e.target.value)} onBlur={onBlur} placeholder="직책"
                  style={{ ...inputS(fontSize), width: 110, fontWeight: 600 }} />
              </td>
              <td style={cellS}>
                <input value={r.name} onChange={e => change(i, 'name', e.target.value)} onBlur={onBlur} placeholder="성함"
                  style={{ ...inputS(fontSize), width: 90, textAlign: 'center' }} />
              </td>
              <td style={{ ...cellS, textAlign: 'center' }}>
                <button type="button" title="삭제" onClick={() => remove(i)}
                  style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#9aa3b2', fontSize: fontSize + 2, fontFamily: 'inherit', lineHeight: 1 }}>×</button>
              </td>
            </tr>
          ))}
          <tr>
            <td style={cellS} colSpan={4}>
              <button type="button" onClick={() => setRows(p => [...p, { role: '', name: '' }])}
                style={{ width: '100%', padding: '4px 10px', cursor: 'pointer', border: '1px dashed var(--border)', borderRadius: 6, background: 'var(--surface)', color: 'var(--text-muted)', fontFamily: 'inherit', fontSize: fontSize - 1 }}>
                + 직책 추가
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
};

export default StaffRosterEditor;
