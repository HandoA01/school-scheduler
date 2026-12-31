import React from 'react';
import ActionButton from '../ui/ActionButton';
import Modal from '../ui/Modal';
import { computeHouseholdQualLabel } from '../../lib/householdQual';
import type { ParsedStudent, PromotionRow } from '../../lib/importStudentExcel';
import RosterPreviewModal, { type RosterPreviewData, type RosterPlan } from './RosterPreviewModal';

const WELFARE_DISPLAY: { key: string; label: string }[] = [
  { key: 'welfare_생계', label: '생계' }, { key: 'welfare_의료', label: '의료' },
  { key: 'welfare_주거', label: '주거' }, { key: 'welfare_교육', label: '교육' },
  { key: 'welfare_한부모', label: '한부모' }, { key: 'welfare_차상위', label: '차상위' },
  { key: 'welfare_학교장', label: '학교장' }, { key: 'welfare_국가유형', label: '국가유공' },
  { key: 'welfare_다자녀', label: '다자녀' }, { key: 'welfare_탈북', label: '탈북' },
  { key: 'welfare_다문화', label: '다문화' }, { key: 'welfare_조손', label: '조손' },
  { key: 'welfare_소년소녀', label: '소년소녀' }, { key: 'welfare_보훈대상', label: '보훈대상' },
  { key: 'welfare_특수', label: '특수교육' }, { key: 'welfare_난민', label: '난민' },
  { key: 'welfare_기타', label: '기타' },
];

const thS: React.CSSProperties = { padding: '6px 8px', background: 'var(--surface-th)', border: '1px solid var(--border)', fontSize: 9.5, fontWeight: 700, color: 'var(--text-muted)', textAlign: 'center', whiteSpace: 'nowrap' };
const tdS: React.CSSProperties = { padding: '5px 8px', border: '1px solid var(--border)', fontSize: 9.5, textAlign: 'center', color: 'var(--text)' };

export interface ImportChange { field: string; oldValue: string | boolean; newValue: string | boolean }
export interface ImportAppRow { parsed: ParsedStudent; status: 'new' | 'updated' | 'unchanged'; changes: ImportChange[]; existingId?: string }

export type ImportPreviewData =
  | { kind: 'application'; rows: ImportAppRow[]; skipped: number; warnings: string[] }
  | { kind: 'promotion'; rows: PromotionRow[]; warnings: string[]; unmatchedIdx: Set<number> }
  | RosterPreviewData;

const FIELD_LABELS: Record<string, string> = {
  householdQual: '가구자격', incomeRatio: '중위소득', gender: '성별', birthDate: '생년월일',
  ...Object.fromEntries(WELFARE_DISPLAY.map(w => [w.key, w.label])),
};

const formatValue = (v: string | boolean) => typeof v === 'boolean' ? (v ? '유' : '무') : (v || '(없음)');

interface Props {
  data: ImportPreviewData;
  onConfirm: (plan?: RosterPlan) => void;
  onCancel: () => void;
  confirming: boolean;
}

