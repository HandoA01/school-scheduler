import React, { useEffect, useMemo, useRef, useState } from 'react';
import StatTile, { type Cat } from '../../components/ui/StatTile';
import { Search, Pencil, UserPlus, UserCircle2, Users, ClipboardList, CalendarCheck, Link2, Home, Award, PieChart, StickyNote, User, Phone } from 'lucide-react';
import type { CounselingRecord, HomeVisitRecord, CaseConferenceRecord } from '../../types';
import type { ProgramRecord } from '../../constants/program';
import { isScholarshipReceived, type ResourceRecord } from '../../constants/resource';
import { readData, writeData, readAttachmentBytes } from '../../lib/storage';
import { computeHouseholdQualLabel, isQualified60, isTargetStudent } from '../../lib/householdQual';
import { afterSchoolSummary, ALL_COLS, isCaseManaged, EMPTY_DETAIL, EMPTY_GRADE_INFO } from '../../constants/student';
import { byGradeClsNumName } from '../../lib/sortOrder';
import { auth } from '../../firebase';
import { formatPhone, inputS, type FullStudent } from '../studentDetail/common';
import StudentDetail from '../StudentDetail';
import PageTitle from '../../components/ui/PageTitle';
import { Table, Th, Td, Tr, EmptyRow, Pager } from '../../components/ui/Table';
import { useListKeys, KeyHint } from './common';
import * as XLSX from 'xlsx';
import { buildStudentExportRows } from '../../lib/importStudentExcel';
import ActionButton from '../../components/ui/ActionButton';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import ImportKindPicker from '../../components/student/ImportKindPicker';
import ImportPreviewModal from '../../components/student/ImportPreviewModal';
import { useStudentImport } from '../../hooks/useStudentImport';
import Select from '../../components/ui/Select';
import LoadingPopup from '../../components/ui/LoadingPopup';
import { studentIdOf } from '../../lib/studentLink';
import DuplicateStudentsModal from '../../components/student/DuplicateStudentsModal';

// 컬러 디자인 전용 학생관리 화면 (레퍼런스 1번: 왼쪽 목록 + 오른쪽 프로필).
// 데이터는 읽기만 한다. 수정·추가는 기존 학생세부정보 화면(StudentDetail)을 그대로 띄우고,
// 열 설정·실적 체크 열(기존 학생정보 화면 StudentList)은 컬러 화면에 두지 않는다.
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
const selW: React.CSSProperties = { width: 'auto', minWidth: 90 }; // 필터 드롭다운 너비 (모양은 ui/Select)

const fmtDate = (d: string) => (d || '').slice(0, 10).replace(/-/g, '.');
const formatBirth = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 8);
  return d.length <= 4 ? d : d.length <= 6 ? `${d.slice(0, 4)}-${d.slice(4)}` : `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`;
};
const curGradeOf = (s: FullStudent) => s.currentGrade ?? (Number(s.grade) || 1);
const gradeInfoOf = (s: FullStudent) => s.gradeData?.[curGradeOf(s)];
const statusOf = (s: FullStudent) => s.enrollStatus ?? (s.enrolled === false ? '전학' : '재학');
const isPriority = isTargetStudent;
// 상담·가정방문은 학생 id 없이 이름(+학년/반)으로 연결된다. 학생세부정보와 같은 기준을 쓰되,
// 같은 이름 학생이 섞이지 않게 학년·반이 기록돼 있으면 함께 비교한다.

