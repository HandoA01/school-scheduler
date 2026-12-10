import React, { useEffect, useState } from 'react';
import { TitleBar } from '../ui/TitleMark';
import ActionButton from '../ui/ActionButton';
import RegionResourceCategoryModal from './RegionResourceCategoryModal';
import { isRecentlyChanged, type RegionResourceRecord } from '../../constants/regionResource';
import { thStyle, tdStyle } from '../ui/Table';
import Badge from '../ui/Badge';
import { SERVICE_CATEGORY_CAT } from '../../constants/resource';

const thBase: React.CSSProperties = {
  padding: '6px 8px', background: 'var(--surface-th)', border: '1px solid var(--border)',
  fontSize: 10, color: 'var(--text-muted)', fontWeight: 700, textAlign: 'center', whiteSpace: 'pre-line',
};
const tdBase: React.CSSProperties = {
  border: '1px solid var(--border)', fontSize: 10, textAlign: 'center', color: 'var(--text)', padding: '0 6px',
};
const ROW_H = 42;
// 데이터가 없어도 표 모양이 보이도록 최소 이만큼은 빈 행으로 채워둔다.
const MIN_VISIBLE_ROWS = 3;
const cellBox: React.CSSProperties = {
  height: ROW_H, display: 'flex', alignItems: 'center', justifyContent: 'center',
  overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis',
};
const editInputS: React.CSSProperties = {
  width: '100%', border: '1px solid var(--border)', borderRadius: 5, padding: '3px 5px',
  fontSize: 10, fontFamily: 'inherit', textAlign: 'center', outline: 'none',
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
  subCategoryOptions: { label: string; items: string[]; description?: string }[];
  editMode: boolean;
  onToggleEdit: () => void;
  onCellChange: (id: string, patch: Partial<RegionResourceRecord>) => void;
  onAddRow: () => void;
  deleteMode: boolean;
  selectedForDelete: Set<string>;
  onStartDeleteMode: () => void;
  onCancelDeleteMode: () => void;
  onToggleSelectForDelete: (id: string) => void;
  onConfirmDelete: () => void;
  bright?: boolean; // 컬러 모드: 공용 목록 표(ui/Table) 모양, 글자 조금 크게
}

