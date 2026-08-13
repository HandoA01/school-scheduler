import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import ActionButton from '../ActionButton';
import {
  RESOURCE_STATUS_OPTIONS, isRecentlyChanged,
  type RegionResourceCategory, type RegionResourceRecord, type RegionResourceStatus,
} from '../../constants/regionResource';

const th: React.CSSProperties = {
  padding: '6px 8px', background: '#F4F6FA', border: '1px solid #E7E7ED',
  fontSize: 13, color: 'var(--text-muted)', fontWeight: 700, textAlign: 'center', whiteSpace: 'pre-line',
};
const td: React.CSSProperties = {
  border: '1px solid #E7E7ED', fontSize: 13, textAlign: 'center', color: 'var(--text)', padding: '0 6px',
};
const ROW_H = 42;
// 데이터가 없어도 표 모양이 보이도록 최소 이만큼은 빈 행으로 채워둔다.
const MIN_VISIBLE_ROWS = 3;
const cellBox: React.CSSProperties = {
  height: ROW_H, display: 'flex', alignItems: 'center', justifyContent: 'center',
  overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis',
};
const editInputS: React.CSSProperties = {
  width: '100%', border: '1px solid #E7E7ED', borderRadius: 5, padding: '3px 5px',
  fontSize: 13, fontFamily: 'inherit', textAlign: 'center', outline: 'none',
};

// 로컬에서 타이핑하다가 포커스를 벗어날 때만 커밋한다 (Firestore 실시간 반영 중 매 keystroke 쓰기 방지)
const BlurTextInput: React.FC<{ value: string; onCommit: (v: string) => void; placeholder?: string; style?: React.CSSProperties }> = ({
  value, onCommit, placeholder, style,
}) => {
  const [local, setLocal] = useState(value);
  useEffect(() => { setLocal(value); }, [value]);
  return (
    <input
      value={local}
      placeholder={placeholder}
      style={{ ...editInputS, ...style }}
      onChange={e => setLocal(e.target.value)}
      onBlur={() => { if (local !== value) onCommit(local); }}
    />
  );
};

interface Props {
  rows: RegionResourceRecord[];
  categories: RegionResourceCategory[];
  editMode: boolean;
  onToggleEdit: () => void;
  onCellChange: (id: string, patch: Partial<RegionResourceRecord>) => void;
  onDeleteRow: (id: string) => void;
  onAddRow: () => void;
}

