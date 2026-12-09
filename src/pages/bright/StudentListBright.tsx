import React, { useEffect, useMemo, useRef, useState } from 'react';
import StatTile, { type Cat } from '../../components/ui/StatTile';
import { Search, Pencil, UserPlus, UserCircle2, Users, ClipboardList, CalendarCheck, Link2, Home, Award, PieChart, StickyNote, User, Phone } from 'lucide-react';
import type { CounselingRecord, HomeVisitRecord, CaseConferenceRecord } from '../../types';
import type { ProgramRecord } from '../../constants/program';
import { isScholarshipReceived, type ResourceRecord } from '../../constants/resource';
import { readData, readAttachmentBytes } from '../../lib/storage';
import { computeHouseholdQualLabel, isQualified60 } from '../../lib/householdQual';
import { afterSchoolSummary, ALL_COLS, isCaseManaged } from '../../constants/student';
import { byGradeClsNumName } from '../../lib/sortOrder';
import { auth } from '../../firebase';
import type { FullStudent } from '../studentDetail/common';
import StudentList from '../StudentList';
import StudentDetail from '../StudentDetail';
import PageTitle from '../../components/ui/PageTitle';
import ActionButton from '../../components/ui/ActionButton';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import ImportPreviewModal from '../../components/student/ImportPreviewModal';
import { useStudentImport } from '../../hooks/useStudentImport';

// 컬러 디자인 전용 학생관리 화면 (레퍼런스 1번: 왼쪽 목록 + 오른쪽 프로필).
// 데이터는 읽기만 한다. 수정·추가는 기존 학생세부정보 화면(StudentDetail)을 그대로 띄우고,
// 엑셀 불러오기·열 설정·실적 체크 열은 '전체 표' 탭에서 기존 학생정보 화면(StudentList)을 그대로 쓴다.
// 주의할 점은 docs/todo/redesign-check.md.

interface Props {
  school: string;
  onNavigateToHomeVisit: (recordId: string) => void;
}

type EnrollFilter = 'enrolled' | 'transfer' | 'graduated' | 'all';
type Kind = '상담' | '사례회의' | '프로그램' | '자원연계' | '가정방문';

interface Activity { date: string; kind: Kind; text: string }

const PAGE_SIZE = 12;
const KINDS: Kind[] = ['상담', '사례회의', '프로그램', '자원연계', '가정방문'];
const KIND_CAT: Record<Kind, string> = {
  상담: 'counsel', 사례회의: 'caseconf', 프로그램: 'program', 자원연계: 'resource', 가정방문: 'homevisit',
};
const ROLE_LABEL: Record<string, string> = { "W'er": '교육복지사 관리', Agt: '기관연계 관리', PM: '프로그램 관리' };

const card: React.CSSProperties = {
  background: 'var(--surface)', border: '1px solid var(--border)',
  borderRadius: 'var(--radius-card, 10px)', boxShadow: 'var(--shadow-card, none)',
};
const pill = (cat: string, text: string, key?: React.Key) => (
  <span key={key} style={{ padding: '2px 9px', borderRadius: 999, fontSize: 10, fontWeight: 600, whiteSpace: 'nowrap', background: `var(--${cat}-bg)`, color: `var(--${cat}-fg)` }}>{text}</span>
);
const selectS: React.CSSProperties = {
  height: 30, padding: '0 8px', border: '1px solid var(--border)', borderRadius: 6,
  background: 'var(--surface)', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit',
};
const th: React.CSSProperties = { padding: '8px 6px', fontSize: 11, fontWeight: 600, color: 'var(--text)', background: 'var(--surface-th)', borderBottom: '1px solid var(--border)', textAlign: 'center', whiteSpace: 'nowrap' };
const td: React.CSSProperties = { padding: '8px 6px', fontSize: 12, color: 'var(--text)', borderBottom: '1px solid var(--border)', textAlign: 'center', whiteSpace: 'nowrap' };

