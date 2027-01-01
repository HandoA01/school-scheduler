import React, { useState, useMemo, useRef, useLayoutEffect } from 'react';
import { ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react';
import type { Student } from '../../types';
import type { ColDef } from '../../constants/student';
import { MANAGE_TYPE_OPTIONS } from '../../constants/student';
import { computeHouseholdQualLabel } from '../../lib/householdQual';
import Select from '../ui/Select';
import { useListKeys } from '../../pages/bright/common';

// lib/householdQual.ts의 computeHouseholdQualLabel이 인식하는 키워드와 맞춰뒀다 -
// 여기서 고른 값 그대로 저장돼야 표시 라벨도 같은 값으로 계산된다.
const HOUSEHOLD_QUAL_EDIT_OPTIONS = ['생계', '의료', '주거', '교육', '한부모', '차상위', '중위소득', '학교장', '일반'];

type SortKey = 'grade' | 'cls' | 'num' | 'name';
const SORTABLE_KEYS = new Set<string>(['grade', 'cls', 'num', 'name']);
// 학년~중위소득까지의 "학생 식별" 열만 눌러서 학생세부정보로 이동, 그 뒤 교육복지/위기군 등은 이동 안 함
const NAV_KEYS = new Set<string>(['seq', 'grade', 'cls', 'name', 'gender', 'manageType', 'householdQual', 'incomeRatio']);

interface Props {
  displayData: Student[];
  activeCols: ColDef[];
  editMode: boolean;
  onCellChange: (id: string, key: string, value: string) => void;
  deleteMode: boolean;
  selectedForDelete: Set<string>;
  onToggleSelectForDelete: (id: string) => void;
  onRowClick: (student: Student) => void;
  sortKey: SortKey | null;
  sortDir: 'asc' | 'desc';
  onSort: (key: SortKey) => void;
  keysEnabled?: boolean; // ↑↓·Enter (창이 열려 있으면 끈다)
}

const thBase: React.CSSProperties = {
  padding: '5px 4px', background: 'var(--surface-th)', color: 'var(--text-muted)',
  border: '1px solid var(--border)', textAlign: 'center', fontWeight: 500,
  fontSize: 10, whiteSpace: 'pre-line', verticalAlign: 'middle',
};
const COL_WIDTHS: Record<string, number> = {
  seq: 46, grade: 52, cls: 48, num: 56, name: 76, gender: 52,
  manageType: 84, householdQual: 92, incomeRatio: 82,
  siblings: 110, scholarship: 70, programCount: 82,
  afterSchool: 76, homeVisit: 78, summary: 200,
};
const DEFAULT_COL_WIDTH = 84;
const GROUP_COL_WIDTH = 34;

const tdBase: React.CSSProperties = {
  padding: '4px 3px', border: '1px solid var(--border)',
  textAlign: 'center', fontSize: 10, color: 'var(--text)',
  verticalAlign: 'middle',
};

const thVertical: React.CSSProperties = {
  ...thBase,
  writingMode: 'vertical-rl' as const,
  textOrientation: 'mixed' as const,
  padding: '8px 2px',
  whiteSpace: 'nowrap',
};
// whiteSpace: 'pre-line'(thBase)이라 \n에서 항상 그 자리로 줄바꿈된다.
// 확대(Ctrl +)해서 칸이 좁아져도 브라우저가 아무 데서나 끊지 않고 여기서 정해둔 지점으로 끊긴다.
const GROUP_META: Record<string, { label: string; th: React.CSSProperties; thVertical: React.CSSProperties }> = {
  '수급자':     { label: '수급자',               th: thBase, thVertical },
  '유형별현황': { label: '유형별 현황(중복체크)', th: thBase, thVertical },
  '위기군':     { label: '학습 위기군',           th: thBase, thVertical },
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
  deleteMode: boolean,
  onChange: (k: string, v: string) => void,
  onRowClick: () => void
) {
  const val = (student as any)[key];

  if (typeof val === 'boolean') {
    return (
      <span style={{ color: 'var(--text)', fontSize: 13, userSelect: 'none' }}>
        {val ? 'O' : ''}
      </span>
    );
  }

  if (editMode && key === 'householdQual') {
    return (
      <span onClick={e => e.stopPropagation()} style={{ display: 'block' }}>
        <Select variant="sm" value={HOUSEHOLD_QUAL_EDIT_OPTIONS.includes(val) ? val : ''} onChange={v => onChange(key, v)}
          style={{ border: 'none', background: 'var(--primary-tint)' }}
          options={[{ value: '', label: '선택' }, ...HOUSEHOLD_QUAL_EDIT_OPTIONS.map(o => ({ value: o as string, label: o }))]} />
      </span>
    );
  }

  if (editMode) {
    return (
      <input
        value={val ?? ''}
        onChange={e => onChange(key, e.target.value)}
        onClick={e => e.stopPropagation()}
        style={{ width: '100%', border: 'none', background: 'var(--primary-tint)',
          textAlign: 'center', fontSize: 10, color: 'var(--text)', padding: '1px 2px',
          minWidth: 30 }}
      />
    );
  }

  if (key === 'name') {
    return deleteMode ? (
      <span style={{ color: 'var(--text)', whiteSpace: 'nowrap' }}>{val}</span>
    ) : (
      <span data-tour="student-name" onClick={e => { e.stopPropagation(); onRowClick(); }}
        style={{ color: 'var(--text)', whiteSpace: 'nowrap' }}>
        {val}
      </span>
    );
  }

  // 가구자격은 생계/의료 등 체크박스에서 자동으로 판정한 값을 보여준다 (직접 입력한 문구가 아니라
  // "생계가 체크되어 있으면 생계로 표시" 규칙을 학생목록/통계 어디서나 동일하게 적용하기 위함)
  if (key === 'householdQual') {
    return computeHouseholdQualLabel(student) || '—';
  }

  if (key === 'manageType') {
    const mt = (val ?? '') as string;
    const matched = MANAGE_TYPE_OPTIONS.filter(opt => opt.match(mt));
    if (matched.length === 0) return mt || '—';
    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3, justifyContent: 'center' }}>
        {matched.map(opt => (
          <span key={opt.key} title={opt.label} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '1px 6px', borderRadius: 4, fontSize: 9, fontWeight: 800, color: opt.filterColor, background: opt.filterBg, whiteSpace: 'nowrap' }}>
            {opt.badge}
          </span>
        ))}
      </div>
    );
  }

  return val ?? '';
}

