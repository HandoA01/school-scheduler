import React from 'react';
import type { Student } from '../../types';
import type { ColDef } from '../../constants/student';

interface Props {
  displayData: Student[];
  activeCols: ColDef[];
  editMode: boolean;
  onCellChange: (id: string, key: string, value: string) => void;
  onDeleteRow: (id: string) => void;
  onRowClick: (student: Student) => void;
}

const thBase: React.CSSProperties = {
  padding: '5px 4px', background: '#EBF2FF', color: '#0C447C',
  border: '0.5px solid #b5d4f4', textAlign: 'center', fontWeight: 500,
  fontSize: 11, whiteSpace: 'pre-line', verticalAlign: 'middle',
};
const thGreen: React.CSSProperties = {
  ...thBase, background: '#dcfce7', color: '#166534',
};
const tdBase: React.CSSProperties = {
  padding: '4px 3px', border: '0.5px solid var(--border)',
  textAlign: 'center', fontSize: 11, color: 'var(--text)',
  verticalAlign: 'middle',
};

function renderCell(
  student: Student,
  key: string,
  editMode: boolean,
  onChange: (k: string, v: string) => void,
  onRowClick: () => void
) {
  const val = (student as any)[key];

  if (typeof val === 'boolean') {
    return (
      <span style={{ color: '#2A6EF0', fontWeight: 600, fontSize: 14, userSelect: 'none' }}>
        {val ? 'O' : ''}
      </span>
    );
  }

  if (editMode) {
    return (
      <input
        value={val ?? ''}
        onChange={e => onChange(key, e.target.value)}
        onClick={e => e.stopPropagation()}
        style={{ width: '100%', border: 'none', background: '#fffde7',
          textAlign: 'center', fontSize: 11, color: 'var(--text)', padding: '1px 2px',
          minWidth: 30 }}
      />
    );
  }

  // 이름은 링크처럼
  if (key === 'name') {
    return (
      <span onClick={e => { e.stopPropagation(); onRowClick(); }}
        style={{ color: '#2A6EF0', cursor: 'pointer', textDecoration: 'underline', whiteSpace: 'nowrap' }}>
        {val}
      </span>
    );
  }

  return val ?? '';
}

export default function StudentTable({ displayData, activeCols, editMode, onCellChange, onDeleteRow, onRowClick }: Props) {
  // 컬럼 그룹 계산
  const welfareGroup = activeCols.filter(c => c.group === '교육복지');
  const riskGroup    = activeCols.filter(c => c.group === '위기군');
  const normalCols   = activeCols.filter(c => !c.group);

  // 전체 colspan 계산 (그룹 헤더 row 1)
  const headerRow1: { label: string; span: number; style: React.CSSProperties }[] = [];
  let i = 0;
  while (i < activeCols.length) {
    const c = activeCols[i];
    if (!c.group) {
      headerRow1.push({ label: c.label, span: 1, style: { ...thBase, verticalAlign: 'middle' } });
      i++;
    } else {
      const group = c.group;
      const cols = activeCols.slice(i).filter(x => x.group === group);
      headerRow1.push({
        label: group === '교육복지' ? '교육복지 대상유형' : '학습 정서 행동 위기군',
        span: cols.length,
        style: group === '교육복지' ? thBase : thGreen,
      });
      i += cols.length;
    }
  }

  return (
    <div id="student-print-area" style={{ overflowX: 'auto' }}>
      <table style={{ borderCollapse: 'collapse', fontSize: 11, width: '100%' }}>
        <thead>
          {/* 1행: 그룹 헤더 */}
          <tr>
            {editMode && <th rowSpan={2} style={{ ...thBase, width: 28 }}>삭제</th>}
            {headerRow1.map((h, idx) => (
              <th key={idx} colSpan={h.span} rowSpan={h.span === 1 && !activeCols.find(c => c.label === h.label && c.group) ? 2 : 1}
                style={{ ...h.style, verticalAlign: 'middle' }}>
                {h.label}
              </th>
            ))}
          </tr>
          {/* 2행: 그룹 내 세부 컬럼 */}
          <tr>
            {activeCols.filter(c => c.group).map(c => (
              <th key={c.key} style={c.group === '교육복지' ? thBase : thGreen}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {displayData.length === 0 ? (
            <tr>
              <td colSpan={activeCols.length + (editMode ? 1 : 0)}
                style={{ ...tdBase, padding: 20, color: 'var(--text-muted)' }}>
                등록된 학생이 없습니다.
              </td>
            </tr>
          ) : (
            displayData.map(s => (
              <tr key={s.id}
                style={{ background: editMode ? '#fffde7' : undefined, cursor: 'pointer' }}
                onClick={() => !editMode && onRowClick(s)}>
                {editMode && (
                  <td style={tdBase}>
                    <button onClick={e => { e.stopPropagation(); onDeleteRow(s.id); }}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#E24B4A', fontSize: 13 }}>
                      ✕
                    </button>
                  </td>
                )}
                {activeCols.map(c => {
                  const cellVal = (s as any)[c.key];
                  const isBoolEdit = editMode && typeof cellVal === 'boolean';
                  return (
                    <td
                      key={c.key}
                      style={{ ...tdBase, cursor: isBoolEdit ? 'pointer' : undefined }}
                      onClick={isBoolEdit
                        ? e => { e.stopPropagation(); onCellChange(s.id, c.key, cellVal ? 'false' : 'true'); }
                        : undefined}
                    >
                      {renderCell(s, c.key, editMode, (k, v) => onCellChange(s.id, k, v), () => onRowClick(s))}
                    </td>
                  );
                })}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}