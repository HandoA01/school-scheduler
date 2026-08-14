import React from 'react';
import ActionButton from '../ActionButton';
import { computeHouseholdQualLabel } from '../../lib/householdQual';
import type { ParsedStudent, PromotionRow } from '../../lib/importStudentExcel';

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

const thS: React.CSSProperties = { padding: '6px 8px', background: '#F4F6FA', border: '1px solid #E7E7ED', fontSize: 12.5, fontWeight: 700, color: 'var(--text-muted)', textAlign: 'center', whiteSpace: 'nowrap' };
const tdS: React.CSSProperties = { padding: '5px 8px', border: '1px solid #E7E7ED', fontSize: 12.5, textAlign: 'center', color: 'var(--text)' };

export type ImportPreviewData =
  | { kind: 'application'; parsed: ParsedStudent[]; skipped: number; warnings: string[]; duplicateIds: Set<string> }
  | { kind: 'promotion'; rows: PromotionRow[]; warnings: string[]; unmatchedIdx: Set<number> };

interface Props {
  data: ImportPreviewData;
  onConfirm: () => void;
  onCancel: () => void;
  confirming: boolean;
}

// 불러오기 버튼을 누르는 즉시 학생목록에 반영하지 않고, "이렇게 읽었어요"를 먼저 보여줘서
// 헤더 인식이 잘못됐거나 항목이 이상하게 체크된 경우 저장 전에 바로 알아챌 수 있게 한다.
const ImportPreviewModal: React.FC<Props> = ({ data, onConfirm, onCancel, confirming }) => {
  const isApp = data.kind === 'application';
  const total = isApp ? data.parsed.length : data.rows.length;
  const skipCount = isApp ? data.duplicateIds.size : data.unmatchedIdx.size;
  const willApply = total - skipCount;

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div style={{ background: '#fff', borderRadius: 20, width: '100%', maxWidth: 1200, height: '82.8vh', overflowY: 'auto', boxShadow: '0 24px 64px rgba(0,0,0,0.3)', display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '22px 28px 18px', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 5, height: 22, background: '#2A6EF0', borderRadius: 3 }} />
            <span style={{ fontSize: 20, fontWeight: 800, color: '#1a1a2e' }}>{isApp ? '학생 불러오기 미리보기' : '반편성(진급) 미리보기'}</span>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <ActionButton variant="primary" onClick={onConfirm} disabled={confirming}>{confirming ? '가져오는 중...' : '가져오기'}</ActionButton>
            <ActionButton variant="secondary" onClick={onCancel}>취소</ActionButton>
          </div>
        </div>

        <div style={{ padding: '0 28px 12px', fontSize: 14, color: 'var(--text-muted)', flexShrink: 0 }}>
          총 {total}명 인식됨 · {isApp ? `신규 ${willApply}명 / 중복(기존 학생과 일치) ${skipCount}명` : `진급 반영 ${willApply}명 / 학생목록에 없어 무시 ${skipCount}명`}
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
                  <th style={thS}>연락처</th><th style={thS}>주소</th>
                </tr>
              </thead>
              <tbody>
                {data.parsed.map(p => {
                  const isDup = data.duplicateIds.has(p.id);
                  const gd = p.gradeData ? Object.values(p.gradeData)[0] : undefined;
                  const checked = WELFARE_DISPLAY.filter(w => (p as any)[w.key]).map(w => w.label).join(', ');
                  return (
                    <tr key={p.id} style={{ opacity: isDup ? 0.5 : 1 }}>
                      <td style={tdS}>{isDup ? <span style={{ color: '#9ca3af' }}>중복(무시)</span> : <span style={{ color: '#2A6EF0', fontWeight: 700 }}>신규</span>}</td>
                      <td style={tdS}>{p.grade}</td><td style={tdS}>{p.cls}</td><td style={tdS}>{p.num}</td>
                      <td style={tdS}>{p.name}</td>
                      <td style={tdS}>{computeHouseholdQualLabel(p) || '—'}</td>
                      <td style={{ ...tdS, textAlign: 'left' }}>{checked || '—'}</td>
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
                      <td style={tdS}>{isUnmatched ? <span style={{ color: '#ef4444' }}>미매칭</span> : <span style={{ color: '#2A6EF0', fontWeight: 700 }}>반영</span>}</td>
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
      </div>
    </div>
  );
};

export default ImportPreviewModal;