// 불러오기 버튼을 누르는 즉시 학생목록에 반영하지 않고, "이렇게 읽었어요"를 먼저 보여줘서
// 헤더 인식이 잘못됐거나 항목이 이상하게 체크된 경우 저장 전에 바로 알아챌 수 있게 한다.
const ImportPreviewModal: React.FC<Props> = ({ data, onConfirm, onCancel, confirming }) => {
  if (data.kind === 'roster') return <RosterPreviewModal data={data} onConfirm={onConfirm} onCancel={onCancel} confirming={confirming} />;
  const isApp = data.kind === 'application';
  const total = data.rows.length;
  const newCount = isApp ? data.rows.filter(r => r.status === 'new').length : 0;
  const updatedCount = isApp ? data.rows.filter(r => r.status === 'updated').length : 0;
  const unchangedCount = isApp ? data.rows.filter(r => r.status === 'unchanged').length : 0;
  const skipCount = isApp ? unchangedCount : data.unmatchedIdx.size;
  const willApply = total - skipCount;

  return (
    <Modal onClose={onCancel} title={isApp ? '학생 불러오기 미리보기' : '반편성(진급) 미리보기'} headerActions={<>
      <ActionButton variant="primary" onClick={() => onConfirm()} disabled={confirming}>{confirming ? '가져오는 중...' : '가져오기'}</ActionButton>
      <ActionButton variant="secondary" onClick={onCancel}>취소</ActionButton>
    </>}>
        <div style={{ padding: '0 28px 12px', fontSize: 11, color: 'var(--text-muted)', flexShrink: 0 }}>
          총 {total}명 인식됨 · {isApp ? `신규 ${newCount}명 / 정보 갱신 ${updatedCount}명 / 변경없음 ${unchangedCount}명` : `진급 반영 ${willApply}명 / 학생목록에 없어 무시 ${skipCount}명`}
          {isApp && data.skipped > 0 && ` · 형식 오류로 건너뜀 ${data.skipped}건`}
          {data.warnings.length > 0 && (
            <div style={{ marginTop: 6, color: '#b45309' }}>{data.warnings.join(' / ')}</div>
          )}
        </div>

        <div style={{ padding: '0 28px 28px', overflowX: 'auto' }}>
          {isApp ? (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thS}>상태</th><th style={thS}>학년</th><th style={thS}>반</th><th style={thS}>번호</th>
                  <th style={thS}>이름</th><th style={thS}>가구자격</th><th style={thS}>체크된 항목</th>
                  <th style={thS}>변경내용</th><th style={thS}>연락처</th><th style={thS}>주소</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map(row => {
                  const p = row.parsed;
                  const gd = p.gradeData ? Object.values(p.gradeData)[0] : undefined;
                  const checked = WELFARE_DISPLAY.filter(w => (p as any)[w.key]).map(w => w.label).join(', ');
                  const rowBg = row.status === 'updated' ? '#FFF8EB' : undefined;
                  const changedFieldSet = new Set(row.changes.map(c => c.field));
                  return (
                    <tr key={p.id} style={{ opacity: row.status === 'unchanged' ? 0.5 : 1, background: rowBg }}>
                      <td style={tdS}>
                        {row.status === 'new' && <span style={{ color: 'var(--primary)', fontWeight: 700 }}>신규</span>}
                        {row.status === 'updated' && <span style={{ color: '#b45309', fontWeight: 700 }}>수정</span>}
                        {row.status === 'unchanged' && <span style={{ color: 'var(--text-light)' }}>변경없음</span>}
                      </td>
                      <td style={tdS}>{p.grade}</td><td style={tdS}>{p.cls}</td><td style={tdS}>{p.num}</td>
                      <td style={tdS}>{p.name}</td>
                      <td style={{ ...tdS, background: changedFieldSet.has('householdQual') ? '#FDECC8' : undefined }}>{computeHouseholdQualLabel(p) || '—'}</td>
                      <td style={{ ...tdS, textAlign: 'left', background: [...changedFieldSet].some(f => f !== 'householdQual' && f !== 'incomeRatio') ? '#FDECC8' : undefined }}>{checked || '—'}</td>
                      <td style={{ ...tdS, textAlign: 'left', color: '#b45309' }}>
                        {row.changes.length > 0
                          ? row.changes.map(c => `${FIELD_LABELS[c.field] ?? c.field} ${formatValue(c.oldValue)}→${formatValue(c.newValue)}`).join(', ')
                          : '—'}
                      </td>
                      <td style={tdS}>{gd?.guardianPhone || '—'}</td>
                      <td style={{ ...tdS, textAlign: 'left' }}>{gd?.address ? `${gd.zipCode ? `(우.${gd.zipCode}) ` : ''}${gd.address}` : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thS}>상태</th><th style={thS}>이전 학년</th><th style={thS}>이전 반</th><th style={thS}>이전 번호</th><th style={thS}>이전 이름</th>
                  <th style={thS}>→</th>
                  <th style={thS}>진급 학년</th><th style={thS}>진급 반</th><th style={thS}>진급 번호</th><th style={thS}>진급 이름</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r, i) => {
                  const isUnmatched = data.unmatchedIdx.has(i);
                  return (
                    <tr key={i} style={{ opacity: isUnmatched ? 0.5 : 1 }}>
                      <td style={tdS}>{isUnmatched ? <span style={{ color: 'var(--danger)' }}>미매칭</span> : <span style={{ color: 'var(--primary)', fontWeight: 700 }}>반영</span>}</td>
                      <td style={tdS}>{r.oldGrade}</td><td style={tdS}>{r.oldCls}</td><td style={tdS}>{r.oldNum}</td><td style={tdS}>{r.oldName}</td>
                      <td style={tdS}>→</td>
                      <td style={tdS}>{r.newGrade}</td><td style={tdS}>{r.newCls}</td><td style={tdS}>{r.newNum}</td><td style={tdS}>{r.newName}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
    </Modal>
  );
};

export default ImportPreviewModal;
