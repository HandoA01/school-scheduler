import React, { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { readData, writeData } from '../lib/storage';
import { auth } from '../firebase';
import { currentSchoolYear } from '../lib/schoolYear';
import PageTitle from '../components/ui/PageTitle';
import ActionButton from '../components/ui/ActionButton';
import Modal from '../components/ui/Modal';
import StudentSearchAdd from '../components/student/StudentSearchAdd';
import { CaseConfFormCard, ParticipantPanel, type ParticipantStudentRef } from './studentDetail/CaseConfSection';
import { cardS, statTh, statTd, listTh, listTd, inputS, BlueBar } from './councilPage/common';
import type { CaseConferenceRecord, Student } from '../types';

// 통계·조회 > 사례 협의회. 학생상세 사례회의 탭에서 입력한 기록(caseconference.json)을 학년도별로 모아 보고 찾는다.
// 연수는 연수·워크샵 몫이라 여기서는 교내·통합 사례회의와 슈퍼비전만 다룬다.

type Kind = '교내 사례회의' | '통합 사례회의' | '슈퍼비전';
const KINDS: Kind[] = ['교내 사례회의', '통합 사례회의', '슈퍼비전'];
const KIND_STYLE: Record<Kind, React.CSSProperties> = {
  '교내 사례회의': { background: '#5f9e4f', color: 'white' },
  '통합 사례회의': { background: '#4a6fd0', color: 'white' },
  '슈퍼비전': { background: 'var(--surface)', color: '#4a6fd0', border: '1px solid #4a6fd0' },
};
const MONTHS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2];

// 기록 날짜는 'YYYY.MM.DD' 또는 'YYYY-MM-DD'
const ymd = (d: string) => { const m = /^(\d{4})\D(\d{1,2})\D(\d{1,2})/.exec(d || ''); return m ? { y: +m[1], m: +m[2], d: +m[3] } : null; };
const schoolYearOf = (d: string) => { const v = ymd(d); return v ? (v.m >= 3 ? v.y : v.y - 1) : null; };
const fmtDate = (d: string) => { const v = ymd(d); return v ? `${v.y}.${String(v.m).padStart(2, '0')}.${String(v.d).padStart(2, '0')}` : d; };

