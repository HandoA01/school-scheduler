import React, { useEffect, useMemo, useState } from 'react';
import { readData, writeData } from '../lib/storage';
import { auth } from '../firebase';
import type { Student, CaseConferenceRecord } from '../types';
import PageTitle from '../components/PageTitle';
import ConfirmDialog from '../components/ConfirmDialog';
import { cardS, listTh, listTd, BlueBar, shortDate } from './councilPage/common';
import { CONF_KINDS } from './studentDetail/CaseConfSection';

// #235: 연수·슈퍼비전(사업)처럼 대상 학생이 없는 사례회의 기록은 학생 세부정보 화면에서
// 걸러지지 않아 어디서도 볼 수 없었다. 이 페이지에서 학생과 무관하게 전체 기록을 모아 보여준다.
// (기록 추가·수정은 기존대로 학생 세부정보 > 사례회의 탭에서 한다)

const KIND_COLOR: Record<string, string> = {
  '슈퍼비전': '#7C5CE0', '연수': '#2A9D8F', '교내 사례회의': '#2A6EF0', '통합 사례회의': '#E07C42',
};

const DetailRow: React.FC<{ label: string; value?: string }> = ({ label, value }) => (
  <div style={{ display: 'flex', borderBottom: '1px solid #F0F1F5' }}>
    <div style={{ width: 92, flexShrink: 0, padding: '8px 10px', fontSize: 12.5, fontWeight: 600, color: '#374151', background: '#F8F9FB' }}>{label}</div>
    <div style={{ flex: 1, padding: '8px 12px', fontSize: 13, color: 'var(--text)', whiteSpace: 'pre-wrap', minWidth: 0 }}>{value || '—'}</div>
  </div>
);

const CaseManagePage: React.FC = () => {
  const [records, setRecords] = useState<CaseConferenceRecord[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [kindFilter, setKindFilter] = useState<Record<string, boolean>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const load = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const [allConfs, allStudents] = await Promise.all([
      readData<CaseConferenceRecord>('caseconference.json'),
      readData<Student & { userId: string }>('students.json'),
    ]);
    setRecords(allConfs.filter(c => c.userId === uid));
    setStudents(allStudents.filter(s => s.userId === uid || s.userId === ''));
  };
  useEffect(() => { load(); }, []);

  const studentName = (id: string) => students.find(s => s.id === id)?.name ?? '';

  const activeKinds = CONF_KINDS.filter(k => kindFilter[k]);
  const filtered = useMemo(() => records
    .filter(r => activeKinds.length === 0 || activeKinds.includes(r.kind))
    .sort((a, b) => b.date.localeCompare(a.date)),
    [records, activeKinds]);

  const selected = filtered.find(r => r.id === selectedId) ?? null;

  const participantLabel = (r: CaseConferenceRecord) => {
    const names = r.participantStudentIds.map(studentName).filter(Boolean);
    const all = [...names, ...r.participantAdults];
    return all.length ? all.join(', ') : '—';
  };

  const handleDelete = async (id: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const all = await readData<CaseConferenceRecord>('caseconference.json');
    await writeData('caseconference.json', all.filter(r => r.id !== id));
    if (selectedId === id) setSelectedId(null);
    await load();
  };

  const isMeeting = selected && (selected.kind === '교내 사례회의' || selected.kind === '통합 사례회의');

  return (
    <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%' }}>
      <PageTitle title="사례관리" breadcrumb={['학생관리', '사례관리']} />

      <div style={{ ...cardS, marginBottom: 14 }}>
        <BlueBar title="사례회의 기록" />
        <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 10 }}>
          연수·슈퍼비전을 포함한 모든 사례회의 기록입니다. 기록 추가·수정은 학생 세부정보의 사례회의 탭에서 합니다.
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {CONF_KINDS.map(k => {
            const on = !!kindFilter[k];
            return (
              <button key={k} onClick={() => setKindFilter(p => ({ ...p, [k]: !p[k] }))}
                style={{ padding: '4px 12px', borderRadius: 14, fontSize: 12.5, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                  border: `1px solid ${on ? KIND_COLOR[k] : '#D6DAE2'}`, background: on ? KIND_COLOR[k] : '#fff', color: on ? '#fff' : 'var(--text-muted)' }}>
                {k}
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
        <div style={{ ...cardS, flex: 1, minWidth: 0 }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
              <colgroup>
                <col style={{ width: 84 }} /><col style={{ width: 96 }} /><col style={{ width: 110 }} /><col style={{ width: 84 }} /><col /><col style={{ width: 40 }} />
              </colgroup>
              <thead>
                <tr>
                  <th style={listTh}>날짜</th><th style={listTh}>구분</th><th style={listTh}>유형</th><th style={listTh}>대상학생</th><th style={listTh}>주제</th><th style={listTh} />
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan={6} style={{ ...listTd, padding: '20px 0', color: 'var(--text-muted)' }}>기록이 없습니다.</td></tr>
                ) : filtered.map(r => (
                  <tr key={r.id} onClick={() => setSelectedId(r.id)}
                    style={{ cursor: 'pointer', background: selectedId === r.id ? '#F5F8FF' : undefined }}>
                    <td style={listTd}>{shortDate(r.date)}</td>
                    <td style={listTd}>
                      <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 10, fontSize: 11, fontWeight: 600, background: KIND_COLOR[r.kind] ?? '#F0F2F5', color: '#fff' }}>{r.kind}</span>
                    </td>
                    <td style={listTd}>{r.sub || '—'}</td>
                    <td style={listTd}>{studentName(r.subjectStudentId) || '—'}</td>
                    <td style={{ ...listTd, textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.topic || '—'}</td>
                    <td style={listTd} onClick={e => e.stopPropagation()}>
                      <button onClick={() => setConfirmDeleteId(r.id)} title="삭제"
                        style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--text-muted)', fontSize: 14, lineHeight: 1 }}>✕</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {selected && (
          <div style={{ ...cardS, width: 400, flexShrink: 0 }}>
            <BlueBar title={`${selected.kind}${selected.sub ? ` · ${selected.sub}` : ''}`} />
            <div style={{ border: '1px solid #E7E7ED', borderRadius: 8, overflow: 'hidden' }}>
              <DetailRow label="일자" value={selected.date} />
              <DetailRow label={isMeeting ? '안건' : '주제'} value={selected.topic} />
              {selected.subjectStudentId && <DetailRow label="대상학생" value={studentName(selected.subjectStudentId)} />}
              <DetailRow label="참여자" value={participantLabel(selected)} />
              <DetailRow label="장소" value={selected.location} />
              <DetailRow label="회의방식" value={selected.method} />
              <DetailRow label={isMeeting ? '협의 내용' : '주요 내용'} value={selected.content} />
              <DetailRow label={isMeeting ? '회의 결과' : '업무적용'} value={selected.result} />
              <DetailRow label={isMeeting ? '관련 공문' : '수퍼바이저/강사'} value={selected.extra1} />
              <DetailRow label={isMeeting ? '관련 기관' : '진행시간'} value={selected.extra2} />
              <DetailRow label="비고" value={selected.note} />
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog open={confirmDeleteId !== null} title="사례회의" message={'정말 삭제하시겠습니까?'}
        onConfirm={() => { if (confirmDeleteId) handleDelete(confirmDeleteId); setConfirmDeleteId(null); }}
        onCancel={() => setConfirmDeleteId(null)} />
    </div>
  );
};

export default CaseManagePage;
