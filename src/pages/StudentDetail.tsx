import React, { useState, useEffect, useRef } from 'react';
import { auth } from '../firebase';
import { readData, writeData } from '../lib/storage';
import { printSection } from '../lib/print';
import type { Student, GradeInfo, StudentDetailExtra, CounselingRecord, HomeVisitRecord, TeacherRosterEntry, CaseConferenceRecord, ProcessLogRecord, MonitoringRecord } from '../types';
import { loadTeacherRoster, backfillGradeTeachers } from '../lib/teacherRoster';
import { EMPTY_GRADE_INFO, EMPTY_DETAIL } from '../constants/student';
import { cardS, type FullStudent } from './studentDetail/common';
import { FamilyAfterSchoolSection, ComprehensiveAssessmentSection, StudentSummaryCard } from './studentDetail/AssessmentSection';
import { BasicInfoCard, FamilyAreaCard, OpinionNoteCard } from './studentDetail/BasicInfoSection';
import { SchoolRegionServiceCard, SchoolLifeCard } from './studentDetail/SchoolSection';
import {
  ConsentCard, PlanAttachmentCard, InterventionPlanCard,
  ServiceCountCard, ProcessLogCard, MonitoringSummaryCard, CaseConferenceCard,
} from './studentDetail/PlanSection';
import { MonitoringRoundCard, MidCheckReportCard } from './studentDetail/MidCheckSection';
import { CaseProgressCard, ProgressReferenceCard, CloseReportCard } from './studentDetail/EvalSection';
import { CaseConfListCard, CaseConfFormCard, ParticipantPanel } from './studentDetail/CaseConfSection';
import AddCounselingModal from '../components/student/AddCounselingModal';
import ResourceModal from '../components/resource/ResourceModal';
import { EMPTY_RESOURCE_FORM, isScholarshipReceived } from '../constants/resource';
import type { ProgramRecord } from '../constants/program';
import type { ResourceRecord } from '../constants/resource';
import ActionButton from '../components/ui/ActionButton';
import ConfirmDialog, { discardProps } from '../components/ui/ConfirmDialog';
import { loadWelfareServiceItems, groupByCategory } from '../lib/welfareServiceItems';
import { computeHouseholdQualLabel } from '../lib/householdQual';
import { useUnsavedGuard } from '../hooks/useUnsavedGuard';
import { studentIdOf, belongsTo } from '../lib/studentLink';

export type PageTab = 'basic' | 'assessment' | 'caseconf' | 'plan' | 'midcheck' | 'eval';

interface Props {
  studentId: string | null; // null이면 신규 학생 입력 모드
  onBack: () => void;
  onUpdated: (saved?: FullStudent) => void;
  initialName?: string; // 신규 학생 입력 모드에서 이름을 미리 채워둘 때 사용
  onNavigateToHomeVisit?: (recordId: string) => void; // 가정방문 기록지 '이동' 버튼 - 가정방문 페이지로 이동해 해당 기록을 연다
  initialTab?: PageTab; // 처음 열 탭 (집중지원 학생의 칸별 수정 버튼)
}

export const EMPTY_NEW_STUDENT = (): FullStudent => ({
  id: '', grade: '1', cls: '', num: '', name: '', gender: '남',
  manageType: '', householdQual: '', incomeRatio: '',
  welfare_생계: false, welfare_의료: false, welfare_주거: false, welfare_교육: false,
  welfare_한부모: false, welfare_차상위: false, welfare_학교장: false, welfare_국가유형: false,
  welfare_다문화: false, welfare_조손: false, welfare_특수: false, welfare_기타: false,
  welfare_다자녀: false, welfare_탈북: false, welfare_소년소녀: false,
  welfare_보훈대상: false, welfare_난민: false,
  welfare_위탁: false, welfare_외국인: false, welfare_한부모가정: false,
  risk_기초학력: false,
  risk_미달: false, risk_정서: false, risk_스마트폰: false, risk_인터넷: false,
  risk_가족수: '', risk_형제수: '', risk_SR: false, risk_기타: false,
  siblings: '', scholarship: false, programCount: '',
  afterSchool: '', homeVisit: '', summary: '', enrolled: true,
  currentGrade: 1, gradeData: { 1: { ...EMPTY_GRADE_INFO } },
  detail: EMPTY_DETAIL(),
});

// 사례관리(W'er/Agt) 또는 프로그램관리(PM) 역할이 선택된 경우에만 사례회의/계획/중간점검/평가 탭 노출
const BASE_PAGE_TABS: Array<{ key: PageTab; label: string }> = [
  { key: 'basic', label: '기본정보' },
  { key: 'assessment', label: '기초조사 · 사정' },
];
const ROLE_PAGE_TABS: Array<{ key: PageTab; label: string }> = [
  { key: 'caseconf', label: '사례회의' },
  { key: 'plan', label: '계획·과정기록' },
  { key: 'midcheck', label: '모니터링·중간점검' },
  { key: 'eval', label: '평가·종결' },
];

// ─── 메인 컴포넌트 ───────────────────────────────────────────────────────────────