const CaseConferencePage: React.FC = () => {
  const [records, setRecords] = useState<CaseConferenceRecord[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [year, setYear] = useState(currentSchoolYear());
  const [months, setMonths] = useState<number[]>([]);   // 비어 있으면 전체
  const [kinds, setKinds] = useState<Kind[]>([]);       // 비어 있으면 전체
  const [topicQ, setTopicQ] = useState('');
  const [studentQ, setStudentQ] = useState('');
  const [adding, setAdding] = useState(false);

  const load = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const [allConfs, allStudents] = await Promise.all([
      readData<CaseConferenceRecord>('caseconference.json'),
      readData<Student & { userId: string }>('students.json'),
    ]);
    setRecords(allConfs.filter(r => (r.userId === uid || r.userId === '') && r.kind !== '연수'));
    setStudents(allStudents.filter(s => s.userId === uid || s.userId === ''));
  };
  useEffect(() => { load(); }, []);

  const studentOf = (id: string) => students.find(s => s.id === id);
  const yearRecords = useMemo(() => records.filter(r => schoolYearOf(r.date) === year), [records, year]);
  const yearOptions = useMemo(() => {
    const ys = new Set<number>([currentSchoolYear(), ...records.map(r => schoolYearOf(r.date)).filter((y): y is number => y !== null)]);
    return [...ys].sort((a, b) => b - a);
  }, [records]);

  // 회기: 그 학생의 사례회의·슈퍼비전 중 몇 번째인지 (날짜순, 학년도와 무관)
  const roundOf = useMemo(() => {
    const map = new Map<string, number>();
    const byStudent = new Map<string, CaseConferenceRecord[]>();
    records.filter(r => r.subjectStudentId).forEach(r => byStudent.set(r.subjectStudentId, [...(byStudent.get(r.subjectStudentId) ?? []), r]));
    byStudent.forEach(list => [...list].sort((a, b) => fmtDate(a.date).localeCompare(fmtDate(b.date))).forEach((r, i) => map.set(r.id, i + 1)));
    return map;
  }, [records]);

  const filtered = useMemo(() => yearRecords.filter(r => {
    const v = ymd(r.date);
    if (months.length && (!v || !months.includes(v.m))) return false;
    if (kinds.length && !kinds.includes(r.kind as Kind)) return false;
    if (topicQ.trim() && !r.topic.includes(topicQ.trim())) return false;
    if (studentQ.trim() && !(studentOf(r.subjectStudentId)?.name ?? '').includes(studentQ.trim())) return false;
    return true;
  }).sort((a, b) => fmtDate(b.date).localeCompare(fmtDate(a.date))), [yearRecords, months, kinds, topicQ, studentQ, students]);

  const count = (k: Kind) => yearRecords.filter(r => r.kind === k).length;
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter(x => x !== v) : [...list, v]);

  const chip = (active: boolean): React.CSSProperties => ({
    padding: '3px 9px', borderRadius: 12, fontSize: 10, cursor: 'pointer', border: '1px solid var(--border)',
    background: active ? 'var(--primary)' : 'var(--surface)', color: active ? 'var(--on-primary, white)' : 'var(--text-muted)', fontWeight: active ? 700 : 400,
  });
  const rowLabel: React.CSSProperties = { width: 64, flexShrink: 0, padding: '5px 0', textAlign: 'center', fontSize: 10, fontWeight: 700, color: 'var(--text)', background: 'var(--surface-th)', borderRadius: 6 };

  return (
    <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%' }}>
      <PageTitle title="사례 협의회" breadcrumb={['통계·조회', '사례 협의회']} />

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.45fr)', gap: 16, margin: '16px 0' }}>
        {/* 현황 */}
        <div style={cardS}>
          <BlueBar title={`${year}학년도 사례회의 현황`} />
          <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
            <thead>
              <tr><th style={statTh} colSpan={2}>사례회의</th><th style={statTh}>슈퍼비전</th></tr>
              <tr><th style={statTh}>교내 사례회의</th><th style={statTh}>통합 사례회의</th><th style={statTh}>학생 및 사업운영 자문</th></tr>
            </thead>
            <tbody>
              <tr>{KINDS.map(k => <td key={k} style={{ ...statTd, fontSize: 14, fontWeight: 700 }}>{count(k)}건</td>)}</tr>
            </tbody>
          </table>
        </div>

        {/* 조건 검색 */}
        <div style={{ ...cardS, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <BlueBar title="조건 검색창" />
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={rowLabel}>선택 월</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, flex: 1 }}>
              <button type="button" style={chip(months.length === 0)} onClick={() => setMonths([])}>전체</button>
              {MONTHS.map(m => <button key={m} type="button" style={chip(months.includes(m))} onClick={() => setMonths(p => toggle(p, m))}>{m}월</button>)}
            </div>
            <select value={year} onChange={e => setYear(+e.target.value)} style={{ ...inputS, width: 'auto', cursor: 'pointer' }}>
              {yearOptions.map(y => <option key={y} value={y}>{y}학년도</option>)}
            </select>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={rowLabel}>구분</span>
            {KINDS.map(k => (
              <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--text)', cursor: 'pointer' }}>
                <input type="checkbox" checked={kinds.includes(k)} onChange={() => setKinds(p => toggle(p, k))} /> {k}
              </label>
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={rowLabel}>세부검색</span>
            {([['회의명', topicQ, setTopicQ], ['학생명', studentQ, setStudentQ]] as const).map(([label, value, setter]) => (
              <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1 }}>
                <span style={{ fontSize: 10, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{label}</span>
                <div style={{ position: 'relative', flex: 1 }}>
                  <input value={value} onChange={e => setter(e.target.value)} placeholder="입력" style={{ ...inputS, paddingRight: 26 }} />
                  <Search size={12} color="var(--primary)" style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)' }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 목록 */}
      <div style={cardS}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
          <BlueBar title={`사례협의회 목록 (${filtered.length}건)`} />
          <ActionButton variant="primary" onClick={() => setAdding(true)}>추가</ActionButton>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', minWidth: 860 }}>
            <colgroup>
              <col style={{ width: 92 }} /><col style={{ width: 108 }} /><col style={{ width: 84 }} /><col style={{ width: 64 }} />
              <col /><col style={{ width: 110 }} /><col style={{ width: 70 }} /><col style={{ width: 120 }} />
            </colgroup>
            <thead><tr>{['일자', '분류', '학생명', '회기', '회의명', '수퍼바이저', '참여인원', '장소'].map(h => <th key={h} style={listTh}>{h}</th>)}</tr></thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={8} style={{ ...listTd, padding: '24px 0', color: 'var(--text-muted)' }}>조건에 맞는 기록이 없습니다.</td></tr>
              ) : filtered.map(r => {
                const st = studentOf(r.subjectStudentId);
                const people = r.participantAdults.length + r.participantStudentIds.length;
                return (
                  <tr key={r.id}>
                    <td style={listTd}>{fmtDate(r.date)}</td>
                    <td style={listTd}>
                      <span style={{ display: 'inline-block', padding: '3px 8px', borderRadius: 6, fontSize: 9.5, fontWeight: 700, ...KIND_STYLE[r.kind as Kind] }}>{r.kind}</span>
                    </td>
                    <td style={listTd}>{st ? <>{st.grade}-{st.cls}<br />{st.name}</> : '-'}</td>
                    <td style={listTd}>{roundOf.get(r.id) ? `${roundOf.get(r.id)}회차` : '-'}</td>
                    <td style={{ ...listTd, textAlign: 'left' }}>{r.topic || '-'}</td>
                    <td style={listTd}>{r.kind === '슈퍼비전' ? (r.extra1 || '-') : '-'}</td>
                    <td style={listTd}>{people ? `${people}명` : '-'}</td>
                    <td style={listTd}>{r.location || '-'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {adding && <AddCaseConfModal students={students} onClose={() => setAdding(false)} onSaved={load} />}
    </div>
  );
};

// 추가: 관련 학생을 먼저 고르고, 학생상세 사례회의 탭과 같은 입력 칸으로 저장한다
export const AddCaseConfModal: React.FC<{ students: Student[]; onClose: () => void; onSaved: () => void }> = ({ students, onClose, onSaved }) => {
  const [subject, setSubject] = useState<ParticipantStudentRef | null>(null);
  const [participantIds, setParticipantIds] = useState<string[]>([]);
  const [adults, setAdults] = useState<string[]>([]);
  const [directory, setDirectory] = useState<ParticipantStudentRef[]>(students);

  const save = async (rec: Omit<CaseConferenceRecord, 'id' | 'userId'>) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const all = await readData<CaseConferenceRecord>('caseconference.json');
    await writeData('caseconference.json', [...all, { ...rec, id: `cc${Date.now()}`, userId: uid }]);
    onSaved();
    onClose();
  };

  return (
    <Modal title="사례회의 추가" onClose={onClose} maxWidth={1180} sizing="max" withinContent closeOnOverlayClick={false}>
      <div style={{ padding: '0 24px 24px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text)', whiteSpace: 'nowrap' }}>관련 학생</span>
          <div style={{ width: 300 }}>
            <StudentSearchAdd students={directory} onPick={s => setSubject(s)} placeholder="학생 이름 검색 (사업 슈퍼비전은 비워 두기)"
              onCreated={s => setDirectory(p => [...p, s])} />
          </div>
          {subject && <span style={{ fontSize: 11, color: 'var(--primary)', fontWeight: 600 }}>{subject.grade}학년 {subject.cls}반 {subject.name}</span>}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 320px', gap: 14, alignItems: 'start' }}>
          <CaseConfFormCard editMode subjectStudent={subject} participantStudentIds={participantIds} participantAdults={adults}
            onSave={save} onAfterSave={() => {}} />
          <ParticipantPanel editMode studentDirectory={directory} studentIds={participantIds} onChangeStudentIds={setParticipantIds}
            adults={adults} onChangeAdults={setAdults} onStudentCreated={s => setDirectory(p => [...p, s])} />
        </div>
      </div>
    </Modal>
  );
};

export default CaseConferencePage;
