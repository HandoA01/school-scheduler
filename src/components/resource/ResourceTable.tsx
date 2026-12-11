import React from 'react';
import { TitleBar } from '../ui/TitleMark';
import { RESOURCE_CATEGORIES, formatAmount, serviceCategoriesOf, type ResourceRecord } from '../../constants/resource';
import { Tooltip } from '../../pages/studentDetail/common';
import { useListKeys } from '../../pages/bright/common';
import ToggleSwitch from '../ui/ToggleSwitch';
import ActionButton from '../ui/ActionButton';

const ROW_H = 40;

const th: React.CSSProperties = {
  padding: '5px 4px', background: 'var(--surface-th)', border: '1px solid var(--border)',
  fontSize: 10, color: 'var(--text-muted)', fontWeight: 500, textAlign: 'center', whiteSpace: 'pre-line',
};
const td: React.CSSProperties = {
  border: '1px solid var(--border)', fontSize: 10, textAlign: 'center', color: 'var(--text)', padding: '0 6px',
};
const cellBox = (h: number): React.CSSProperties => ({
  height: h, display: 'flex', alignItems: 'center', justifyContent: 'center',
  overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis',
});

const LINK_STATUS_STYLE: Record<string, { bg: string; color: string }> = {
  '심사중': { bg: 'var(--tone-info-bg, var(--gray-100))', color: 'var(--tone-info-fg, var(--text-muted))' },
  '선정':   { bg: 'var(--tone-success-bg, #e6f4ea)', color: 'var(--tone-success-fg, #1d6f42)' },
  '탈락':   { bg: 'var(--tone-danger-bg, #fef2f2)', color: 'var(--tone-danger-fg, var(--danger))' },
};

interface Props {
  rows: ResourceRecord[];
  onRowClick: (row: ResourceRecord) => void;
  onTogglePerformance: (id: string, next: boolean) => void;
  onAddClick: () => void;
  selectMode: boolean;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onStartSelectMode: () => void;
  onCancelSelectMode: () => void;
  onConfirmDelete: () => void;
  keysEnabled?: boolean; // ↑↓·Enter (창이 열려 있으면 끈다)
}