const RegionResourceTable: React.FC<Props> = ({
  rows, subCategoryOptions, editMode, onToggleEdit, onCellChange, onAddRow,
  deleteMode, selectedForDelete, onStartDeleteMode, onCancelDeleteMode, onToggleSelectForDelete, onConfirmDelete, bright,
}) => {
  const th = bright ? { ...thStyle, whiteSpace: 'pre-line' as const } : thBase;
  const td = bright ? { ...tdStyle, padding: '0 var(--sp-6)' } : tdBase;
  const fsMain = bright ? 'var(--fs-11)' : 10;
  const fsSub = bright ? 'var(--fs-10)' : 9;
  const [catModalRow, setCatModalRow] = useState<string | null>(null);
  const modalRow = rows.find(r => r.id === catModalRow);

  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 10px)', boxShadow: 'var(--shadow-card, none)', padding: '12px 14px 16px', overflowX: 'auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {bright
            ? <span style={{ fontSize: 'var(--fs-11)', color: 'var(--text)' }}>총 <b style={{ color: 'var(--primary)' }}>{rows.length}</b>건</span>
            : <TitleBar>대상 학생 및 연계내용</TitleBar>}
        </div>
        <div data-tour="region-pool-actions" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {editMode ? (
            <ActionButton variant="primary" onClick={onToggleEdit}>완료</ActionButton>
          ) : deleteMode ? (
            <>
              <ActionButton variant="secondary" onClick={onCancelDeleteMode}>취소</ActionButton>
              <ActionButton variant="danger" onClick={onConfirmDelete} disabled={selectedForDelete.size === 0}>
                선택 삭제{selectedForDelete.size > 0 ? ` (${selectedForDelete.size})` : ''}
              </ActionButton>
            </>
          ) : (
            <>
              <ActionButton variant="primary" onClick={onAddRow}>추가</ActionButton>
              <ActionButton variant="secondary" onClick={onToggleEdit}>수정</ActionButton>
              <ActionButton variant="secondary" onClick={onStartDeleteMode}>삭제</ActionButton>
            </>
          )}
        </div>
      </div>

      <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
        <colgroup>
          {deleteMode && <col style={{ width: 30 }} />}
          <col style={{ width: 44 }} /><col style={{ width: 70 }} />
          <col style={{ width: 90 }} /><col style={{ width: 100 }} />
          <col style={{ width: 140 }} />
          <col style={{ width: 408 }} />
          <col style={{ width: 60 }} /><col style={{ width: 60 }} />
          <col style={{ width: 110 }} />
          <col style={{ width: 84 }} /><col style={{ width: 84 }} />
        </colgroup>
        <thead>
          <tr>
            {deleteMode && <th rowSpan={2} style={th} />}
            <th rowSpan={2} style={th}>순번</th>
            <th rowSpan={2} style={th}>운영시기</th>
            <th colSpan={2} style={th}>구분</th>
            <th rowSpan={2} style={th}>{'기관명\n사업명'}</th>
            <th rowSpan={2} style={th}>조건 및 지원내용</th>
            <th colSpan={2} style={th}>소재지</th>
            <th rowSpan={2} style={th}>{'담당자/\n연락처'}</th>
            <th rowSpan={2} style={th}>{'기록일\n최초입력'}</th>
            <th rowSpan={2} style={th}>{'수정일자\n최근수정자'}</th>
          </tr>
          <tr>
            <th style={th}>대분류</th><th style={th}>중분류</th>
            <th style={th}>구</th><th style={th}>동</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => {
            const contentHighlight = isRecentlyChanged(row.contentUpdatedAt);
            return (
              <tr key={row.id}
                onClick={deleteMode ? () => onToggleSelectForDelete(row.id) : undefined}
                style={{ height: editMode ? undefined : ROW_H, background: deleteMode && selectedForDelete.has(row.id) ? 'var(--accent-light)' : undefined, cursor: deleteMode ? 'pointer' : undefined }}>
                {deleteMode && (
                  <td style={td} onClick={e => e.stopPropagation()}>
                    <div style={cellBox}>
                      <input type="checkbox" checked={selectedForDelete.has(row.id)} onChange={() => onToggleSelectForDelete(row.id)} style={{ accentColor: 'var(--primary)' }} />
                    </div>
                  </td>
                )}
                <td style={td}><div style={cellBox}>{i + 1}</div></td>
                <td style={td}>
                  <div style={cellBox}>
                    {editMode
                      ? <BlurTextInput value={row.period} onCommit={v => onCellChange(row.id, { period: v })} />
                      : row.period}
                  </div>
                </td>
                {editMode ? (
                  <td style={td} colSpan={2}>
                    <div style={cellBox}>
                      <button type="button" onClick={() => setCatModalRow(row.id)}
                        style={{ ...editInputS, cursor: 'pointer', background: 'var(--surface)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {row.majorCategory || row.subCategory ? `${row.majorCategory} / ${row.subCategory}` : '구분 선택'}
                      </button>
                    </div>
                  </td>
                ) : (
                  <>
                    <td style={td}><div style={cellBox}>{bright && row.majorCategory ? <Badge cat={SERVICE_CATEGORY_CAT[row.majorCategory]}>{row.majorCategory}</Badge> : row.majorCategory}</div></td>
                    <td style={td}><div style={cellBox}>{row.subCategory}</div></td>
                  </>
                )}
                {/* 자원연계 표처럼 기관명(위, 작게)과 사업명(아래)을 한 칸에 */}
                <td style={{ ...td, textAlign: 'left' }}>
                  {editMode ? (
                    <div style={{ minHeight: ROW_H, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 5, padding: '5px 0' }}>
                      <BlurTextInput value={row.orgName} onCommit={v => onCellChange(row.id, { orgName: v })} placeholder="기관명" />
                      <BlurTextInput value={row.projectName} onCommit={v => onCellChange(row.id, { projectName: v })} placeholder="사업명" />
                    </div>
                  ) : (
                    <div style={{ height: ROW_H, display: 'flex', flexDirection: 'column', justifyContent: 'center', overflow: 'hidden', padding: '0 4px' }}>
                      <span style={{ fontSize: fsSub, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={row.orgName}>{row.orgName}</span>
                      <span style={{ fontSize: fsMain, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={row.projectName}>{row.projectName}</span>
                    </div>
                  )}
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
                    {editMode
                      ? <BlurTextInput value={row.districtGu} onCommit={v => onCellChange(row.id, { districtGu: v })} placeholder="구" />
                      : row.districtGu}
                  </div>
                </td>
                <td style={td}>
                  <div style={cellBox}>
                    {editMode
                      ? <BlurTextInput value={row.districtDong} onCommit={v => onCellChange(row.id, { districtDong: v })} placeholder="동" />
                      : row.districtDong}
                  </div>
                </td>
                <td style={td}>
                  {editMode ? (
                    <div style={{ minHeight: ROW_H, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 5, padding: '5px 6px' }}>
                      <BlurTextInput value={row.managerName} onCommit={v => onCellChange(row.id, { managerName: v })} placeholder="담당자" />
                      <BlurTextInput value={row.managerContact} onCommit={v => onCellChange(row.id, { managerContact: v })} placeholder="연락처" />
                    </div>
                  ) : (
                    <div style={{ height: ROW_H, display: 'flex', flexDirection: 'column', justifyContent: 'center', overflow: 'hidden' }}>
                      <span style={{ fontSize: fsSub, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{row.managerName}</span>
                      <span style={{ fontSize: fsSub, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{row.managerContact}</span>
                    </div>
                  )}
                </td>
                {/* 날짜 아래에 사람 이름 */}
                {([[row.createdAt, row.createdBy], [row.updatedAt, row.updatedBy]] as const).map(([at, by], k) => (
                  <td key={k} style={td}>
                    <div style={{ height: ROW_H, display: 'flex', flexDirection: 'column', justifyContent: 'center', overflow: 'hidden' }}>
                      <span style={{ fontSize: fsMain }}>{(at || '').slice(0, 10)}</span>
                      <span style={{ fontSize: fsSub, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{by}</span>
                    </div>
                  </td>
                ))}
              </tr>
            );
          })}
          {Array.from({ length: Math.max(0, MIN_VISIBLE_ROWS - rows.length) }, (_, i) => (
            <tr key={`placeholder-${i}`} style={{ height: ROW_H, background: bright ? undefined : 'var(--surface-2)' }}>
              {Array.from({ length: deleteMode ? 12 : 11 }, (_, ci) => <td key={ci} style={td} />)}
            </tr>
          ))}
        </tbody>
      </table>

      {modalRow && (
        <RegionResourceCategoryModal
          categories={subCategoryOptions}
          value={{ major: modalRow.majorCategory, sub: modalRow.subCategory }}
          onSave={v => { onCellChange(modalRow.id, { majorCategory: v.major, subCategory: v.sub }); setCatModalRow(null); }}
          onClose={() => setCatModalRow(null)}
        />
      )}
    </div>
  );
};

export default RegionResourceTable;