export const Avatar: React.FC<{ path?: string; size: number }> = ({ path, size }) => {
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
  const [students, setStudents] = useState<FullStudent[]>([]);
  const [counseling, setCounseling] = useState<CounselingRecord[]>([]);
  const [resources, setResources] = useState<ResourceRecord[]>([]);
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [visits, setVisits] = useState<HomeVisitRecord[]>([]);
  const [confs, setConfs] = useState<CaseConferenceRecord[]>([]);

  const [query, setQuery] = useState('');
  const [grade, setGrade] = useState('');
  const [cls, setCls] = useState('');
  const [support, setSupport] = useState<'' | 'priority' | 'general'>('priority');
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
  const [dupOpen, setDupOpen] = useState(false);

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

  // 상담·가정방문이 누구 것인지 한 번만 정해 둔다 (학생 id, 예전 기록은 이름·학년·번호 — lib/studentLink).
  // 전에는 이름+지금 학년·반으로 찾아서 학년이 오르면 작년 기록이 안 보였다
  const counselOwner = useMemo(() => new Map(counseling.map(c => [c.id, studentIdOf(c, students)])), [counseling, students]);
  const visitOwner = useMemo(() => new Map(visits.map(v => [v.id, studentIdOf(v, students)])), [visits, students]);
  const lastCounsel = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of counseling) { const id = counselOwner.get(c.id); if (id && c.date > (map[id] ?? '')) map[id] = c.date; }
    return map;
  }, [counseling, counselOwner]);

  const selected = students.find(s => s.id === selectedId) ?? filtered[0] ?? null;
  // 엑셀 저장: 기존 학생정보 화면과 같은 열, 지금 필터로 걸러진 학생만
  const exportExcel = () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(buildStudentExportRows(filtered)), '학생명단');
    XLSX.writeFile(wb, '학생명단.xlsx');
  };
  const cursorId = useListKeys(filtered.map(s => s.id), selected?.id, setSelectedId, { enabled: detailId === undefined && !studentImport.preview && alertMsg === null, pageSize: PAGE_SIZE, onPage: setPage });

  const activities = useMemo<Activity[]>(() => {
    if (!selected) return [];
    const list: Activity[] = [];
    counseling.filter(c => counselOwner.get(c.id) === selected.id)
      .forEach(c => list.push({ date: c.date, kind: '상담', text: c.content || c.counselingType || '상담 기록' }));
    confs.filter(c => c.subjectStudentId ? c.subjectStudentId === selected.id : c.participantStudentIds?.includes(selected.id))
      .forEach(c => list.push({ date: c.date, kind: '사례회의', text: [c.kind, c.topic].filter(Boolean).join(' · ') }));
    programs.filter(p => p.participantStudentIds?.includes(selected.id))
      .forEach(p => list.push({ date: p.sessionDates?.[0] ?? '', kind: '프로그램', text: p.name }));
    resources.filter(r => r.studentId === selected.id)
      .forEach(r => list.push({ date: r.appliedDate, kind: '자원연계', text: [r.orgName, r.content].filter(Boolean).join(' · ') }));
    visits.filter(v => visitOwner.get(v.id) === selected.id)
      .forEach(v => list.push({ date: v.date, kind: '가정방문', text: [v.visitType, v.purpose].filter(Boolean).join(' · ') }));
    return list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [selected, counseling, confs, programs, resources, visits, counselOwner, visitOwner]);

  const counts = useMemo(() => {
    const c = Object.fromEntries(KINDS.map(k => [k, 0])) as Record<Kind, number>;
    activities.forEach(a => { c[a.kind]++; });
    return c;
  }, [activities]);

  return (
    <div>
      <div style={{ padding: '24px 28px' }}>
      <PageTitle title="학생현황 및 조회" breadcrumb={['학생관리', '학생현황 및 조회']} actions={<>
        <input ref={importFileRef} type="file" style={{ display: 'none' }} onChange={studentImport.onFileChange} />
        <ActionButton variant="secondary" onClick={() => setDupOpen(true)}>중복 찾기</ActionButton>
        <ActionButton variant="secondary" onClick={exportExcel}>엑셀 저장</ActionButton>
        <span data-tour="student-import" style={{ display: 'inline-flex' }}><ActionButton variant="secondary" onClick={studentImport.openPicker}>학생 불러오기</ActionButton></span>
        <span data-tour="student-add" style={{ display: 'inline-flex' }}><ActionButton variant="primary" onClick={() => setDetailId(null)}><UserPlus size={13} style={{ marginRight: 4, verticalAlign: -2 }} />학생 추가</ActionButton></span>
      </>} />

      {/* 검색·필터 줄: 학년 · 반 · 성별 · 대상구분 · 재학상태 */}
      <div data-tour="page-filter" style={{ ...card, padding: '12px 14px', display: 'flex', alignItems: 'center', columnGap: 24, rowGap: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: '0 1 320px', minWidth: 200, height: 30, padding: '0 10px', border: '1px solid var(--border)', borderRadius: 6 }}>
          <Search size={13} color="var(--text-muted)" />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="학생 이름 또는 연락처를 입력하세요."
            style={{ flex: 1, minWidth: 0, border: 'none', background: 'transparent', fontSize: 12, color: 'var(--text)' }} />
        </div>
        <Labeled label="학년"><Select value={grade} onChange={v => { setGrade(v); setCls(''); }} style={selW} options={[{ value: '', label: '전체' }, ...grades.map(g => ({ value: String(g), label: `${g}학년` }))]} /></Labeled>
        <Labeled label="반"><Select value={cls} onChange={setCls} style={selW} options={[{ value: '', label: '전체' }, ...classes.map(c => ({ value: String(c), label: `${c}반` }))]} /></Labeled>
        <Labeled label="성별"><Select value={gender} onChange={setGender} style={selW} options={[{ value: '', label: '전체' }, { value: '남', label: '남' }, { value: '여', label: '여' }]} /></Labeled>
        <Labeled label="대상구분"><Select value={support} onChange={setSupport} style={selW} options={[{ value: '' as typeof support, label: '전체' }, { value: 'priority' as typeof support, label: '대상' }, { value: 'general' as typeof support, label: '일반' }]} /></Labeled>
        <Labeled label="재학상태"><Select<EnrollFilter> value={enroll} onChange={setEnroll} style={selW} options={[{ value: 'enrolled', label: '재학' }, { value: 'transfer', label: '전학·유예' }, { value: 'graduated', label: '졸업' }, { value: 'all', label: '전체' }]} /></Labeled>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(360px, 5fr) 7fr', gap: 12, alignItems: 'start', marginTop: 12 }}>
        {/* 학생 목록 */}
        <div data-tour="student-table" style={{ ...card, padding: 12, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <span style={{ fontSize: 12, color: 'var(--text)' }}>총 <b style={{ color: 'var(--primary)' }}>{filtered.length}</b>명</span>
            <KeyHint />
          </div>
          <Table>
            <thead><tr>{['학년', '반', '번호', '이름', '대상구분', '최근 상담일', '사례관리'].map(h => <Th key={h}>{h}</Th>)}</tr></thead>
            <tbody>
              {pageRows.map(s => (
                <Tr key={s.id} selected={selected?.id === s.id} active={cursorId === s.id} onClick={() => setSelectedId(s.id)}>
                  <Td>{s.grade}</Td>
                  <Td>{s.cls}</Td>
                  <Td>{s.num}</Td>
                  <Td style={{ fontWeight: 600 }}>{s.name}</Td>
                  <Td>{isPriority(s) ? pill('tone-success', '대상') : pill('tone-neutral', '일반')}</Td>
                  <Td style={{ color: 'var(--text-muted)' }}>{fmtDate(lastCounsel[s.id] ?? '') || '-'}</Td>
                  <Td>{isCaseManaged(gradeInfoOf(s)) ? '○' : '-'}</Td>
                </Tr>
              ))}
              {pageRows.length === 0 && <EmptyRow colSpan={7}>조건에 맞는 학생이 없습니다.</EmptyRow>}
            </tbody>
          </Table>
          <Pager page={page} pageCount={pageCount} onChange={setPage} />
        </div>

        {/* 프로필 패널 */}
        {selected ? <ProfilePanel s={selected} students={students} activities={activities} counts={counts}
          scholarships={resources.filter(r => r.studentId === selected.id && isScholarshipReceived(r)).length} tab={tab} setTab={setTab} onEdit={() => setDetailId(selected.id)} onSaved={load} />
          : <div style={{ ...card, padding: 40, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>학생을 선택하세요.</div>}
      </div>

      {detailId !== undefined && (
        <StudentDetail studentId={detailId} initialName="" onBack={() => setDetailId(undefined)} onUpdated={load} onNavigateToHomeVisit={onNavigateToHomeVisit} />
      )}
      {studentImport.picking && (
        <ImportKindPicker onPick={k => studentImport.choose(k, importFileRef.current)} onClose={studentImport.closePicker} />
      )}
      {studentImport.preview && (
        <ImportPreviewModal data={studentImport.preview} onConfirm={studentImport.confirm} onCancel={studentImport.cancel} confirming={studentImport.importing} />
      )}
      <LoadingPopup open={studentImport.busy} message={studentImport.busyMessage} />
      {dupOpen && <DuplicateStudentsModal onClose={() => setDupOpen(false)} onChanged={load} />}
      <ConfirmDialog open={alertMsg !== null} title="학생정보" hideCancel confirmVariant="primary"
        message={alertMsg ?? ''} onConfirm={() => setAlertMsg(null)} />
      </div>
    </div>
  );
}

const Labeled: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>{label}{children}</label>
);


const ProfilePanel: React.FC<{
  s: FullStudent; students: FullStudent[]; activities: Activity[]; counts: Record<Kind, number>; scholarships: number;
  tab: '전체' | Kind; setTab: (t: '전체' | Kind) => void; onEdit: () => void; onSaved: () => void;
}> = ({ s, students, activities, counts, scholarships, tab, setTab, onEdit, onSaved }) => {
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

  // 기본정보 바로 수정: 연락처·생년월일·성별·보호자·주소만. 학생 상세와 같은 자리(현재 학년 gradeData·가족관계 주양육자)에 저장한다
  type Form = { studentPhone: string; birthDate: string; gender: string; gName: string; gRelation: string; gPhone: string; address: string };
  const formOf = (): Form => ({
    studentPhone: gi?.studentPhone || s.studentPhone || '', birthDate: s.birthDate ?? '', gender: s.gender ?? '',
    gName: guardian?.name ?? '', gRelation: guardian?.relation ?? '', gPhone: guardianPhone, address: gi?.address ?? '',
  });
  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => { setForm(null); }, [s.id]);
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value;
    setForm(f => f && ({ ...f, [k]: k === 'studentPhone' || k === 'gPhone' ? formatPhone(v) : k === 'birthDate' ? formatBirth(v) : v }));
  };
  const save = async () => {
    if (!form) return;
    setSaving(true);
    try {
      const all = await readData<FullStudent>('students.json');
      const cur = curGradeOf(s);
      const next = all.map(x => {
        if (x.id !== s.id) return x;
        const g = { ...EMPTY_GRADE_INFO, ...x.gradeData?.[cur], studentPhone: form.studentPhone, guardianPhone: form.gPhone, address: form.address };
        const fam = x.detail?.familyMembers ?? [];
        const target = fam.find(m => m.isPrimary) ?? fam[0];
        // 가족관계 표가 비어 있으면 이름이나 관계를 적었을 때만 주양육자를 새로 만든다 (전화만 있으면 학년 정보에만)
        const hasGuardian = form.gName || form.gRelation;
        const familyMembers = target
          ? fam.map(m => m.id === target.id ? { ...m, name: form.gName, relation: form.gRelation, contact: form.gPhone } : m)
          : hasGuardian ? [{ id: `fam-${Date.now()}`, name: form.gName, relation: form.gRelation, age: '', job: '', cohabiting: true, contact: form.gPhone, note: '', isPrimary: true }] : fam;
        const familyChanged = JSON.stringify(familyMembers) !== JSON.stringify(fam);
        return {
          ...x, birthDate: form.birthDate, gender: (form.gender || x.gender) as FullStudent['gender'],
          // 목록 표의 연락처 열은 현재 학년 값을 그대로 비춘다 (학생 상세 저장과 같게)
          studentPhone: form.studentPhone, contact: form.gPhone,
          gradeData: { ...x.gradeData, [cur]: g },
          detail: { ...EMPTY_DETAIL(), ...x.detail, familyMembers, familyUpdatedAt: familyChanged ? new Date().toISOString().slice(0, 10) : (x.detail?.familyUpdatedAt ?? '') },
        };
      });
      await writeData('students.json', next);
      setForm(null);
      onSaved();
    } finally {
      setSaving(false);
    }
  };
  const inp = (k: keyof Form, placeholder: string, width?: number) => (
    <input value={form?.[k] ?? ''} onChange={set(k)} placeholder={placeholder} style={{ ...inputS, width: width ?? '100%', minWidth: 0 }} />
  );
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
    return `var(--cat-${KIND_CAT[k]}-chart, var(--primary)) ${from}deg ${acc}deg`;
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
        <div data-tour="student-edit" style={{ marginLeft: 'auto' }}>
          <ActionButton variant="secondary" onClick={onEdit}><Pencil size={12} style={{ marginRight: 4, verticalAlign: -2 }} />상세·수정</ActionButton>
        </div>
      </div>

      {/* 기본정보 3 : 요약 2, 화면 배율을 키워 좁아지면 요약을 아래 줄로 */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        {/* 기본정보 */}
        <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--r-8)', padding: 12, flex: '3 1 0', minWidth: 420 }}>
          <CardTitle icon={<User size={14} />} title="기본정보" extra={form ? (
            <span style={{ display: 'flex', gap: 6 }}>
              <ActionButton variant="secondary" onClick={() => setForm(null)} disabled={saving}>취소</ActionButton>
              <ActionButton variant="primary" onClick={save} disabled={saving}>{saving ? '저장 중…' : '저장'}</ActionButton>
            </span>
          ) : (
            <button onClick={() => setForm(formOf())} title="기본정보 바로 수정" aria-label="기본정보 수정"
              style={{ display: 'flex', padding: 4, border: 'none', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer' }}>
              <Pencil size={14} />
            </button>
          )} />
          {form ? (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 16, rowGap: 8 }}>
            {row('성명', s.name)}
            {row('학년/반', <>{s.grade}학년 {s.cls}반{s.num ? ` ${s.num}번` : ''}</>)}
            {row('연락처', inp('studentPhone', '010-0000-0000'))}
            {row('생년월일/성별', <span style={{ display: 'flex', gap: 4 }}>
              {inp('birthDate', '0000-00-00', 96)}
              <Select variant="sm" value={form.gender} onChange={v => setForm(f => f && ({ ...f, gender: v }))} style={{ width: 52 }}
                options={[{ value: '', label: '-' }, { value: '남', label: '남' }, { value: '여', label: '여' }]} />
            </span>)}
            {row('보호자', <span style={{ display: 'flex', gap: 4 }}>{inp('gName', '이름')}{inp('gRelation', '관계', 56)}</span>)}
            {row('보호자 전화', inp('gPhone', '010-0000-0000'))}
            <div style={{ gridColumn: '1 / -1' }}>{row('주소', inp('address', '주소'))}</div>
            <div style={{ gridColumn: '1 / -1', fontSize: 11, color: 'var(--text-muted)' }}>가구자격·가정유형·형제/자매·방과후 활동은 '상세·수정'에서 고쳐요.</div>
          </div>
          ) : (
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
          )}
        </div>
        {/* 지원현황 요약 */}
        <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--r-8)', padding: 12, flex: '2 1 0', minWidth: 240 }}>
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
          <Table fixed>
            <thead><tr><Th style={{ width: 80 }}>일자</Th><Th style={{ width: 70 }}>구분</Th><Th>내용</Th></tr></thead>
            <tbody>
              {shown.map((a, i) => (
                <tr key={i}>
                  <Td>{fmtDate(a.date) || '-'}</Td>
                  <Td>{pill(`cat-${KIND_CAT[a.kind]}`, a.kind)}</Td>
                  <Td style={{ textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.text}</Td>
                </tr>
              ))}
              {shown.length === 0 && <EmptyRow colSpan={3}>기록이 없습니다.</EmptyRow>}
            </tbody>
          </Table>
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
                    <span style={{ width: 8, height: 8, borderRadius: 'var(--r-2)', background: `var(--cat-${KIND_CAT[k]}-chart, var(--primary))` }} />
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