export default function StudentDetail({ studentId, onBack, onUpdated, initialName, onNavigateToHomeVisit, initialTab }: Props) {
  const isNew = studentId === null;
  const [record, setRecord]   = useState<FullStudent | null>(null);
  const [draft, setDraft]     = useState<FullStudent | null>(null);
  const [editMode, setEditMode] = useState(false); // 기본정보 영역 수정 중
  const [familyEdit, setFamilyEdit] = useState(false); // 가족 영역(가족관계 표) 수정 중
  const [saving, setSaving]   = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [resources, setResources] = useState<ResourceRecord[]>([]);
  const [programs, setPrograms]   = useState<ProgramRecord[]>([]);
  const [counseling, setCounseling] = useState<CounselingRecord[]>([]);
  const [homeVisits, setHomeVisits] = useState<HomeVisitRecord[]>([]);
  const [caseConferences, setCaseConferences] = useState<CaseConferenceRecord[]>([]);
  const [processLogs, setProcessLogs] = useState<ProcessLogRecord[]>([]);
  const [monitoringRecords, setMonitoringRecords] = useState<MonitoringRecord[]>([]);
  const [studentDirectory, setStudentDirectory] = useState<FullStudent[]>([]);
  const [welfareCategories, setWelfareCategories] = useState<{ label: string; items: string[]; description?: string }[]>([]);
  const [teacherRoster, setTeacherRoster] = useState<TeacherRosterEntry[]>([]);

  // 항상 편집 가능 항목의 debounce 저장용
  const flushTimer = useRef<number | undefined>(undefined);
  const pendingRecord = useRef<FullStudent | null>(null);
  const cancelPendingFlush = () => { clearTimeout(flushTimer.current); pendingRecord.current = null; };

  const [activeGrade, setActiveGrade]     = useState(1);
  const [familyTab, setFamilyTab]         = useState('가족관계');
  const [pageTab, setPageTab]             = useState<PageTab>(initialTab ?? 'basic');

  const load = async () => {
    const uid = auth.currentUser?.uid;
    // 로그인 정보가 아직 없으면 무한 로딩에 빠지지 않도록 안내하고 끝낸다
    if (!uid) { setLoadError('로그인 정보를 확인할 수 없습니다. 프로그램을 다시 실행해주세요.'); setLoading(false); return; }
    setLoading(true);
    setLoadError('');
    try {
    const [allStudents, allRes, allProgs, allCouns, allVisits, allCaseConfs, allProcessLogs, allMonitoring, welfareItems, roster] = await Promise.all([
      readData<FullStudent>('students.json'),
      readData<ResourceRecord & { userId: string }>('resources.json'),
      readData<ProgramRecord>('programs.json'),
      readData<CounselingRecord>('counseling.json'),
      readData<HomeVisitRecord>('homeVisit.json'),
      readData<CaseConferenceRecord>('caseconference.json'),
      readData<ProcessLogRecord>('processlog.json'),
      readData<MonitoringRecord>('monitoring.json'),
      loadWelfareServiceItems(uid),
      loadTeacherRoster(uid),
    ]);
    setWelfareCategories(groupByCategory(welfareItems));
    setTeacherRoster(roster);
    setStudentDirectory(allStudents.filter(s => (s as any).userId === uid || (s as any).userId === ''));

    if (isNew) {
      const fresh = EMPTY_NEW_STUDENT();
      if (initialName?.trim()) fresh.name = initialName.trim();
      setRecord(fresh);
      setDraft(fresh);
      setEditMode(true);
      setActiveGrade(1);
      setResources([]);
      setPrograms([]);
      setCounseling([]);
      setHomeVisits([]);
      setCaseConferences([]);
      setProcessLogs([]);
      setMonitoringRecords([]);
      setLoading(false);
      return;
    }

    let found = allStudents.find(s => s.id === studentId) ?? null;
    if (found) {
      const baseGrade = found.currentGrade ?? (Number(found.grade) || 1);
      const thisYear = new Date().getFullYear();
      let dirty = false;

      // 예전에 등록돼 담임교사가 비어 있는 학생은, 담임교사 명단에서 찾아 소급해 채운다.
      const { gradeData: filledGradeData, changed } = backfillGradeTeachers(
        found.gradeData, roster, g => thisYear - (baseGrade - g),
      );
      if (changed) { found = { ...found, gradeData: filledGradeData }; dirty = true; }

      // 관리유형 알약(현재 학년 role)이 학생목록 표의 관리유형 열에 반영되지 않은 기존 학생 보정
      const curRole = found.gradeData?.[baseGrade]?.role ?? '';
      if (curRole && found.manageType !== curRole) { found = { ...found, manageType: curRole }; dirty = true; }

      // 예전엔 학생자격 한부모와 가정유형 한부모가 같은 필드였다. 분리하면서, 기존에 한부모로
      // 체크돼 있던 학생은 가정유형 한부모도 켜진 상태를 유지시킨다(이후엔 각각 따로 끄고 켤 수 있음).
      if (found.welfare_한부모 && found.welfare_한부모가정 === undefined) {
        found = { ...found, welfare_한부모가정: true }; dirty = true;
      }

      if (dirty) await writeData('students.json', allStudents.map(s => s.id === studentId ? found! : s));
    }
    setRecord(found);
    setActiveGrade(found?.currentGrade ?? Number(found?.grade) ?? 1);
    setResources(allRes.filter(r => (r.userId === uid || r.userId === '') && r.studentId === studentId));
    setPrograms(allProgs.filter(p => (p.userId === uid || p.userId === '') && p.participantStudentIds?.includes(studentId)));
    // 상담·가정방문은 학생 id로(예전 기록은 이름·학년·번호로) 찾는다 — 동명이인이 섞이지 않게 (lib/studentLink)
    const mine = allStudents.filter(s => (s as any).userId === uid || (s as any).userId === '');
    setCounseling(allCouns.filter(c => c.userId === uid && belongsTo(c, studentId, mine)));
    setHomeVisits(allVisits.filter(v => v.userId === uid && belongsTo(v, studentId, mine)));
    // 이 학생을 다룬 회의를 보여준다. subjectStudentId가 생기기 전에 저장된 기록은
    // 대상 학생이 참여자에 들어가 있으므로 그쪽으로 함께 찾는다.
    setCaseConferences(allCaseConfs.filter(c => c.userId === uid && (
      c.subjectStudentId ? c.subjectStudentId === studentId : c.participantStudentIds.includes(studentId)
    )));
    setProcessLogs(allProcessLogs.filter(p => p.userId === uid && p.studentId === studentId));
    setMonitoringRecords(allMonitoring.filter(m => m.userId === uid && m.studentId === studentId));
    } catch (e) {
      // 저장 폴더의 파일을 읽지 못하는 경우(맥 저장공간 최적화로 내용이 비워진 경우 등)
      console.error(e);
      setLoadError('데이터 파일을 읽지 못했습니다.\n문서 폴더의 boksil-data 폴더 파일이 클라우드로 옮겨졌거나 저장공간이 부족할 수 있습니다.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [studentId]);

  // 저장 안 한 편집이 있으면 사이드바 이동 시 App이 확인 팝업을 띄우도록 등록
  const navDirty = editMode && JSON.stringify(draft) !== JSON.stringify(record);
  useUnsavedGuard(navDirty);

  // 학교 및 지역서비스 영역의 + 버튼으로 여는 추가 팝업.
  // 상담일지·자원연계 페이지와 같은 컴포넌트를 그대로 쓰고 저장 위치도 동일하다.
  const [addCounselingOpen, setAddCounselingOpen] = useState(false);
  const [addResource, setAddResource] = useState<ResourceRecord | null>(null);

  // 학생 세부정보에서 연 팝업이므로 보고 있는 학생을 미리 채워 둔다.
  // 학년·반·번호는 저장 로직(handleSave)과 같이 "현재 학년" 기준으로 묶어,
  // 지난 학년 탭을 열어 둔 채 추가해도 서로 다른 학년의 값이 섞이지 않게 한다.
  // 조회 화면이 그려진 뒤(= cur 확정 후) 호출되므로 훅이 아니라 일반 함수로 둔다
  const buildStudentSnapshot = () => {
    // 아직 저장 전인 신규 학생은 학생목록에 없어 기록을 연결할 수 없으므로 채우지 않는다
    if (!cur || isNew) return null;
    const curGrade = cur.currentGrade ?? activeGrade;
    const curGd = cur.gradeData?.[curGrade] ?? EMPTY_GRADE_INFO;
    return {
      studentId: studentId ?? '',
      name: cur.name ?? '',
      grade: String(curGrade ?? cur.grade ?? ''),
      cls: curGd.class != null ? String(curGd.class) : (cur.cls ?? ''),
      num: curGd.number != null ? String(curGd.number) : (cur.num ?? ''),
      householdQual: cur.householdQual ?? '',
    };
  };

  const openAddResource = () => {
    const uid = auth.currentUser?.uid;
    const snap = buildStudentSnapshot();
    if (!uid || !snap) return;
    setAddResource({
      ...EMPTY_RESOURCE_FORM(), id: `res-${Date.now()}`, userId: uid,
      studentId: snap.studentId, name: snap.name,
      grade: snap.grade, cls: snap.cls,
      householdQual: snap.householdQual,
    } as ResourceRecord);
  };

  const saveResource = async (saved: ResourceRecord[]) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const all = await readData<ResourceRecord & { userId: string }>('resources.json');
    const ids = new Set(saved.map(r => r.id));
    await writeData('resources.json', [...all.filter(r => !ids.has(r.id)), ...saved.map(r => ({ ...r, userId: uid }))]);
    setAddResource(null);
    await load();
  };
  // 사례회의 폼에서 선택 중인 참여자 - 새 학생 페이지로 이동하면 기본으로 현재 학생을 참여자에 넣어둔다
  // 참여자는 실제로 회의에 참석한 사람만 담는다(대상 학생은 subjectStudentId로 따로 저장)
  const [confParticipantIds, setConfParticipantIds] = useState<string[]>([]);
  const [confParticipantAdults, setConfParticipantAdults] = useState<string[]>([]);
  // 학생이 바뀌면 입력 중이던 참여자를 비운다. 대상 학생은 subjectStudentId로 따로 저장되므로 여기 넣지 않는다
  useEffect(() => { setConfParticipantIds([]); setConfParticipantAdults([]); }, [studentId]);

  // 역할이 없는데 역할 전용 탭이 열려 있으면 기본정보로 되돌린다.
  // 탭 노출 조건과 같은 값(수정 중이면 draft)을 봐야 한다. record만 보면
  // 방금 고른 역할이 아직 저장 전이라, 탭을 눌러도 곧바로 되돌아간다.
  useEffect(() => {
    const source = editMode ? draft : record;
    const gd = (source?.gradeData ?? {})[activeGrade];
    // 불러오기 전(source 없음)에는 그대로 둔다: 처음 열 탭(initialTab)이 사례 탭이어도 지워지지 않게
    if (source && !gd?.role && ROLE_PAGE_TABS.some(t => t.key === pageTab)) setPageTab('basic');
  }, [record, draft, editMode, activeGrade, pageTab]);

  const startEdit = () => { setDraft(record ? JSON.parse(JSON.stringify(record)) : null); setEditMode(true); };
  const cancelEdit = () => { setDraft(null); setEditMode(false); };

  const [pendingDuplicateSave, setPendingDuplicateSave] = useState(false);

  const [needName, setNeedName] = useState(false);
  const handleSave = async (skipDuplicateCheck = false) => {
    if (!draft) return;
    // 이름이 없으면 목록에 빈 줄이 생기고 상담·방문 기록도 이어지지 않아 막는다
    if (!draft.name?.trim()) { setNeedName(true); return; }
    cancelPendingFlush(); // draft를 통째로 저장하므로 대기 중인 자동저장은 취소(오래된 값으로 덮어쓰기 방지)
    setSaving(true);
    try {
      const uid = auth.currentUser?.uid;
      const all = await readData<FullStudent>('students.json');
      const now = new Date().toISOString().slice(0, 10);
      const curGrade = draft.currentGrade ?? activeGrade;
      const curGd = draft.gradeData?.[curGrade] ?? EMPTY_GRADE_INFO;
      // 관리유형 알약(현재 학년 role)을 학생목록 표의 관리유형 열(flat manageType)에 반영한다.
      // 알약을 이번에 바꿨거나 아직 관리유형이 비어 있을 때만 덮어써서, 목록에서 직접 입력한 값은 보존한다.
      const curRole = curGd.role ?? '';
      const prevCurRole = record?.gradeData?.[curGrade]?.role ?? '';
      const syncManageType = curRole !== prevCurRole || !(draft.manageType ?? '');
      const merged: FullStudent = {
        ...draft,
        id: isNew ? `s${Date.now()}` : draft.id,
        contact: curGd.guardianPhone ?? '',
        studentPhone: curGd.studentPhone ?? '',
        manageType: syncManageType ? curRole : (draft.manageType ?? ''),
        cls: curGd.class != null ? String(curGd.class) : (draft.cls ?? ''),
        num: curGd.number != null ? String(curGd.number) : (draft.num ?? ''),
        // 학생목록의 "현황요약" 열은 기본정보 영역 비고칸 내용을 그대로 보여준다
        summary: draft.detail?.note ?? '',
        detail: {
          ...EMPTY_DETAIL(),
          ...draft.detail,
          noteUpdatedAt: draft.detail?.note !== record?.detail?.note ? now : (draft.detail?.noteUpdatedAt || ''),
          familyUpdatedAt: JSON.stringify(draft.detail?.familyMembers) !== JSON.stringify(record?.detail?.familyMembers) ? now : (draft.detail?.familyUpdatedAt || ''),
          welfareOpinionUpdatedAt: draft.detail?.welfareOpinion !== record?.detail?.welfareOpinion ? now : (draft.detail?.welfareOpinionUpdatedAt || ''),
          teacherOpinionUpdatedAt: draft.detail?.teacherOpinion !== record?.detail?.teacherOpinion ? now : (draft.detail?.teacherOpinionUpdatedAt || ''),
          schoolOpinionUpdatedAt: draft.detail?.schoolOpinion !== record?.detail?.schoolOpinion ? now : (draft.detail?.schoolOpinionUpdatedAt || ''),
        },
      };
      if (isNew && !skipDuplicateCheck) {
        const isDuplicate = all.some(s => String(s.grade) === String(merged.grade) && String(s.cls) === String(merged.cls) && s.name === merged.name);
        if (isDuplicate) {
          setSaving(false);
          setPendingDuplicateSave(true);
          return;
        }
      }

      // 형제자매를 한쪽에서만 추가/삭제해도 상대방 학생 기록에도 똑같이 반영되도록 양쪽을 동기화
      const prevRefs = record?.detail?.siblingRefs ?? [];
      const nextRefs = merged.detail?.siblingRefs ?? [];
      const addedRefs = nextRefs.filter(r => !prevRefs.some(p => p.studentId === r.studentId));
      const removedRefs = prevRefs.filter(p => !nextRefs.some(r => r.studentId === p.studentId));
      const mirroredAll = (addedRefs.length === 0 && removedRefs.length === 0) ? all : all.map(s => {
        if (s.id === merged.id) return s;
        let siblingRefs = s.detail?.siblingRefs ?? [];
        const shouldRemove = removedRefs.some(r => r.studentId === s.id);
        const shouldAdd = addedRefs.some(r => r.studentId === s.id) && !siblingRefs.some(r => r.studentId === merged.id);
        if (!shouldRemove && !shouldAdd) return s;
        if (shouldRemove) siblingRefs = siblingRefs.filter(r => r.studentId !== merged.id);
        if (shouldAdd) siblingRefs = [...siblingRefs, { id: `sib-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, studentId: merged.id, relation: '' }];
        return { ...s, detail: { ...EMPTY_DETAIL(), ...s.detail, siblingRefs } };
      });

      if (isNew) {
        await writeData('students.json', [...mirroredAll, { ...merged, userId: uid }]);
      } else {
        await writeData('students.json', mirroredAll.map(s => s.id === studentId ? { ...s, ...merged } : s));
        // 이름을 고치면 예전 이름으로만 이어져 있던 상담·가정방문에 학생 id를 붙여 둔다 (안 그러면 이 학생에게서 사라져 보인다)
        if (record?.name && record.name !== merged.name && studentId) {
          const before = all.filter(s => s.userId === uid || s.userId === '');
          for (const file of ['counseling.json', 'homeVisit.json'] as const) {
            const recs = await readData<CounselingRecord | HomeVisitRecord>(file);
            const mark = (r: CounselingRecord | HomeVisitRecord) => r.userId === uid && !r.studentId && studentIdOf(r, before) === studentId;
            if (recs.some(mark)) await writeData(file, recs.map(r => mark(r) ? { ...r, studentId } : r));
          }
        }
      }
      setRecord(merged);
      setDraft(null);
      setEditMode(false);
      onUpdated(merged);
      if (isNew) onBack();
    } finally {
      setSaving(false);
    }
  };

  const handlePrint = () => {
    printSection('student-detail-print-area', `학생세부정보 - ${cur?.name ?? ''}`);
  };

  const handleSaveCaseConf = async (rec: Omit<CaseConferenceRecord, 'id' | 'userId'>) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const all = await readData<CaseConferenceRecord>('caseconference.json');
    const newRecord: CaseConferenceRecord = { ...rec, id: `cc${Date.now()}`, userId: uid };
    await writeData('caseconference.json', [...all, newRecord]);
    if (studentId && newRecord.subjectStudentId === studentId) setCaseConferences(prev => [...prev, newRecord]);
  };

  const handleDeleteCaseConf = async (id: string) => {
    const all = await readData<CaseConferenceRecord>('caseconference.json');
    await writeData('caseconference.json', all.filter(r => r.id !== id));
    setCaseConferences(prev => prev.filter(r => r.id !== id));
  };

  const handleAddProcessLog = async (rec: Omit<ProcessLogRecord, 'id' | 'userId' | 'studentId'>) => {
    const uid = auth.currentUser?.uid;
    if (!uid || !studentId) return;
    const all = await readData<ProcessLogRecord>('processlog.json');
    const newRecord: ProcessLogRecord = { ...rec, id: `pl${Date.now()}`, userId: uid, studentId };
    await writeData('processlog.json', [...all, newRecord]);
    setProcessLogs(prev => [...prev, newRecord]);
  };

  const handleDeleteProcessLog = async (id: string) => {
    const all = await readData<ProcessLogRecord>('processlog.json');
    await writeData('processlog.json', all.filter(r => r.id !== id));
    setProcessLogs(prev => prev.filter(r => r.id !== id));
  };

  const handleSaveMonitoring = async (rec: Omit<MonitoringRecord, 'id' | 'userId' | 'studentId' | 'round'>) => {
    const uid = auth.currentUser?.uid;
    if (!uid || !studentId) return;
    const all = await readData<MonitoringRecord>('monitoring.json');
    const round = all.filter(r => r.studentId === studentId).length + 1;
    const newRecord: MonitoringRecord = { ...rec, id: `mo${Date.now()}`, userId: uid, studentId, round };
    await writeData('monitoring.json', [...all, newRecord]);
    setMonitoringRecords(prev => [...prev, newRecord]);
  };

  const handleDeleteMonitoring = async (id: string) => {
    const all = await readData<MonitoringRecord>('monitoring.json');
    await writeData('monitoring.json', all.filter(r => r.id !== id));
    setMonitoringRecords(prev => prev.filter(r => r.id !== id));
  };

  const cur = editMode ? draft : record;

  const setDetail = <K extends keyof NonNullable<FullStudent['detail']>>(key: K, value: NonNullable<FullStudent['detail']>[K]) => {
    setDraft(prev => prev ? { ...prev, detail: { ...EMPTY_DETAIL(), ...prev.detail, [key]: value } } : prev);
  };

  // 수정 모드와 무관하게 즉시 저장 — 종합 사정 가형/나형 드롭다운 전용
  const handleAssessmentTypeChange = async (value: StudentDetailExtra['assessmentType']) => {
    if (!record) return;
    const merged: FullStudent = { ...record, detail: { ...EMPTY_DETAIL(), ...record.detail, assessmentType: value } };
    setRecord(merged);
    if (draft) setDraft(prev => prev ? { ...prev, detail: { ...EMPTY_DETAIL(), ...prev.detail, assessmentType: value } } : prev);
    const all = await readData<FullStudent>('students.json');
    await writeData('students.json', all.map(s => s.id === studentId ? merged : s));
  };

  // "항상 편집 가능" 항목 전용 - 수정 버튼과 무관하게 바로 반영/저장.
  // save=true면 즉시 저장(체크박스·드롭다운 등), save=false면 잠깐 뒤 저장(타이핑 중 debounce).
  // 신규 학생은 아직 파일에 없으니 상태만 바꾸고 초기 저장 때 함께 커밋된다.
  const persistRecord = (rec: FullStudent) => {
    pendingRecord.current = null;
    void (async () => {
      const all = await readData<FullStudent>('students.json');
      await writeData('students.json', all.map(s => s.id === rec.id ? { ...s, ...rec } : s));
      onUpdated(rec);
    })();
  };
  const patchNow = (mut: (s: FullStudent) => FullStudent, save = true) => {
    if (!record) return;
    const merged = mut(record);
    setRecord(merged);
    setDraft(prev => prev ? mut(prev) : prev);
    if (isNew || !studentId) return;
    clearTimeout(flushTimer.current);
    if (save) { persistRecord(merged); }
    else { pendingRecord.current = merged; flushTimer.current = window.setTimeout(() => persistRecord(merged), 500); }
  };
  // 저장 안 된 변경분이 남은 채로 화면을 벗어나면 즉시 저장
  useEffect(() => () => { clearTimeout(flushTimer.current); if (pendingRecord.current) persistRecord(pendingRecord.current); }, []);

  // detail.* 항상 편집 가능 항목용 - 타이핑은 debounce 저장, *UpdatedAt은 함께 갱신
  const DETAIL_STAMP: Partial<Record<keyof StudentDetailExtra, keyof StudentDetailExtra>> = {
    note: 'noteUpdatedAt', familyMembers: 'familyUpdatedAt',
    welfareOpinion: 'welfareOpinionUpdatedAt', teacherOpinion: 'teacherOpinionUpdatedAt', schoolOpinion: 'schoolOpinionUpdatedAt',
  };
  const autoDetail = <K extends keyof StudentDetailExtra>(key: K, value: StudentDetailExtra[K]) => {
    const stamp = DETAIL_STAMP[key];
    const now = new Date().toISOString().slice(0, 10);
    patchNow(s => ({ ...s, detail: { ...EMPTY_DETAIL(), ...s.detail, [key]: value, ...(stamp ? { [stamp]: now } : {}) } }), false);
  };
  // 여러 detail 필드를 한 번에 (React 상태 갱신이 비동기라 autoDetail을 연달아 부르면 앞 값이 유실됨)
  const patchDetail = (patch: Partial<StudentDetailExtra>) =>
    patchNow(s => ({ ...s, detail: { ...EMPTY_DETAIL(), ...s.detail, ...patch } }), false);
  const setField = <K extends keyof FullStudent>(key: K, value: FullStudent[K]) => {
    setDraft(prev => prev ? { ...prev, [key]: value } : prev);
  };
  const setGradeField = <K extends keyof GradeInfo>(grade: number, key: K, value: GradeInfo[K]) => {
    setDraft(prev => {
      if (!prev) return prev;
      const gd = prev.gradeData ?? {};
      return { ...prev, gradeData: { ...gd, [grade]: { ...EMPTY_GRADE_INFO, ...gd[grade], [key]: value } } };
    });
  };
  // 신규 학생 입력 중 학년을 바꾸면, 지금까지 입력한 반/담임교사 등(gradeData)이 새 학년 키로 옮겨가야
  // 입력한 내용을 잃지 않는다.
  const handleGradeChange = (newGrade: number) => {
    setDraft(prev => {
      if (!prev) return prev;
      const oldGrade = prev.currentGrade ?? activeGrade;
      const gd = prev.gradeData ?? {};
      const moved = gd[oldGrade] ?? EMPTY_GRADE_INFO;
      const rest = { ...gd };
      delete rest[oldGrade];
      return { ...prev, currentGrade: newGrade, grade: String(newGrade), gradeData: { ...rest, [newGrade]: moved } };
    });
    setActiveGrade(newGrade);
  };

  const [showCloseWarn, setShowCloseWarn] = useState(false);
  const handleClose = () => {
    if (navDirty) {
      setShowCloseWarn(true);
      return;
    }
    onBack();
  };

  if (loading || !cur) {
    return (
      <div style={{ position: 'fixed', top: 'var(--view-top)', left: 'var(--sidebar-width)', right: 0, bottom: 0, background: 'var(--bg)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {loading ? '불러오는 중...' : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, maxWidth: 460, textAlign: 'center' }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>
              {loadError ? '데이터를 불러오지 못했습니다' : '학생 정보를 찾을 수 없습니다.'}
            </div>
            {loadError && (
              <div style={{ fontSize: 10.5, color: 'var(--text-muted)', whiteSpace: 'pre-line', lineHeight: 1.6 }}>{loadError}</div>
            )}
            <div style={{ display: 'flex', gap: 8 }}>
              {loadError && <ActionButton variant="primary" onClick={load}>다시 시도</ActionButton>}
              <ActionButton variant="secondary" onClick={onBack}>닫기</ActionButton>
            </div>
          </div>
        )}
      </div>
    );
  }
  const detail = { ...EMPTY_DETAIL(), ...cur.detail };
  const gradeData = cur.gradeData ?? {};
  const gradeNums = Array.from(new Set([...Object.keys(gradeData).map(Number), activeGrade, cur.currentGrade ?? 0].filter(n => n > 0))).sort((a, b) => a - b);
  const gd = gradeData[activeGrade] ?? EMPTY_GRADE_INFO;
  const age = cur.birthDate ? (new Date().getFullYear() - Number(cur.birthDate.slice(0, 4)) + 1) : null;
  // 사례회의의 관련학생 - 이 학생 화면에서 쓰는 기록이므로 지금 보고 있는 학생이 곧 대상이다
  const caseConfSnap = buildStudentSnapshot();
  const caseConfSubject = caseConfSnap
    ? { id: caseConfSnap.studentId, name: caseConfSnap.name, grade: caseConfSnap.grade, cls: caseConfSnap.cls }
    : null;
  const thisYear = new Date().getFullYear();
  const baseGrade = cur.currentGrade ?? (Number(cur.grade) || activeGrade);
  const gradeYear = (g: number) => thisYear - (baseGrade - g);

  const qualified60 = (() => { const r = parseFloat(cur.incomeRatio || ''); return !isNaN(r) && r <= 60; })();
  const legalQualified = cur.welfare_생계 || cur.welfare_의료 || cur.welfare_주거 || cur.welfare_교육 || cur.welfare_한부모 || cur.welfare_차상위 || qualified60;
  const nonLegalWelfare = cur.welfare_국가유형 || cur.welfare_다문화 || cur.welfare_조손 || cur.welfare_특수 || cur.welfare_기타 ||
    cur.welfare_다자녀 || cur.welfare_탈북 || cur.welfare_소년소녀 || cur.welfare_보훈대상 || cur.welfare_난민 || cur.welfare_위탁 || cur.welfare_외국인;
  const isPotential = !legalQualified && !cur.welfare_학교장 && nonLegalWelfare;
  const isGeneralQual = !legalQualified && !cur.welfare_학교장 && !nonLegalWelfare;

  const curEnrollStatus: '전학' | '유예' | '재학' | '졸업' = cur.enrollStatus ?? (cur.enrolled === false ? '전학' : '재학');

  const boolField = (key: keyof Student) => !!(cur as any)[key];

  const computedHouseholdQual = computeHouseholdQualLabel(cur) || '—';

  // 가정유형 - 성격별 묶음으로 나눠 보여준다.
  // 라벨은 양식을 따르고 필드명은 기존 것을 그대로 쓴다:
  //   조부모=조손가정(welfare_조손) / 국가유공(welfare_국가유형) / 보훈대상(welfare_보훈대상)
  //   여기의 한부모는 가정형태(welfare_한부모가정)로, 수급자 줄의 법정 한부모급여와 별개다.
  const familyTypeGroups: Array<{ title: string; tooltip?: string; cols: Array<{ label: string; key: keyof Student; wrap?: boolean }> }> = [
    { title: '돌봄취약', tooltip: "'돌봄공백'과 '경제적취약성'이 발생하기 쉬운 가정입니다.\n기초생계지원과 방과후 돌봄, 정서적 멘토링이 우선적으로 필요한 가정입니다.", cols: [
      { label: '위탁', key: 'welfare_위탁' },
      { label: '조부모', key: 'welfare_조손' },
      { label: '한부모', key: 'welfare_한부모가정' },
    ] },
    { title: '이주배경', cols: [
      { label: '탈북', key: 'welfare_탈북' },
      { label: '난민', key: 'welfare_난민' },
      { label: '다문화', key: 'welfare_다문화' },
      { label: '외국인', key: 'welfare_외국인' },
    ] },
    { title: '예우', cols: [
      { label: '유공', key: 'welfare_국가유형' },
      { label: '보훈', key: 'welfare_보훈대상' },
    ] },
    { title: '양육가중', cols: [
      { label: '특수\n교육', key: 'welfare_특수', wrap: true },
      { label: '다자녀', key: 'welfare_다자녀' },
    ] },
    // 그림의 네 묶음에는 없지만, 빼면 세부정보에서 체크할 수 없어 따로 남긴다
    { title: '기타', cols: [
      { label: '기타\n대상', key: 'welfare_기타', wrap: true },
    ] },
  ];
  const computedFamilyType = familyTypeGroups.flatMap(g => g.cols).find(c => boolField(c.key))?.label.replace('\n', '') || '—';
  const computedGuardianRelation = detail.familyMembers.find(m => m.isPrimary)?.relation || '—';

  const autoProgramCount = programs.length;
  const autoScholarshipCount = resources.filter(isScholarshipReceived).length;

  return (
    <div data-help="student-detail" style={{ position: 'fixed', top: 'var(--view-top)', left: 'var(--sidebar-width)', right: 0, bottom: 0, background: 'var(--bg)', zIndex: 100, overflowY: 'auto', scrollbarGutter: 'stable' }}>
      <div id="student-detail-print-area" style={{ padding: '24px 28px 20px 28px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', flexShrink: 0, height: 60, boxSizing: 'border-box' }}>
          <div style={{ display: 'flex', alignItems: 'center', flex: 1 }}>
            <span onClick={handleClose} style={{ fontSize: 19, fontWeight: 700, color: 'var(--text)', cursor: 'pointer', lineHeight: 1 }}>{isNew ? '학생 신규입력' : '학생세부정보'}</span>
            <span style={{ fontSize: 11, color: 'var(--text-muted)', marginLeft: 12, lineHeight: 1 }}>
              <span onClick={handleClose} style={{ cursor: 'pointer' }}>학생관리</span> {'>'} <span onClick={handleClose} style={{ cursor: 'pointer' }}>학생정보</span> {'>'} {isNew ? '신규입력' : cur.name}
            </span>
            <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
              {isNew ? (
                <ActionButton variant="primary" onClick={() => handleSave()} disabled={saving}>{saving ? '저장 중...' : '저장'}</ActionButton>
              ) : (
                // 수정은 영역마다 오른쪽 위 연필 버튼으로 한다
                <ActionButton variant="secondary" onClick={handlePrint}>프린터</ActionButton>
              )}
              <ActionButton variant="secondary" onClick={handleClose}>닫기</ActionButton>
            </div>
          </div>
        </div>

        {/* 탭 - 머리말 바로 아래 가로줄. 선택한 탭이 아래 본문과 이어져 보이도록 밑선을 끊는다 */}
        <div data-tour="detail-tabs" style={{ display: 'flex', gap: 4, paddingLeft: 6, borderBottom: '1px solid var(--border)' }}>
          {(gd.role ? [...BASE_PAGE_TABS, ...ROLE_PAGE_TABS] : BASE_PAGE_TABS).map(t => {
            const on = pageTab === t.key;
            return (
              <button key={t.key} onClick={() => setPageTab(t.key)} style={{
                padding: '10px 22px', marginBottom: -1, cursor: 'pointer', fontFamily: 'inherit',
                fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap',
                border: '1px solid var(--border-strong)', borderBottomColor: on ? 'var(--card-bg, var(--surface))' : 'var(--border-strong)',
                borderRadius: '10px 10px 0 0',
                background: on ? 'var(--card-bg, var(--surface))' : '#D9DEE7',
                color: on ? 'var(--primary)' : '#495264',
              }}>
                {t.label}
              </button>
            );
          })}
        </div>

        {pageTab === 'basic' && (
        <div className="detail-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.05fr) minmax(0,0.95fr)', gridAutoRows: 'auto', gap: 14, marginTop: -3 }}>

          <BasicInfoCard
            cur={cur} detail={detail} editMode={editMode} isNew={isNew} studentId={studentId} studentDirectory={studentDirectory} welfareCategories={welfareCategories}
            setDetail={setDetail} setField={setField} setGradeField={setGradeField} handleGradeChange={handleGradeChange}
            activeGrade={activeGrade} gd={gd} gradeData={gradeData} gradeNums={gradeNums} gradeYear={gradeYear}
            curEnrollStatus={curEnrollStatus}
            computedHouseholdQual={computedHouseholdQual} computedFamilyType={computedFamilyType} computedGuardianRelation={computedGuardianRelation}
            autoProgramCount={autoProgramCount} autoScholarshipCount={autoScholarshipCount}
            familyTypeGroups={familyTypeGroups} boolField={boolField}
            qualified60={qualified60} isPotential={isPotential} isGeneralQual={isGeneralQual}
            teacherRoster={teacherRoster} patchNow={patchNow}
            edit={isNew ? undefined : { onEdit: startEdit, onCancel: cancelEdit, onSave: () => handleSave(), saving }}
          />

          {/* 오른쪽 열: 가족 영역 아래에 의견·비고 카드를 따로 쌓는다 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
            <FamilyAreaCard detail={detail} editMode={isNew || familyEdit} onToggleEdit={isNew ? undefined : () => setFamilyEdit(v => !v)} alwaysEdit setDetail={autoDetail} patchDetail={patchDetail}
              familyTab={familyTab} setFamilyTab={setFamilyTab} homeVisits={homeVisits} onNavigateToHomeVisit={onNavigateToHomeVisit} />
            <OpinionNoteCard detail={detail} patchDetail={patchDetail} />
          </div>

          <SchoolRegionServiceCard counseling={counseling} programs={programs} resources={resources} studentId={studentId}
            onAddCounseling={() => setAddCounselingOpen(true)} onAddResource={openAddResource} />

          <SchoolLifeCard detail={detail} editMode setDetail={autoDetail} />

        </div>
        )}

        {pageTab === 'assessment' && (
          <div className="detail-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.05fr) minmax(0,0.95fr)', gridAutoRows: 'auto', gap: 14, marginTop: -3 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <StudentSummaryCard
                detail={detail} editMode setDetail={autoDetail} cur={cur} gd={gd} age={age}
                studentDirectory={studentDirectory} studentId={studentId}
                computedHouseholdQual={computedHouseholdQual} computedFamilyType={computedFamilyType} computedGuardianRelation={computedGuardianRelation}
                autoProgramCount={autoProgramCount} autoScholarshipCount={autoScholarshipCount}
                gradeNums={gradeNums} gradeData={gradeData} gradeYear={gradeYear}
              />

              <FamilyAfterSchoolSection detail={detail} editMode setDetail={autoDetail} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <ComprehensiveAssessmentSection detail={detail} editMode setDetail={autoDetail} onTypeChange={handleAssessmentTypeChange} welfareCategories={welfareCategories} />
            </div>
          </div>
        )}

        {pageTab === 'plan' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: -3 }}>
            <div className="detail-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.05fr) minmax(0,0.95fr)', gap: 14 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <StudentSummaryCard
                  detail={detail} editMode setDetail={autoDetail} cur={cur} gd={gd} age={age}
                  studentDirectory={studentDirectory} studentId={studentId}
                  computedHouseholdQual={computedHouseholdQual} computedFamilyType={computedFamilyType} computedGuardianRelation={computedGuardianRelation}
                  autoProgramCount={autoProgramCount} autoScholarshipCount={autoScholarshipCount}
                  gradeNums={gradeNums} gradeData={gradeData} gradeYear={gradeYear}
                  showReferral={false}
                />
                <ConsentCard detail={detail} editMode setDetail={autoDetail} />
                <PlanAttachmentCard detail={detail} editMode setDetail={autoDetail} />
                <InterventionPlanCard detail={detail} editMode setDetail={autoDetail} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <ServiceCountCard resources={resources} />
                <ProcessLogCard fill detail={detail} editMode setDetail={autoDetail} records={processLogs} onAdd={handleAddProcessLog} onDelete={handleDeleteProcessLog} />
              </div>
            </div>

            <SchoolRegionServiceCard counseling={counseling} programs={programs} resources={resources} studentId={studentId}
            onAddCounseling={() => setAddCounselingOpen(true)} onAddResource={openAddResource} />

            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 14, alignItems: 'start' }}>
              <MonitoringSummaryCard records={monitoringRecords} />
              <CaseConferenceCard detail={detail} editMode setDetail={autoDetail} records={caseConferences} />
            </div>
          </div>
        )}

        {pageTab === 'midcheck' && (
          <div className="detail-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.05fr) minmax(0,0.95fr)', gap: 14, marginTop: -3 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <StudentSummaryCard
                detail={detail} editMode setDetail={autoDetail} cur={cur} gd={gd} age={age}
                studentDirectory={studentDirectory} studentId={studentId}
                computedHouseholdQual={computedHouseholdQual} computedFamilyType={computedFamilyType} computedGuardianRelation={computedGuardianRelation}
                autoProgramCount={autoProgramCount} autoScholarshipCount={autoScholarshipCount}
                gradeNums={gradeNums} gradeData={gradeData} gradeYear={gradeYear}
                showReferral={false}
              />
              <MonitoringRoundCard fill records={monitoringRecords} onDelete={handleDeleteMonitoring} editMode />
            </div>
            <MidCheckReportCard
              editMode
              studentLabel={cur ? `${cur.grade}학년 ${cur.cls}반 ${cur.name}` : ''}
              nextRound={monitoringRecords.length + 1}
              onSave={handleSaveMonitoring}
            />
          </div>
        )}

        {pageTab === 'eval' && (
          <div className="detail-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.05fr) minmax(0,0.95fr)', gap: 14, marginTop: -3 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <StudentSummaryCard
                detail={detail} editMode setDetail={autoDetail} cur={cur} gd={gd} age={age}
                studentDirectory={studentDirectory} studentId={studentId}
                computedHouseholdQual={computedHouseholdQual} computedFamilyType={computedFamilyType} computedGuardianRelation={computedGuardianRelation}
                autoProgramCount={autoProgramCount} autoScholarshipCount={autoScholarshipCount}
                gradeNums={gradeNums} gradeData={gradeData} gradeYear={gradeYear}
                showReferral={false}
              />
              <CaseProgressCard detail={detail} editMode setDetail={autoDetail} />
              <ProgressReferenceCard fill records={processLogs} />
            </div>
            <CloseReportCard detail={detail} editMode setDetail={autoDetail} studentLabel={cur ? `${cur.grade}학년 ${cur.cls}반 ${cur.name}` : ''} />
          </div>
        )}

        {pageTab === 'caseconf' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: -3 }}>
            <div className="detail-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.05fr) minmax(0,0.95fr)', gap: 14 }}>
              <StudentSummaryCard
                detail={detail} editMode setDetail={autoDetail} cur={cur} gd={gd} age={age}
                studentDirectory={studentDirectory} studentId={studentId}
                computedHouseholdQual={computedHouseholdQual} computedFamilyType={computedFamilyType} computedGuardianRelation={computedGuardianRelation}
                autoProgramCount={autoProgramCount} autoScholarshipCount={autoScholarshipCount}
                gradeNums={gradeNums} gradeData={gradeData} gradeYear={gradeYear}
                showReferral={false}
              />
              <CaseConfListCard fill records={caseConferences} studentDirectory={studentDirectory} onDelete={handleDeleteCaseConf} editMode />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 340px', gap: 14, alignItems: 'start' }}>
              <CaseConfFormCard
                editMode
                subjectStudent={caseConfSubject}
                participantStudentIds={confParticipantIds}
                participantAdults={confParticipantAdults}
                onSave={handleSaveCaseConf}
                onAfterSave={() => { setConfParticipantIds([]); setConfParticipantAdults([]); }}
              />
              <ParticipantPanel
                editMode
                studentDirectory={studentDirectory}
                studentIds={confParticipantIds}
                onChangeStudentIds={setConfParticipantIds}
                adults={confParticipantAdults}
                onChangeAdults={setConfParticipantAdults}
                onStudentCreated={s => setStudentDirectory(p => [...p, s])}
              />
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog open={showCloseWarn} title={isNew ? '학생 신규입력' : '학생세부정보'} {...discardProps('닫기')}
        onConfirm={() => { setShowCloseWarn(false); onBack(); }}
        onCancel={() => setShowCloseWarn(false)} />
      <ConfirmDialog open={needName} title={isNew ? '학생 신규입력' : '학생세부정보'} hideCancel confirmVariant="primary"
        message={'학생 이름을 적어야 저장할 수 있어요.'} onConfirm={() => setNeedName(false)} />
      <ConfirmDialog open={pendingDuplicateSave} title="학생 신규입력"
        message={'동일 학생이 존재합니다.\n그래도 저장하시겠습니까?'}
        onConfirm={() => { setPendingDuplicateSave(false); handleSave(true); }}
        onCancel={() => setPendingDuplicateSave(false)} />

      {addCounselingOpen && cur && (
        <AddCounselingModal
          onClose={() => setAddCounselingOpen(false)}
          onSaved={() => { setAddCounselingOpen(false); load(); }}
          allRecords={counseling}
          students={studentDirectory}
          initialStudent={buildStudentSnapshot() ?? undefined}
        />
      )}

      {addResource && (
        <ResourceModal
          record={addResource}
          isNew
          students={studentDirectory}
          serviceGroups={welfareCategories}
          onSave={saveResource}
          onDelete={() => setAddResource(null)}
          onClose={() => setAddResource(null)}
        />
      )}
    </div>
  );
}