const fmtDate = (d: string) => (d || '').slice(0, 10).replace(/-/g, '.');
const curGradeOf = (s: FullStudent) => s.currentGrade ?? (Number(s.grade) || 1);
const gradeInfoOf = (s: FullStudent) => s.gradeData?.[curGradeOf(s)];
const statusOf = (s: FullStudent) => s.enrollStatus ?? (s.enrolled === false ? '전학' : '재학');
const isPriority = (s: FullStudent) => computeHouseholdQualLabel(s) !== '일반';
// 상담·가정방문은 학생 id 없이 이름(+학년/반)으로 연결된다. 학생세부정보와 같은 기준을 쓰되,
// 같은 이름 학생이 섞이지 않게 학년·반이 기록돼 있으면 함께 비교한다.
const sameStudent = (s: FullStudent, name: string, grade?: string, cls?: string) =>
  name === s.name && (!grade || grade === s.grade) && (!cls || cls === s.cls);

const Avatar: React.FC<{ path?: string; size: number }> = ({ path, size }) => {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let revoke: string | null = null;
    setUrl(null);
    if (path) readAttachmentBytes(path).then(bytes => {
      if (!bytes) return;
      revoke = URL.createObjectURL(new Blob([bytes as BlobPart]));
      setUrl(revoke);
    });
    return () => { if (revoke) URL.revokeObjectURL(revoke); };
  }, [path]);
  return url
    ? <img src={url} alt="" style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
    : <UserCircle2 size={size} strokeWidth={1.2} color="var(--text-light)" style={{ flexShrink: 0 }} />;
};

const CardTitle: React.FC<{ icon: React.ReactNode; title: string; extra?: React.ReactNode }> = ({ icon, title, extra }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
    <span style={{ color: 'var(--text-muted)', display: 'flex' }}>{icon}</span>
    <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--gray-700)' }}>{title}</span>
    {extra && <span style={{ marginLeft: 'auto' }}>{extra}</span>}
  </div>
);