export default function StudentTable({ displayData, activeCols, editMode, onCellChange, deleteMode, selectedForDelete, onToggleSelectForDelete, onRowClick, sortKey, sortDir, onSort, keysEnabled = true }: Props) {
  // ↑↓로 줄을 옮기고 Enter로 그 학생을 연다 (컬러 모드와 같은 키)
  const cursorId = useListKeys(displayData.map(s => s.id), undefined, id => { const s = displayData.find(x => x.id === id); if (s) onRowClick(s); },
    { enabled: keysEnabled && !editMode && !deleteMode, pageSize: Math.max(1, displayData.length), onPage: () => {} });
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  // sticky thead는 rowSpan 헤더와 조합될 때 스크롤 중 잔상이 남는 크로미움
  // 버그를 계속 만들어서, 아예 헤더 table과 본문 table을 분리했다 — 헤더는
  // 스크롤 컨테이너 밖에 고정으로 두고, 본문만 스크롤한다. 두 table의 열
  // 너비를 맞추려면 세로 스크롤바 폭만큼 헤더 쪽에 여백을 줘야 한다.
  const bodyScrollRef = useRef<HTMLDivElement>(null);
  const [scrollbarW, setScrollbarW] = useState(0);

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

  useLayoutEffect(() => {
    const el = bodyScrollRef.current;
    if (el) setScrollbarW(el.offsetWidth - el.clientWidth);
  }, [displayData.length]);

  // COL_WIDTHS의 px값을 비율로 환산해서 %로 씀 — 표가 항상 화면 가로폭을 꽉 채우도록
  // (지정한 px 합이 화면보다 좁아도 남는 공간 없이 각 열이 비율대로 늘어남)
  const colPx = (c: ColDef) => c.group ? GROUP_COL_WIDTH : (COL_WIDTHS[c.key] ?? DEFAULT_COL_WIDTH);
  const totalPx = (deleteMode ? 28 : 0) + activeCols.reduce((sum, c) => sum + colPx(c), 0);
  const colPct = (px: number) => `${(px / totalPx * 100).toFixed(3)}%`;

  const colgroupEl = (
    <colgroup>
      {deleteMode && <col style={{ width: colPct(28) }} />}
      {activeCols.map(c => (
        <col key={c.key} style={{ width: colPct(colPx(c)) }} />
      ))}
    </colgroup>
  );

  return (
    <div id="student-print-area">
      <div style={{ overflow: 'hidden', paddingRight: scrollbarW }}>
        <table style={{ borderCollapse: 'separate', borderSpacing: 0, fontSize: 10, tableLayout: 'fixed', width: '100%' }}>
          {colgroupEl}
          <thead>
            <tr>
              {deleteMode && <th rowSpan={2} style={thBase} />}
              {headerRow1.map(h => {
                const sortable = SORTABLE_KEYS.has(h.key);
                const active = sortable && sortKey === h.key;
                return (
                  <th key={h.key} colSpan={h.span} rowSpan={h.span === 1 ? 2 : 1}
                    onClick={sortable ? () => onSort(h.key as SortKey) : undefined}
                    style={{ ...h.style, verticalAlign: 'middle', cursor: sortable ? 'pointer' : undefined, userSelect: sortable ? 'none' : undefined }}>
                    <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
                      {h.label}
                      {sortable && (
                        active
                          ? (sortDir === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />)
                          : <ChevronsUpDown size={12} style={{ opacity: 0.4 }} />
                      )}
                    </span>
                  </th>
                );
              })}
            </tr>
            <tr>
              {activeCols.filter(c => c.group).map(c => (
                <th key={c.key} style={GROUP_META[c.group!].thVertical}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
        </table>
      </div>
      <div id="student-table-body-scroll" ref={bodyScrollRef} style={{ overflow: 'auto', maxHeight: '81vh' }}>
      <table key={tableKey} style={{ borderCollapse: 'separate', borderSpacing: 0, fontSize: 10, tableLayout: 'fixed', width: '100%' }}>
        {colgroupEl}
        <tbody>
          {displayData.length === 0 ? (
            <tr>
              <td colSpan={activeCols.length + (deleteMode ? 1 : 0)}
                style={{ ...tdBase, padding: 20, color: 'var(--text-muted)' }}>
                등록된 학생이 없습니다.
              </td>
            </tr>
          ) : (
            displayData.map((s, idx) => (
              <tr key={s.id} data-active={cursorId === s.id || undefined}
                onClick={deleteMode ? () => onToggleSelectForDelete(s.id) : undefined}
                style={{ background: deleteMode && selectedForDelete.has(s.id) ? 'var(--accent-light)' : 'var(--surface)', cursor: deleteMode ? 'pointer' : undefined,
                  outline: cursorId === s.id ? '2px solid var(--primary)' : undefined, outlineOffset: -2 }}>
                {deleteMode && (
                  <td style={tdBase}>
                    <input type="checkbox" checked={selectedForDelete.has(s.id)} onChange={() => onToggleSelectForDelete(s.id)}
                      onClick={e => e.stopPropagation()} style={{ accentColor: 'var(--primary)' }} />
                  </td>
                )}
                {activeCols.map(c => {
                  const navigable = !editMode && !deleteMode && NAV_KEYS.has(c.key);

                  // 순번은 학생 데이터가 아니라 화면에 표시된 순서 그대로 매기는 값
                  if (c.key === 'seq') {
                    return <td key={c.key} style={{ ...tdBase, background: 'var(--surface-th)', fontWeight: 700, cursor: navigable ? 'pointer' : undefined }} onClick={navigable ? () => onRowClick(s) : undefined}>{idx + 1}</td>;
                  }

                  const cellVal = (s as any)[c.key];
                  const isBoolEdit = editMode && typeof cellVal === 'boolean';

                  // 동명이인 이름 셀 특별 처리
                  if (c.key === 'name' && !editMode && !deleteMode && duplicateNames.has(s.name)) {
                    return (
                      <td key={c.key} style={{ ...tdBase, cursor: 'pointer' }} onClick={() => onRowClick(s)}>
                        <div style={{ position: 'relative', display: 'inline-block' }}
                          onMouseEnter={() => setHoveredId(s.id)}
                          onMouseLeave={() => setHoveredId(null)}>
                          <span
                            onClick={e => { e.stopPropagation(); onRowClick(s); }}
                            style={{ color: 'var(--primary)', cursor: 'pointer', textDecoration: 'underline', whiteSpace: 'nowrap' }}>
                            {s.name}
                          </span>
                          {hoveredId === s.id && (
                            <div style={{
                              position: 'absolute', left: '50%', transform: 'translateX(-50%)',
                              top: '110%', zIndex: 200, background: 'var(--surface)',
                              border: '1px solid #ccc', borderRadius: 6,
                              padding: '8px 14px', whiteSpace: 'nowrap',
                              fontSize: 11, lineHeight: 1.7,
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
                      style={{ ...tdBase, cursor: isBoolEdit || navigable ? 'pointer' : undefined }}
                      onClick={isBoolEdit
                        ? e => { e.stopPropagation(); onCellChange(s.id, c.key, cellVal ? 'false' : 'true'); }
                        : navigable ? () => onRowClick(s) : undefined}
                    >
                      {renderCell(s, c.key, editMode, deleteMode, (k, v) => onCellChange(s.id, k, v), () => onRowClick(s))}
                    </td>
                  );
                })}
              </tr>
            ))
          )}
        </tbody>
      </table>
      </div>
    </div>
  );
}
