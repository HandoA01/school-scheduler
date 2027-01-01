import React from 'react';
import type { CounselingRecord } from '../../types';
import { ownerKey, type LinkStudent } from '../../lib/studentLink';

// 한 학생의 상담 흐름: 누적 요약 한 줄 + 최근 상담 목록(날짜·회기·유형·내용 첫 줄). 누르면 그 상담을 연다.
// 상담 입력 창 오른쪽(기본·컬러 공통)과 컬러 상담일지 오른쪽 내용에서 같이 쓴다. --cat-* 색은 컬러 모드에만 있어 쓰지 않는다.

// 회기: 학생(본인·보호자) 상담만 같은 학생끼리 날짜순으로 센다.
// 같은 학생인지는 lib/studentLink(학생 id, 예전 기록은 이름·학년·번호)로 정한다 — 학년이 올라도 회기가 이어진다
export const sessionMap = (records: CounselingRecord[], students: LinkStudent[]) => {
  const isStudent = (r: CounselingRecord) => r.relations.length === 0 || r.relations.some(x => x === '학생본인' || x === '보호자');
  const groups: Record<string, CounselingRecord[]> = {};
  records.forEach(r => { if (isStudent(r) && r.studentName) (groups[ownerKey(r, students)] ??= []).push(r); });
  const map: Record<string, number> = {};
  Object.values(groups).forEach(list => [...list]
    .sort((a, b) => a.date.localeCompare(b.date) || (a.timeFrom || '').localeCompare(b.timeFrom || ''))
    .forEach((r, i) => { map[r.id] = i + 1; }));
  return map;
};

const dot = (d: string) => (d || '').replace(/-/g, '.');
const typeName = (t: string) => t.startsWith('[사례관리]') ? '사례관리' : t;

interface Props {
  records: CounselingRecord[];   // 이 학생의 상담 (순서 상관없음)
  sessions: Record<string, number>;
  currentId?: string;            // 지금 보고 있는 상담 (강조)
  onPick?: (r: CounselingRecord) => void;
  limit?: number;
}

const CounselingFlow: React.FC<Props> = ({ records, sessions, currentId, onPick, limit = 6 }) => {
  if (records.length === 0) return <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>이 학생의 상담 기록이 아직 없어요.</div>;
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date) || (b.timeFrom || '').localeCompare(a.timeFrom || ''));
  const counts: Record<string, number> = {};
  records.forEach(r => { if (r.counselingType) counts[typeName(r.counselingType)] = (counts[typeName(r.counselingType)] ?? 0) + 1; });
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
        총 <b style={{ color: 'var(--primary)' }}>{records.length}</b>회{top.map(([k, n]) => ` · ${k} ${n}`).join('')} · 첫 상담 {dot(sorted[sorted.length - 1].date)}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {sorted.slice(0, limit).map(r => {
          const on = r.id === currentId;
          return (
            <div key={r.id} onClick={() => onPick?.(r)} style={{
              display: 'flex', gap: 10, padding: '7px 8px', borderRadius: 'var(--r-6)', cursor: onPick ? 'pointer' : undefined,
              background: on ? 'var(--primary-tint)' : undefined, borderLeft: `3px solid ${on ? 'var(--primary)' : 'var(--border)'}`, minWidth: 0,
            }}>
              <div style={{ width: 66, flexShrink: 0, fontSize: 11 }}>
                <div style={{ fontWeight: 700, color: 'var(--gray-700)' }}>{dot(r.date).slice(2)}</div>
                <div style={{ color: 'var(--text-muted)' }}>{sessions[r.id] ? `${sessions[r.id]}회기` : '-'}</div>
              </div>
              <div style={{ flex: 1, minWidth: 0, fontSize: 11 }}>
                <div style={{ color: on ? 'var(--primary)' : 'var(--text)', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {[r.counselingType.replace('[사례관리]', '사례관리 '), r.method].filter(Boolean).join(' · ') || '상담'}
                </div>
                <div style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{(r.content || '').split('\n')[0] || '내용 없음'}</div>
              </div>
            </div>
          );
        })}
      </div>
      {records.length > limit && <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>최근 {limit}건만 보여요.</div>}
    </div>
  );
};

export default CounselingFlow;
