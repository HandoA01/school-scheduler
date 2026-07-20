import React, { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { Student } from '../../types';
import { RESOURCE_CATEGORIES, type ResourceRecord } from '../../constants/resource';
import ToggleSwitch from '../ToggleSwitch';
import ActionButton from '../ActionButton';

const ROW_H = 40;
const ROW_H_EDIT = 64;

const th: React.CSSProperties = {
  padding: '6px 8px', background: '#F4F6FA', border: '1px solid #E7E7ED',
  fontSize: 13, color: 'var(--text-muted)', fontWeight: 700, textAlign: 'center', whiteSpace: 'pre-line',
};
const td: React.CSSProperties = {
  border: '1px solid #E7E7ED', fontSize: 13, textAlign: 'center', color: 'var(--text)', padding: '0 6px',
};
const cellBox = (h: number): React.CSSProperties => ({
  height: h, display: 'flex', alignItems: 'center', justifyContent: 'center',
  overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis',
});
const editInputS: React.CSSProperties = {
  width: '100%', border: '1px solid #E7E7ED', borderRadius: 5, padding: '3px 5px',
  fontSize: 13, fontFamily: 'inherit', textAlign: 'center', outline: 'none',
};

interface Props {
  rows: ResourceRecord[];
  editMode: boolean;
  students: Student[];
  onCellChange: (id: string, patch: Partial<ResourceRecord>) => void;
  onTogglePerformance: (id: string, next: boolean) => void;
  onDeleteRow: (id: string) => void;
  onAddRow?: () => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
}

const StudentNameCell: React.FC<{
  row: ResourceRecord; students: Student[]; onSelect: (patch: Partial<ResourceRecord>) => void;
}> = ({ row, students, onSelect }) => {
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0, width: 130 });
  const inputRef = useRef<HTMLInputElement>(null);
  const results = useMemo(() => {
    if (!search.trim()) return [];
    return students.filter(s => s.name.includes(search)).slice(0, 6);
  }, [search, students]);

  const openDropdown = () => {
    setOpen(true);
    const rect = inputRef.current?.getBoundingClientRect();
    if (rect) setPos({ top: rect.bottom + 4, left: rect.left, width: Math.max(rect.width, 130) });
  };

  return (
    <div style={{ position: 'relative' }}>
      <input
        ref={inputRef}
        value={row.name || search}
        onChange={e => { setSearch(e.target.value); openDropdown(); onSelect({ name: e.target.value, studentId: '' }); }}
        onFocus={openDropdown}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder="이름 검색"
        style={editInputS}
      />
      {open && results.length > 0 && createPortal(
        <div style={{ position: 'fixed', top: pos.top, left: pos.left, width: pos.width, zIndex: 1000, background: '#fff', border: '1px solid #E7E7ED', borderRadius: 6, boxShadow: '0 4px 12px rgba(0,0,0,.1)' }}>
          {results.map(s => (
            <div key={s.id}
              onMouseDown={() => {
                onSelect({ studentId: s.id, name: s.name, grade: s.grade, cls: s.cls, householdQual: s.householdQual });
                setSearch(''); setOpen(false);
              }}
              style={{ padding: '5px 10px', fontSize: 13, cursor: 'pointer', textAlign: 'left' }}
              onMouseEnter={e => (e.currentTarget as HTMLDivElement).style.background = '#EBF2FF'}
              onMouseLeave={e => (e.currentTarget as HTMLDivElement).style.background = '#fff'}>
              {s.name} <span style={{ color: 'var(--text-muted)' }}>{s.grade}-{s.cls}</span>
            </div>
          ))}
        </div>,
        document.body
      )}
    </div>
  );
};