const ResourceTable: React.FC<Props> = ({
  rows, onRowClick, onTogglePerformance, onAddClick,
  selectMode, selectedIds, onToggleSelect, onStartSelectMode, onCancelSelectMode, onConfirmDelete, keysEnabled = true,
}) => {
  // ↑↓로 줄을 옮기고 Enter로 그 연계를 연다 (컬러 모드와 같은 키)
  const cursorId = useListKeys(rows.map(r => r.id), undefined, id => { const r = rows.find(x => x.id === id); if (r) onRowClick(r); },
    { enabled: keysEnabled && !selectMode, pageSize: Math.max(1, rows.length), onPage: () => {} });
  const catLabel = (id: string) => RESOURCE_CATEGORIES.find(c => c.id === id)?.label ?? id;

  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 10px)', boxShadow: 'var(--shadow-card, none)', padding: '12px 14px 16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <TitleBar>대상 학생 및 연계내용</TitleBar>
        </div>
        {selectMode ? (
          <div style={{ display: 'flex', gap: 8 }}>
            <ActionButton variant="secondary" onClick={onCancelSelectMode}>취소</ActionButton>
            <ActionButton variant="danger" onClick={onConfirmDelete} disabled={selectedIds.size === 0}>
              선택 삭제{selectedIds.size > 0 ? ` (${selectedIds.size})` : ''}
            </ActionButton>
          </div>
        ) : (
          <div style={{ display: 'flex', gap: 8 }}>
            <span data-tour="resource-add" style={{ display: 'inline-flex' }}><ActionButton variant="primary" onClick={onAddClick}>추가</ActionButton></span>
            <ActionButton variant="secondary" onClick={onStartSelectMode}>삭제</ActionButton>
          </div>
        )}
      </div>
      <div style={{ overflow: 'auto', maxHeight: '62vh' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
        <colgroup>
          {selectMode && <col style={{ width: 32 }} />}
          <col style={{ width: 84 }} />
          <col style={{ width: 40 }} /><col style={{ width: 36 }} /><col style={{ width: 60 }} /><col style={{ width: 70 }} />
          <col style={{ width: 50 }} /><col style={{ width: 90 }} />
          <col style={{ width: 160 }} />
          <col style={{ width: 60 }} /><col style={{ width: 100 }} /><col style={{ width: 110 }} />
          <col style={{ width: 90 }} />
        </colgroup>
        <thead style={{ position: 'sticky', top: 0, zIndex: 5 }}>
          <tr>
            {selectMode && <th rowSpan={2} style={th} />}
            <th rowSpan={2} style={th}>신청일</th>
            <th colSpan={4} style={th}>학생정보</th>
            <th rowSpan={2} style={th}>구분</th>
            <th rowSpan={2} style={th}>서비스구분</th>
            <th rowSpan={2} style={th}>{'기관명\n연계내용'}</th>
            <th colSpan={3} style={th}>지원내용</th>
            <th rowSpan={2} style={th}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                실적적용
                <Tooltip placement="top-left" text="한 개 사업에 여러명이 신청하여 선정되었을 때 사용. 5명 선정되더라도 실적은 1로 카운팅. 그래서 1명은 실적적용 '예', 4명은 '아니요'로 표시" />
              </span>
            </th>
          </tr>
          <tr>
            <th style={th}>학년</th><th style={th}>반</th><th style={th}>이름</th><th style={th}>가구자격</th>
            <th style={th}>연계여부</th><th style={th}>{'금액\n(환산금액)'}</th><th style={th}>비고</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={12 + (selectMode ? 1 : 0)} style={{ ...td, padding: '20px 0', color: 'var(--text-muted)' }}>등록된 자원연계가 없습니다.</td></tr>
          ) : (
            rows.map(row => {
              const statusStyle = LINK_STATUS_STYLE[row.linked];
              return (
                <tr key={row.id} data-active={cursorId === row.id || undefined} onClick={() => selectMode ? onToggleSelect(row.id) : onRowClick(row)} style={{ height: ROW_H, cursor: 'pointer', outline: cursorId === row.id ? '2px solid var(--primary)' : undefined, outlineOffset: -2 }}>
                  {selectMode && (
                    <td style={td} onClick={e => e.stopPropagation()}>
                      <div style={cellBox(ROW_H)}>
                        <input type="checkbox" checked={selectedIds.has(row.id)} onChange={() => onToggleSelect(row.id)} style={{ accentColor: 'var(--primary)' }} />
                      </div>
                    </td>
                  )}
                  <td style={td}><div style={cellBox(ROW_H)}>{row.appliedDate}</div></td>
                  <td style={td}><div style={cellBox(ROW_H)}>{row.grade}</div></td>
                  <td style={td}><div style={cellBox(ROW_H)}>{row.cls}</div></td>
                  <td style={td}><div style={cellBox(ROW_H)}>{row.name}</div></td>
                  <td style={td}><div style={cellBox(ROW_H)}>{row.householdQual}</div></td>
                  <td style={td}><div style={cellBox(ROW_H)}>{catLabel(row.categoryId)}</div></td>
                  <td style={td}><div style={cellBox(ROW_H)}>{serviceCategoriesOf(row).join(', ')}</div></td>
                  <td style={{ ...td, textAlign: 'left' }}>
                    <div style={{ height: ROW_H, display: 'flex', flexDirection: 'column', justifyContent: 'center', overflow: 'hidden', padding: '2px 4px 2px 10px' }}>
                      <span style={{ fontSize: 9, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{row.orgName}</span>
                      <span style={{ fontSize: 10, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={row.content}>{row.content}</span>
                    </div>
                  </td>
                  <td style={td}>
                    <div style={cellBox(ROW_H)}>
                      {row.linked && statusStyle && (
                        <span style={{ padding: '2px 8px', borderRadius: 10, fontSize: 9, fontWeight: 700, background: statusStyle.bg, color: statusStyle.color }}>
                          {row.linked}
                        </span>
                      )}
                    </div>
                  </td>
                  <td style={td}><div style={cellBox(ROW_H)}>{row.categoryId === 'cat-network' ? '-' : formatAmount(row.amount)}</div></td>
                  <td style={td}><div style={cellBox(ROW_H)}>{row.note}</div></td>
                  <td style={td} onClick={e => e.stopPropagation()}>
                    <div style={cellBox(ROW_H)}>
                      <ToggleSwitch checked={row.countsForPerformance} onChange={v => onTogglePerformance(row.id, v)} />
                    </div>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
      </div>
    </div>
  );
};

export default ResourceTable;