export default function StudentListBright({ school, onNavigateToHomeVisit }: Props) {
  const [view, setView] = useState<'card' | 'table'>('card');
  const [students, setStudents] = useState<FullStudent[]>([]);
  const [counseling, setCounseling] = useState<CounselingRecord[]>([]);
  const [resources, setResources] = useState<ResourceRecord[]>([]);
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [visits, setVisits] = useState<HomeVisitRecord[]>([]);
  const [confs, setConfs] = useState<CaseConferenceRecord[]>([]);

  const [query, setQuery] = useState('');
  const [grade, setGrade] = useState('');
  const [cls, setCls] = useState('');
  const [support, setSupport] = useState<'' | 'priority' | 'general'>('');
  const [gender, setGender] = useState('');
  const [enroll, setEnroll] = useState<EnrollFilter>('enrolled');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null | undefined>(undefined); // undefined: 닫힘, null: 신규
  const [tab, setTab] = useState<'전체' | Kind>('전체');

  const load = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const mineOf = <T extends { userId?: string }>(list: T[]) => list.filter(r => r.userId === uid || r.userId === '');
    try {
      const [all, couns, res, progs, vis, cc] = await Promise.all([
        readData<FullStudent>('students.json'),
        readData<CounselingRecord>('counseling.json'),
        readData<ResourceRecord>('resources.json'),
        readData<ProgramRecord>('programs.json'),
        readData<HomeVisitRecord>('homeVisit.json'),
        readData<CaseConferenceRecord>('caseconference.json'),
      ]);
      const deduped = new Map<string, FullStudent>();
      for (const s of mineOf(all)) if (!deduped.has(s.id) || s.userId === uid) deduped.set(s.id, s);
      setStudents([...deduped.values()].map(s => ({ ...s, enrolled: s.enrolled !== false })));
      setCounseling(mineOf(couns));
      setResources(mineOf(res));
      setPrograms(mineOf(progs));
      setVisits(mineOf(vis));
      setConfs(mineOf(cc));
    } catch {
      setStudents([]);
    }
  };
  useEffect(() => { load(); }, []);

  const importFileRef = useRef<HTMLInputElement>(null);
  const [alertMsg, setAlertMsg] = useState<string | null>(null);
  const studentImport = useStudentImport(load, setAlertMsg);

  const grades = useMemo(() => [...new Set(students.map(s => s.grade).filter(Boolean))].sort(), [students]);
  const classes = useMemo(() => [...new Set(students.filter(s => !grade || s.grade === grade).map(s => s.cls).filter(Boolean))].sort((a, b) => Number(a) - Number(b)), [students, grade]);

  const filtered = useMemo(() => students.filter(s => {
    // 재학상태 조건은 기존 학생정보 화면(StudentList)과 같다
    if (enroll === 'enrolled' && !s.enrolled) return false;
    if (enroll === 'transfer' && (s.enrolled || s.enrollStatus === '졸업')) return false;
    if (enroll === 'graduated' && s.enrollStatus !== '졸업') return false;
    if (grade && s.grade !== grade) return false;
    if (cls && s.cls !== cls) return false;
    if (gender && s.gender !== gender) return false;
    if (support === 'priority' && !isPriority(s)) return false;
    if (support === 'general' && isPriority(s)) return false;
    const q = query.trim();
    if (q) {
      const gi = gradeInfoOf(s);
      const hay = [s.name, s.contact, s.studentPhone, gi?.studentPhone, gi?.guardianPhone].filter(Boolean).join(' ');
      if (!hay.includes(q)) return false;
    }
    return true;
  }).sort(byGradeClsNumName(s => ({ grade: s.grade, cls: s.cls, num: s.num, name: s.name }))), [students, enroll, grade, cls, gender, support, query]);

  useEffect(() => { setPage(1); }, [enroll, grade, cls, gender, support, query]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const lastCounsel = useMemo(() => {
    const map: Record<string, string> = {};
    for (const s of students) {
      for (const c of counseling) if (sameStudent(s, c.studentName, c.grade, c.classNum) && c.date > (map[s.id] ?? '')) map[s.id] = c.date;
    }
    return map;
  }, [students, counseling]);

  const selected = students.find(s => s.id === selectedId) ?? filtered[0] ?? null;

  const activities = useMemo<Activity[]>(() => {
    if (!selected) return [];
    const list: Activity[] = [];
    counseling.filter(c => sameStudent(selected, c.studentName, c.grade, c.classNum))
      .forEach(c => list.push({ date: c.date, kind: '상담', text: c.content || c.counselingType || '상담 기록' }));
    confs.filter(c => c.subjectStudentId ? c.subjectStudentId === selected.id : c.participantStudentIds?.includes(selected.id))
      .forEach(c => list.push({ date: c.date, kind: '사례회의', text: [c.kind, c.topic].filter(Boolean).join(' · ') }));
    programs.filter(p => p.participantStudentIds?.includes(selected.id))
      .forEach(p => list.push({ date: p.sessionDates?.[0] ?? '', kind: '프로그램', text: p.name }));
    resources.filter(r => r.studentId === selected.id)
      .forEach(r => list.push({ date: r.appliedDate, kind: '자원연계', text: [r.orgName, r.content].filter(Boolean).join(' · ') }));
    visits.filter(v => sameStudent(selected, v.studentName, v.grade, v.classNum))
      .forEach(v => list.push({ date: v.date, kind: '가정방문', text: [v.visitType, v.purpose].filter(Boolean).join(' · ') }));
    return list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [selected, counseling, confs, programs, resources, visits]);

  const counts = useMemo(() => {
    const c = Object.fromEntries(KINDS.map(k => [k, 0])) as Record<Kind, number>;
    activities.forEach(a => { c[a.kind]++; });
    return c;
  }, [activities]);

  if (view === 'table') {
    return (
      <div>
        <ViewTabs view={view} setView={setView} />
        <StudentList onNavigateToHomeVisit={onNavigateToHomeVisit} school={school} />
      </div>
    );
  }

  return (
    <div>
      {/* 전체 표 화면과 같은 구조(버튼 → 제목 영역)로 맞춰, 두 화면을 오가도 버튼·제목 위치가 움직이지 않게 한다 */}
      <ViewTabs view={view} setView={setView} />
      <div style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <PageTitle title="학생현황 및 조회" breadcrumb={['학생관리', '학생현황 및 조회']} actions={<>
        <input ref={importFileRef} type="file" style={{ display: 'none' }} onChange={studentImport.onFileChange} />
        <span data-tour="student-import" style={{ display: 'inline-flex' }}><ActionButton variant="secondary" onClick={() => importFileRef.current?.click()}>학생 불러오기</ActionButton></span>
        <span data-tour="student-add" style={{ display: 'inline-flex' }}><ActionButton variant="primary" onClick={() => setDetailId(null)}><UserPlus size={13} style={{ marginRight: 4, verticalAlign: -2 }} />학생 추가</ActionButton></span>
      </>} />

      {/* 검색·필터 줄: 학년 · 반 · 성별 · 지원구분 · 재학상태 */}
      <div style={{ ...card, padding: '12px 14px', display: 'flex', alignItems: 'center', columnGap: 24, rowGap: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: '0 1 320px', minWidth: 200, height: 30, padding: '0 10px', border: '1px solid var(--border)', borderRadius: 6 }}>
          <Search size={13} color="var(--text-muted)" />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="학생 이름 또는 연락처를 입력하세요."
            style={{ flex: 1, minWidth: 0, border: 'none', background: 'transparent', fontSize: 12, color: 'var(--text)' }} />
        </div>
        <Labeled label="학년"><select value={grade} onChange={e => { setGrade(e.target.value); setCls(''); }} style={selectS}><option value="">전체</option>{grades.map(g => <option key={g} value={g}>{g}학년</option>)}</select></Labeled>
        <Labeled label="반"><select value={cls} onChange={e => setCls(e.target.value)} style={selectS}><option value="">전체</option>{classes.map(c => <option key={c} value={c}>{c}반</option>)}</select></Labeled>
        <Labeled label="성별"><select value={gender} onChange={e => setGender(e.target.value)} style={selectS}><option value="">전체</option><option value="남">남</option><option value="여">여</option></select></Labeled>
        <Labeled label="지원구분"><select value={support} onChange={e => setSupport(e.target.value as typeof support)} style={selectS}><option value="">전체</option><option value="priority">우선지원</option><option value="general">일반</option></select></Labeled>
        <Labeled label="재학상태"><select value={enroll} onChange={e => setEnroll(e.target.value as EnrollFilter)} style={selectS}><option value="enrolled">재학</option><option value="transfer">전학·유예</option><option value="graduated">졸업</option><option value="all">전체</option></select></Labeled>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(360px, 5fr) 7fr', gap: 12, alignItems: 'start' }}>
        {/* 학생 목록 */}
        <div data-tour="student-table" style={{ ...card, padding: 12, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <span style={{ fontSize: 12, color: 'var(--text)' }}>총 <b style={{ color: 'var(--primary)' }}>{filtered.length}</b>명</span>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr>{['학년', '반', '번호', '이름', '지원구분', '최근 상담일', '사례관리'].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>
                {pageRows.map(s => {
                  const active = selected?.id === s.id;
                  return (
                    <tr key={s.id} onClick={() => setSelectedId(s.id)} style={{ cursor: 'pointer', background: active ? 'var(--row-selected, var(--primary-tint))' : undefined }}>
                      <td style={td}>{s.grade}</td>
                      <td style={td}>{s.cls}</td>
                      <td style={td}>{s.num}</td>
                      <td style={{ ...td, fontWeight: 600 }}>{s.name}</td>
                      <td style={td}>{isPriority(s) ? pill('tone-success', '우선지원') : pill('tone-neutral', '일반')}</td>
                      <td style={{ ...td, color: 'var(--text-muted)' }}>{fmtDate(lastCounsel[s.id] ?? '') || '-'}</td>
                      <td style={td}>{isCaseManaged(gradeInfoOf(s)) ? '○' : '-'}</td>
                    </tr>
                  );
                })}
                {pageRows.length === 0 && <tr><td colSpan={7} style={{ ...td, padding: 30, color: 'var(--text-muted)' }}>조건에 맞는 학생이 없습니다.</td></tr>}
              </tbody>
            </table>
          </div>
          {pageCount > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: 4, marginTop: 10 }}>
              {Array.from({ length: pageCount }, (_, i) => i + 1).map(n => (
                <button key={n} onClick={() => setPage(n)} style={{ minWidth: 24, height: 24, borderRadius: 4, fontSize: 11, background: n === page ? 'var(--primary)' : 'transparent', color: n === page ? 'var(--on-primary)' : 'var(--text)', border: n === page ? 'none' : '1px solid var(--border)' }}>{n}</button>
              ))}
            </div>
          )}
        </div>

        {/* 프로필 패널 */}
        {selected ? <ProfilePanel s={selected} students={students} activities={activities} counts={counts}
          scholarships={resources.filter(r => r.studentId === selected.id && isScholarshipReceived(r)).length} tab={tab} setTab={setTab} onEdit={() => setDetailId(selected.id)} />
          : <div style={{ ...card, padding: 40, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>학생을 선택하세요.</div>}
      </div>

      {detailId !== undefined && (
        <StudentDetail studentId={detailId} initialName="" onBack={() => setDetailId(undefined)} onUpdated={load} onNavigateToHomeVisit={onNavigateToHomeVisit} />
      )}
      {studentImport.preview && (
        <ImportPreviewModal data={studentImport.preview} onConfirm={studentImport.confirm} onCancel={studentImport.cancel} confirming={studentImport.importing} />
      )}
      <ConfirmDialog open={alertMsg !== null} title="학생정보" hideCancel confirmVariant="primary"
        message={alertMsg ?? ''} onConfirm={() => setAlertMsg(null)} />
      </div>
    </div>
  );
}

const Labeled: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>{label}{children}</label>
);

const ViewTabs: React.FC<{ view: 'card' | 'table'; setView: (v: 'card' | 'table') => void; inline?: boolean }> = ({ view, setView, inline }) => (
  <div style={{ display: 'flex', gap: 4, padding: inline ? 0 : '20px 24px 0' }}>
    {([['card', '학생 카드'], ['table', '전체 표 (엑셀·열 설정)']] as const).map(([v, label]) => (
      <button key={v} onClick={() => setView(v)} style={{
        padding: '6px 14px', borderRadius: 6, fontSize: 12, fontWeight: 600,
        background: view === v ? 'var(--primary)' : 'var(--surface)', color: view === v ? 'var(--on-primary)' : 'var(--text)',
        border: view === v ? 'none' : '1px solid var(--border)',
      }}>{label}</button>
    ))}
  </div>
);

const ProfilePanel: React.FC<{
  s: FullStudent; students: FullStudent[]; activities: Activity[]; counts: Record<Kind, number>; scholarships: number;
  tab: '전체' | Kind; setTab: (t: '전체' | Kind) => void; onEdit: () => void;
}> = ({ s, students, activities, counts, scholarships, tab, setTab, onEdit }) => {
  const gi = gradeInfoOf(s);
  const status = statusOf(s);
  const qual = computeHouseholdQualLabel(s);
  const total = activities.length;
  const shown = (tab === '전체' ? activities : activities.filter(a => a.kind === tab)).slice(0, 8);

  // 가구자격은 체크된 수급 자격을 모두(생계, 주거, 교육 …), 가정유형은 유형별 현황 체크값을 태그로
  const flag = (k: string) => !!(s as unknown as Record<string, unknown>)[k];
  const quals = ALL_COLS.filter(c => c.group === '수급자' && flag(c.key)).map(c => c.label);
  if (flag('welfare_60이하') || isQualified60(s)) quals.push('60%이하');
  const familyTypes = ALL_COLS.filter(c => c.group === '유형별현황' && flag(c.key)).map(c => c.label);
  // 보호자: 가족관계 표의 주양육자 (없으면 첫 가족), 전화는 주양육자 연락처 → 학년 정보의 보호자 연락처
  const members = s.detail?.familyMembers ?? [];
  const guardian = members.find(m => m.isPrimary) ?? members[0];
  const guardianPhone = guardian?.contact || gi?.guardianPhone || s.contact || '';
  const afterSchool = afterSchoolSummary(s.detail);
  const siblings = (s.detail?.siblingRefs ?? [])
    .map(r => { const sib = students.find(x => x.id === r.studentId); return sib ? `${sib.name} (${sib.grade}-${sib.cls})` : ''; })
    .filter(Boolean);

  // 항목(쉼표까지)은 한 덩어리로 묶고, 띄어쓰기는 덩어리 밖에 둬서 항목 사이에서만 줄이 바뀐다
  const list = (items: string[]) => items.map((t, i) => <React.Fragment key={t}><span style={{ whiteSpace: 'nowrap' }}>{t}{i < items.length - 1 ? ',' : ''}</span>{i < items.length - 1 ? ' ' : ''}</React.Fragment>);
  const row = (k: string, v: React.ReactNode) => (
    <div style={{ display: 'flex', gap: 8, fontSize: 12, minWidth: 0 }}>
      <span style={{ width: 84, flexShrink: 0, color: 'var(--text-muted)', fontWeight: 700, whiteSpace: 'nowrap' }}>{k}</span>
      <span style={{ color: 'var(--text)', minWidth: 0, wordBreak: 'keep-all' }}>{v}</span>
    </div>
  );
  const tag = (t: string) => <span key={t} style={{ padding: '2px 8px', borderRadius: 6, background: 'var(--surface-2)', border: '1px solid var(--border)', fontSize: 10.5 }}>{t}</span>;

  // 지원이력 통계 도넛: 영역별 건수를 conic-gradient로 그린다
  let acc = 0;
  const stops = KINDS.filter(k => counts[k] > 0).map(k => {
    const from = acc; acc += counts[k] / (total || 1) * 360;
    return `var(--cat-${KIND_CAT[k]}-fg, var(--primary)) ${from}deg ${acc}deg`;
  });

  const tiles: { label: string; value: string; cat: Cat; icon: React.ReactNode }[] = [
    { label: '상담', value: `${counts['상담']}회`, cat: 'counsel', icon: <User size={14} /> },
    { label: '사례회의', value: `${counts['사례회의']}건`, cat: 'caseconf', icon: <ClipboardList size={14} /> },
    { label: '프로그램', value: `${counts['프로그램']}개`, cat: 'program', icon: <CalendarCheck size={14} /> },
    { label: '자원연계', value: `${counts['자원연계']}건`, cat: 'resource', icon: <Link2 size={14} /> },
    { label: '가정방문', value: `${counts['가정방문']}회`, cat: 'homevisit', icon: <Home size={14} /> },
    { label: '장학금', value: `${scholarships}건`, cat: 'council', icon: <Award size={14} /> },
  ];

  return (
    <div style={{ ...card, padding: 14, display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
      {/* 머리 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Avatar path={s.detail?.photoPath} size={56} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
            <span style={{ fontSize: 19, fontWeight: 800, color: 'var(--gray-700)' }}>{s.name}</span>
            <span style={{ fontSize: 11, color: 'var(--text-muted)', padding: '1px 8px', border: '1px solid var(--border)', borderRadius: 999 }}>{s.grade}학년 {s.cls}반 {s.num}번</span>
          </div>
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            {pill(status === '재학' ? 'tone-success' : status === '유예' ? 'tone-warning' : 'tone-neutral', status)}
            {gi?.role && ROLE_LABEL[gi.role] && pill('cat-caseconf', ROLE_LABEL[gi.role])}
            {qual !== '일반' && pill('tone-info', qual)}
          </div>
        </div>
        <div style={{ marginLeft: 'auto' }}>
          <ActionButton variant="secondary" onClick={onEdit}><Pencil size={12} style={{ marginRight: 4, verticalAlign: -2 }} />상세·수정</ActionButton>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: 12 }}>
        {/* 기본정보 */}
        <div style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 12, minWidth: 0 }}>
          <CardTitle icon={<User size={14} />} title="기본정보" />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 16, rowGap: 8 }}>
            {row('성명', s.name)}
            {row('학년/반', <>{s.grade}학년 {s.cls}반{s.num ? ` ${s.num}번` : ''}{gi?.teacher && ` (${gi.teacher}t)`}</>)}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {row('연락처', gi?.studentPhone || s.studentPhone || '-')}
              {row('생년월일/성별', s.birthDate || s.gender
                ? <>{s.birthDate ? fmtDate(s.birthDate) : ''}{s.gender && ` (${s.gender})`}</>
                : '-')}
            </div>
            {/* 보호자: 이름(관계)과 전화번호를 생년월일/성별 옆에 나란히 */}
            {row('보호자', guardian || guardianPhone ? (
              <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span>{guardian?.name || '-'}{guardian?.name && guardian.relation && <span style={{ color: 'var(--text-muted)' }}> ({guardian.relation})</span>}</span>
                {guardianPhone && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Phone size={11} />{guardianPhone}</span>}
              </span>
            ) : '-')}
            <div style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, minWidth: 0 }}>
              <span style={{ width: 84, flexShrink: 0, color: 'var(--text-muted)', fontWeight: 700 }}>주소</span>
              <span style={{ flex: 1, minWidth: 0, padding: '5px 10px', borderRadius: 6, background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--text)' }}>{gi?.address || '-'}</span>
            </div>
            {row('가구자격', list(quals.length ? quals : [qual]))}
            {row('형제/자매', siblings.length ? list(siblings) : '-')}
            {row('가정유형', familyTypes.length ? <span style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>{familyTypes.map(tag)}</span> : '-')}
            {row('방과후 활동', afterSchool ? list(afterSchool.split(', ')) : '-')}
          </div>
        </div>
        {/* 지원현황 요약 */}
        <div style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 12 }}>
          <CardTitle icon={<Users size={14} />} title="지원현황 요약" />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            {tiles.map(t => <StatTile key={t.label} {...t} />)}
          </div>
        </div>
      </div>

      {/* 활동 탭 */}
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        {(['전체', ...KINDS] as const).map(k => (
          <button key={k} onClick={() => setTab(k)} style={{
            padding: '6px 12px', borderRadius: 6, fontSize: 12, fontWeight: 600,
            background: tab === k ? 'var(--primary)' : 'var(--surface-2)', color: tab === k ? 'var(--on-primary)' : 'var(--text)',
          }}>{k === '전체' ? '전체이력' : k}</button>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: 12 }}>
        <div style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 12, minWidth: 0 }}>
          <CardTitle icon={<ClipboardList size={14} />} title="최근 활동 내역" />
          <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
            <thead><tr><th style={{ ...th, width: 80 }}>일자</th><th style={{ ...th, width: 70 }}>구분</th><th style={th}>내용</th></tr></thead>
            <tbody>
              {shown.map((a, i) => (
                <tr key={i}>
                  <td style={td}>{fmtDate(a.date) || '-'}</td>
                  <td style={td}>{pill(`cat-${KIND_CAT[a.kind]}`, a.kind)}</td>
                  <td style={{ ...td, textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.text}</td>
                </tr>
              ))}
              {shown.length === 0 && <tr><td colSpan={3} style={{ ...td, padding: 20, color: 'var(--text-muted)' }}>기록이 없습니다.</td></tr>}
            </tbody>
          </table>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 12 }}>
            <CardTitle icon={<PieChart size={14} />} title="지원이력 통계" />
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{ width: 84, height: 84, borderRadius: '50%', flexShrink: 0, background: total ? `conic-gradient(${stops.join(', ')})` : 'var(--surface-2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'var(--surface)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                  <span style={{ fontSize: 9, color: 'var(--text-muted)' }}>총 지원</span>
                  <span style={{ fontSize: 14, fontWeight: 800, color: 'var(--gray-700)' }}>{total}건</span>
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11, flex: 1 }}>
                {KINDS.map(k => (
                  <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ width: 8, height: 8, borderRadius: 2, background: `var(--cat-${KIND_CAT[k]}-fg, var(--primary))` }} />
                    <span style={{ color: 'var(--text)' }}>{k}</span>
                    <span style={{ marginLeft: 'auto', color: 'var(--text-muted)' }}>{counts[k]}건{total ? ` (${Math.round(counts[k] / total * 100)}%)` : ''}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 12 }}>
            <CardTitle icon={<StickyNote size={14} />} title="메모" extra={<span style={{ fontSize: 10, color: 'var(--text-muted)' }}>수정은 상세·수정에서</span>} />
            <div style={{ fontSize: 12, color: gi?.memo ? 'var(--text)' : 'var(--text-muted)', whiteSpace: 'pre-wrap', minHeight: 36 }}>{gi?.memo || '메모가 없습니다.'}</div>
          </div>
        </div>
      </div>
    </div>
  );
};