const RegionResourceTable: React.FC<Props> = ({ rows, categories, editMode, onToggleEdit, onCellChange, onDeleteRow, onAddRow }) => {
  const categoryLabel = (id: string) => categories.find(c => c.id === id)?.label ?? '';

  return (
    <div style={{ background: '#fff', border: '1px solid #E7E7ED', borderRadius: 10, padding: '12px 14px 16px', overflowX: 'auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 4, height: 18, background: '#2A6EF0', borderRadius: 2 }} />
          <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>대상 학생 및 연계내용</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {editMode && (
            <button onClick={onAddRow} style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '5px 12px', border: '0.5px solid var(--border)', borderRadius: 7, fontSize: 14, cursor: 'pointer', background: 'var(--surface-2)', color: 'var(--text)' }}>
              + 행 추가
            </button>
          )}
          <ActionButton variant={editMode ? 'primary' : 'secondary'} onClick={onToggleEdit}>{editMode ? '완료' : '수정'}</ActionButton>
        </div>
      </div>

      <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
        <colgroup>
          <col style={{ width: 44 }} /><col style={{ width: 70 }} /><col style={{ width: 150 }} />
          <col style={{ width: 100 }} /><col style={{ width: 220 }} /><col style={{ width: 74 }} />
          <col style={{ width: 90 }} /><col style={{ width: 110 }} />
          <col style={{ width: 90 }} /><col style={{ width: 74 }} /><col style={{ width: 90 }} /><col style={{ width: 74 }} />
          {editMode && <col style={{ width: 30 }} />}
        </colgroup>
        <thead>
          <tr>
            <th rowSpan={2} style={th}>순번</th>
            <th rowSpan={2} style={th}>시기</th>
            <th rowSpan={2} style={th}>{'기관명/\n사업명'}</th>
            <th rowSpan={2} style={th}>구분</th>
            <th rowSpan={2} style={th}>조건 및 지원내용</th>
            <th rowSpan={2} style={th}>운영여부</th>
            <th rowSpan={2} style={th}>{'최근\n확인일'}</th>
            <th rowSpan={2} style={th}>{'담당자/\n연락처'}</th>
            <th colSpan={4} style={th}>기록자</th>
            {editMode && <th rowSpan={2} style={th} />}
          </tr>
          <tr>
            <th style={th}>일자</th><th style={th}>{'최초\n입력자'}</th>
            <th style={th}>수정일자</th><th style={th}>{'최근\n수정자'}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => {
            const contentHighlight = isRecentlyChanged(row.contentUpdatedAt);
            const statusHighlight = isRecentlyChanged(row.statusUpdatedAt);
            const lastCheckedHighlight = isRecentlyChanged(row.lastCheckedDateUpdatedAt);
            return (
              <tr key={row.id} style={{ height: ROW_H }}>
                <td style={td}><div style={cellBox}>{i + 1}</div></td>
                <td style={td}>
                  <div style={cellBox}>
                    {editMode
                      ? <BlurTextInput value={row.period} onCommit={v => onCellChange(row.id, { period: v })} />
                      : row.period}
                  </div>
                </td>
                <td style={{ ...td, textAlign: 'left' }}>
                  {editMode ? (
                    <div style={{ height: ROW_H, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 3, padding: '4px 6px' }}>
                      <BlurTextInput value={row.orgName} onCommit={v => onCellChange(row.id, { orgName: v })} placeholder="기관명" style={{ fontSize: 11, textAlign: 'left' }} />
                      <BlurTextInput value={row.projectName} onCommit={v => onCellChange(row.id, { projectName: v })} placeholder="사업명" style={{ textAlign: 'left' }} />
                    </div>
                  ) : (
                    <div style={{ height: ROW_H, display: 'flex', flexDirection: 'column', justifyContent: 'center', overflow: 'hidden', padding: '2px 4px 2px 10px' }}>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{row.orgName}</span>
                      <span style={{ fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={row.projectName}>{row.projectName}</span>
                    </div>
                  )}
                </td>
                <td style={td}>
                  <div style={cellBox}>
                    {editMode ? (
                      <select value={row.categoryId} onChange={e => onCellChange(row.id, { categoryId: e.target.value })} style={{ ...editInputS, cursor: 'pointer' }}>
                        <option value="">선택</option>
                        {categories.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                      </select>
                    ) : categoryLabel(row.categoryId)}
                  </div>
                </td>
                <td style={{ ...td, textAlign: 'left' }}>
                  <div style={{ ...cellBox, justifyContent: 'flex-start', padding: '0 8px' }}>
                    {editMode ? (
                      <BlurTextInput value={row.content} onCommit={v => onCellChange(row.id, { content: v })} placeholder="조건 및 지원내용" style={{ textAlign: 'left' }} />
                    ) : (
                      <span style={{ color: contentHighlight ? '#D94F4F' : 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={row.content}>
                        {row.content}
                      </span>
                    )}
                  </div>
                </td>
                <td style={td}>
                  <div style={cellBox}>
                    {editMode ? (
                      <select value={row.status} onChange={e => onCellChange(row.id, { status: e.target.value as RegionResourceStatus })} style={{ ...editInputS, cursor: 'pointer' }}>
                        {RESOURCE_STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    ) : <span style={{ color: statusHighlight ? '#D94F4F' : 'var(--text)' }}>{row.status}</span>}
                  </div>
                </td>
                <td style={td}>
                  <div style={cellBox}>
                    {editMode
                      ? <BlurTextInput value={row.lastCheckedDate} onCommit={v => onCellChange(row.id, { lastCheckedDate: v })} placeholder="YYYY-MM-DD" />
                      : <span style={{ color: lastCheckedHighlight ? '#D94F4F' : 'var(--text)' }}>{row.lastCheckedDate}</span>}
                  </div>
                </td>
                <td style={td}>
                  {editMode ? (
                    <div style={{ height: ROW_H, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 3, padding: '4px 6px' }}>
                      <BlurTextInput value={row.managerName} onCommit={v => onCellChange(row.id, { managerName: v })} placeholder="담당자" />
                      <BlurTextInput value={row.managerContact} onCommit={v => onCellChange(row.id, { managerContact: v })} placeholder="연락처" />
                    </div>
                  ) : (
                    <div style={{ height: ROW_H, display: 'flex', flexDirection: 'column', justifyContent: 'center', overflow: 'hidden' }}>
                      <span style={{ fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{row.managerName}</span>
                      <span style={{ fontSize: 12.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{row.managerContact}</span>
                    </div>
                  )}
                </td>
                <td style={td}><div style={cellBox}>{row.createdAt.slice(0, 10)}</div></td>
                <td style={td}><div style={cellBox}>{row.createdBy}</div></td>
                <td style={td}><div style={cellBox}>{row.updatedAt.slice(0, 10)}</div></td>
                <td style={td}><div style={cellBox}>{row.updatedBy}</div></td>
                {editMode && (
                  <td style={td}>
                    <div style={cellBox}>
                      <button onClick={() => onDeleteRow(row.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#E24B4A', display: 'flex' }}>
                        <X size={12} />
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
          {Array.from({ length: Math.max(0, MIN_VISIBLE_ROWS - rows.length) }, (_, i) => (
            <tr key={`placeholder-${i}`} style={{ height: ROW_H, background: '#FAFBFC' }}>
              {Array.from({ length: editMode ? 13 : 12 }, (_, ci) => <td key={ci} style={td} />)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default RegionResourceTable;