const ResourceTable: React.FC<Props> = ({ rows, editMode, students, onCellChange, onTogglePerformance, onDeleteRow, onAddRow, onStartEdit, onCancelEdit, onSaveEdit }) => {
  const catLabel = (id: string) => RESOURCE_CATEGORIES.find(c => c.id === id)?.label ?? id;
  const rowH = editMode ? ROW_H_EDIT : ROW_H;

  return (
    <div style={{ background: '#fff', border: '1px solid #E7E7ED', borderRadius: 10, padding: '12px 14px 16px', overflowX: 'auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 4, height: 18, background: '#2A6EF0', borderRadius: 2 }} />
          <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>대상 학생 및 연계내용</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {editMode && onAddRow && (
            <button onClick={onAddRow} style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '5px 12px', border: '0.5px solid var(--border)', borderRadius: 7, fontSize: 14, cursor: 'pointer', background: 'var(--surface-2)', color: 'var(--text)' }}>
              + 행 추가
            </button>
          )}
          {editMode ? (
            <>
              <ActionButton variant="secondary" onClick={onCancelEdit}>취소</ActionButton>
              <ActionButton variant="primary" onClick={onSaveEdit}>저장</ActionButton>
            </>
          ) : (
            <ActionButton variant="primary" onClick={onStartEdit}>수정</ActionButton>
          )}
        </div>
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
        <colgroup>
          <col style={{ width: 40 }} /><col style={{ width: 36 }} /><col style={{ width: 60 }} /><col style={{ width: 70 }} />
          <col style={{ width: 50 }} /><col style={{ width: 160 }} />
          <col style={{ width: 84 }} /><col style={{ width: 60 }} /><col style={{ width: 84 }} /><col style={{ width: 84 }} /><col style={{ width: 100 }} /><col style={{ width: 110 }} />
          <col style={{ width: 70 }} />
          {editMode && <col style={{ width: 30 }} />}
        </colgroup>
        <thead>
          <tr>
            <th colSpan={4} style={th}>학생정보</th>
            <th rowSpan={2} style={th}>구분</th>
            <th rowSpan={2} style={th}>{'기관명\n연계내용'}</th>
            <th colSpan={6} style={th}>지원내용</th>
            <th rowSpan={2} style={th}>실적적용</th>
            {editMode && <th rowSpan={2} style={th} />}
          </tr>
          <tr>
            <th style={th}>학년</th><th style={th}>반</th><th style={th}>이름</th><th style={th}>가구자격</th>
            <th style={th}>신청일</th><th style={th}>연계여부</th><th style={th}>연계시작</th>
            <th style={th}>연계종료</th><th style={th}>{'금액\n(환산금액)'}</th><th style={th}>비고</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(row => (
            <tr key={row.id} style={{ height: rowH }}>
              <td style={td}><div style={cellBox(rowH)}>{row.grade}</div></td>
              <td style={td}><div style={cellBox(rowH)}>{row.cls}</div></td>
              <td style={td}>
                <div style={cellBox(rowH)}>
                  {editMode
                    ? <StudentNameCell row={row} students={students} onSelect={patch => onCellChange(row.id, patch)} />
                    : row.name}
                </div>
              </td>
              <td style={td}><div style={cellBox(rowH)}>{row.householdQual}</div></td>
              <td style={td}>
                <div style={cellBox(rowH)}>
                  {editMode ? (
                    <select value={row.categoryId} onChange={e => onCellChange(row.id, { categoryId: e.target.value as ResourceRecord['categoryId'] })} style={{ ...editInputS, cursor: 'pointer' }}>
                      {RESOURCE_CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                    </select>
                  ) : catLabel(row.categoryId)}
                </div>
              </td>
              <td style={{ ...td, textAlign: 'left' }}>
                {editMode ? (
                  <div style={{ height: rowH, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 3, padding: '4px 0 4px 8px' }}>
                    <input value={row.orgName} onChange={e => onCellChange(row.id, { orgName: e.target.value })} placeholder="기관명" style={{ ...editInputS, fontSize: 12, textAlign: 'left' }} />
                    <input value={row.content} onChange={e => onCellChange(row.id, { content: e.target.value })} placeholder="연계내용" style={{ ...editInputS, textAlign: 'left' }} />
                  </div>
                ) : (
                  <div style={{ height: rowH, display: 'flex', flexDirection: 'column', justifyContent: 'center', overflow: 'hidden', padding: '2px 4px 2px 10px' }}>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{row.orgName}</span>
                    <span style={{ fontSize: 13, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={row.content}>{row.content}</span>
                  </div>
                )}
              </td>
              <td style={td}>
                <div style={cellBox(rowH)}>
                  {editMode
                    ? <input value={row.appliedDate} onChange={e => onCellChange(row.id, { appliedDate: e.target.value })} placeholder="YYYY.MM.DD" style={editInputS} />
                    : row.appliedDate}
                </div>
              </td>
              <td style={td}>
                <div style={cellBox(rowH)}>
                  {editMode ? (
                    <select value={row.linked} onChange={e => onCellChange(row.id, { linked: e.target.value as ResourceRecord['linked'] })} style={{ ...editInputS, cursor: 'pointer' }}>
                      <option value="">-</option><option value="O">O</option><option value="X">X</option>
                    </select>
                  ) : row.linked}
                </div>
              </td>
              {(['linkStart', 'linkEnd'] as const).map(key => (
                <td key={key} style={td}>
                  <div style={cellBox(rowH)}>
                    {editMode
                      ? <input value={row[key]} onChange={e => onCellChange(row.id, { [key]: e.target.value })} placeholder="YYYY.MM.DD" style={editInputS} />
                      : row[key]}
                  </div>
                </td>
              ))}
              <td style={td}>
                <div style={cellBox(rowH)}>
                  {row.categoryId === 'cat-network' ? '-' : editMode
                    ? <input value={row.amount} onChange={e => onCellChange(row.id, { amount: e.target.value })} placeholder="0" style={editInputS} />
                    : (row.amount ? Number(row.amount).toLocaleString() : '')}
                </div>
              </td>
              <td style={td}>
                <div style={cellBox(rowH)}>
                  {editMode
                    ? <input value={row.note} onChange={e => onCellChange(row.id, { note: e.target.value })} style={editInputS} />
                    : row.note}
                </div>
              </td>
              <td style={td}>
                <div style={cellBox(rowH)}>
                  <ToggleSwitch checked={row.countsForPerformance} onChange={v => onTogglePerformance(row.id, v)} />
                </div>
              </td>
              {editMode && (
                <td style={td}>
                  <div style={cellBox(rowH)}>
                    <button onClick={() => onDeleteRow(row.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#E24B4A', display: 'flex' }}>
                      <X size={12} />
                    </button>
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default ResourceTable;
