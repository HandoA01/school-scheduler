import React, { useState, useMemo } from 'react';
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
const thAmber: React.CSSProperties = {
  ...thBase, background: '#fef3c7', color: '#92400e',
};
const COL_WIDTHS: Record<string, number> = {
  grade: 48, cls: 44, num: 52, name: 68, gender: 48,
  manageType: 74, householdQual: 82, incomeRatio: 74,
  siblings: 88, scholarship: 66, programCount: 74,
  afterSchool: 66, homeVisit: 68, summary: 170,
};
const DEFAULT_COL_WIDTH = 74;

const tdBase: React.CSSProperties = {
  padding: '4px 3px', border: '0.5px solid var(--border)',
  textAlign: 'center', fontSize: 11, color: 'var(--text)',
  verticalAlign: 'middle',
};

const thVertical: React.CSSProperties = {
  ...thBase,
  writingMode: 'vertical-rl' as const,
  textOrientation: 'mixed' as const,
  padding: '8px 2px',
  whiteSpace: 'nowrap',
};
const thGreenVertical: React.CSSProperties = {
  ...thGreen,
  writingMode: 'vertical-rl' as const,
  textOrientation: 'mixed' as const,
  padding: '8px 2px',
  whiteSpace: 'nowrap',
};
const thAmberVertical: React.CSSProperties = {
  ...thAmber,
  writingMode: 'vertical-rl' as const,
  textOrientation: 'mixed' as const,
  padding: '8px 2px',
  whiteSpace: 'nowrap',
};

const GROUP_META: Record<string, { label: string; th: React.CSSProperties; thVertical: React.CSSProperties }> = {
  '교육복지': { label: '교육복지 대상유형',     th: thBase,  thVertical },
  '위기군':   { label: '학습 정서 행동 위기군', th: thGreen, thVertical: thGreenVertical },
  '가정유형': { label: '가정유형(일반 포함)',   th: thAmber, thVertical: thAmberVertical },
};

function formatBirthDate(raw: string | undefined): string {
  if (!raw) return '생년월일 미입력';
  // YYYY-MM-DD 또는 YYYYMMDD 형식 처리
  const cleaned = raw.replace(/-/g, '');
  if (cleaned.length === 8) {
    return `${cleaned.slice(0, 4)}년 ${cleaned.slice(4, 6)}월 ${cleaned.slice(6, 8)}일`;
  }
  return raw;
}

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

  if (key === 'name') {
    return (
      <span onClick={e => { e.stopPropagation(); onRowClick(); }}
        style={{ color: '#4A5565', whiteSpace: 'nowrap' }}>
        {val}
      </span>
    );
  }

  return val ?? '';
}

export default function StudentTable({ displayData, activeCols, editMode, onCellChange, onDeleteRow, onRowClick }: Props) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const duplicateNames = useMemo(() => {
    const counts: Record<string, number> = {};
    displayData.forEach(s => { counts[s.name] = (counts[s.name] || 0) + 1; });
    return new Set(Object.entries(counts).filter(([, v]) => v > 1).map(([k]) => k));
  }, [displayData]);

  const headerRow1: { key: string; label: string; span: number; style: React.CSSProperties }[] = [];
  let i = 0;
  while (i < activeCols.length) {
    const c = activeCols[i];
    if (!c.group) {
      headerRow1.push({ key: c.key, label: c.label, span: 1, style: { ...thBase, verticalAlign: 'middle' } });
      i++;
    } else {
      const group = c.group;
      const cols = activeCols.slice(i).filter(x => x.group === group);
      const meta = GROUP_META[group];
      headerRow1.push({
        key: group,
        label: meta.label,
        span: cols.length,
        style: meta.th,
      });
      i += cols.length;
    }
  }

  const tableKey = activeCols.map(c => c.key).join(',');

  return (
    <div id="student-print-area" style={{ overflowX: 'auto' }}>
      <table key={tableKey} style={{ borderCollapse: 'collapse', fontSize: 11, tableLayout: 'fixed' }}>
        <colgroup>
          {editMode && <col style={{ width: 28 }} />}
          {activeCols.map(c => (
            <col key={c.key} style={{ width: c.group ? 26 : (COL_WIDTHS[c.key] ?? DEFAULT_COL_WIDTH) }} />
          ))}
        </colgroup>
        <thead style={{ position: 'sticky', top: 0, zIndex: 5 }}>
          <tr>
            {editMode && <th rowSpan={2} style={{ ...thBase, width: 28 }}>삭제</th>}
            {headerRow1.map(h => (
              <th key={h.key} colSpan={h.span} rowSpan={h.span === 1 ? 2 : 1}
                style={{ ...h.style, verticalAlign: 'middle' }}>
                {h.label}
              </th>
            ))}
          </tr>
          <tr>
            {activeCols.filter(c => c.group).map(c => (
              <th key={c.key} style={GROUP_META[c.group!].thVertical}>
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
                style={{ background: editMode ? '#fffde7' : '#f8f9fb', cursor: 'pointer' }}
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

                  // 동명이인 이름 셀 특별 처리
                  if (c.key === 'name' && !editMode && duplicateNames.has(s.name)) {
                    return (
                      <td key={c.key} style={tdBase}>
                        <div style={{ position: 'relative', display: 'inline-block' }}
                          onMouseEnter={() => setHoveredId(s.id)}
                          onMouseLeave={() => setHoveredId(null)}>
                          <span
                            onClick={e => { e.stopPropagation(); onRowClick(s); }}
                            style={{ color: '#2A6EF0', cursor: 'pointer', textDecoration: 'underline', whiteSpace: 'nowrap' }}>
                            {s.name}
                          </span>
                          {hoveredId === s.id && (
                            <div style={{
                              position: 'absolute', left: '50%', transform: 'translateX(-50%)',
                              top: '110%', zIndex: 200, background: '#fff',
                              border: '1px solid #ccc', borderRadius: 6,
                              padding: '8px 14px', whiteSpace: 'nowrap',
                              fontSize: 12, lineHeight: 1.7,
                              boxShadow: '0 2px 10px rgba(0,0,0,0.15)',
                            }}>
                              동명이인이 존재합니다.<br />
                              이 학생은 {formatBirthDate((s as any).birthDate)}생 입니다.
                            </div>
                          )}
                        </div>
                      </td>
                    );
                  }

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
