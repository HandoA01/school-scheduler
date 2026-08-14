import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { auth } from '../firebase';
import { readData, writeData, saveAttachment } from '../lib/storage';
import { printSection } from '../lib/print';
import type { Student, StudentFormData, GradeInfo, FamilyMember, CounselingRecord, SiblingRef, StudentDetailExtra } from '../types';
import {
  EMPTY_GRADE_INFO, EMPTY_DETAIL,
  SCHOOL_ATTENDANCE_OPTIONS, SCHOOL_DISCIPLINARY_OPTIONS, SCHOOL_PEER_RELATION_OPTIONS, SCHOOL_ACADEMIC_OPTIONS,
  ASSESS_AFTER_SCHOOL_OPTIONS, ASSESS_HOME_ALONE_COMPANION_OPTIONS,
} from '../constants/student';
import {
  cardS, inputS, labelS, thL, tdL, grayBoxS, formatPhone,
  CardTitle, UpdatedBadge, Tooltip, SiblingPicker, Dot, CheckCell, WelfareServicePicker, SubTabBar, FileUploadField, ProfilePhoto, MealResolutionFields,
} from './studentDetail/common';
import { ReferralSection, FamilyAfterSchoolSection, ComprehensiveAssessmentSection } from './studentDetail/AssessmentSection';
import type { ProgramRecord } from '../constants/program';
import { RESOURCE_CATEGORIES, type ResourceRecord } from '../constants/resource';
import { RELATION_OPTIONS } from '../constants/counseling';
import FilePreviewModal from '../components/FilePreviewModal';
import ActionButton from '../components/ActionButton';
import { loadWelfareServiceItems, groupByCategory } from '../lib/welfareServiceItems';

type FullStudent = Student & Partial<StudentFormData> & { userId?: string };
type PageTab = 'basic' | 'assessment' | 'plan' | 'midcheck' | 'eval';

interface Props {
  studentId: string | null; // null이면 신규 학생 입력 모드
  onBack: () => void;
  onUpdated: () => void;
}

const EMPTY_NEW_STUDENT = (): FullStudent => ({
  id: '', grade: '1', cls: '', num: '', name: '', gender: '남',
  manageType: '', householdQual: '', incomeRatio: '',
  welfare_생계: false, welfare_의료: false, welfare_주거: false, welfare_교육: false,
  welfare_한부모: false, welfare_차상위: false, welfare_학교장: false, welfare_국가유형: false,
  welfare_다문화: false, welfare_조손: false, welfare_특수: false, welfare_기타: false,
  welfare_다자녀: false, welfare_탈북: false, welfare_소년소녀: false,
  welfare_보훈대상: false, welfare_난민: false,
  welfare_위탁: false, welfare_외국인: false,
  risk_미달: false, risk_정서: false, risk_스마트폰: false, risk_인터넷: false,
  risk_가족수: '', risk_형제수: '', risk_SR: false, risk_기타: false,
  siblings: '', scholarship: false, programCount: '',
  afterSchool: '', homeVisit: '', summary: '', enrolled: true,
  currentGrade: 1, gradeData: { 1: { ...EMPTY_GRADE_INFO } },
  detail: EMPTY_DETAIL(),
});

const formatBirthDate = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 4) return d;
  if (d.length <= 6) return `${d.slice(0, 4)}-${d.slice(4)}`;
  return `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`;
};

// 사례관리(W'er/Agt) 또는 프로그램관리(PM) 역할이 선택된 경우에만 계획/중간점검/평가 탭 노출
const BASE_PAGE_TABS: Array<{ key: PageTab; label: string; minHeight: number }> = [
  { key: 'basic', label: '기본정보', minHeight: 140 },
  { key: 'assessment', label: '사정Assessment', minHeight: 200 },
];
const ROLE_PAGE_TABS: Array<{ key: PageTab; label: string; minHeight: number }> = [
  { key: 'plan', label: '계획·모니터링', minHeight: 160 },
  { key: 'midcheck', label: '중간점검', minHeight: 120 },
  { key: 'eval', label: '평가·종결', minHeight: 140 },
];

const formatTime = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 4);
  if (d.length <= 2) return d;
  return `${d.slice(0, 2)}:${d.slice(2)}`;
};

const parseHM = (s: string): number | null => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
};

const sleepDuration = (bedTime: string, wakeTime: string): string => {
  const bed = parseHM(bedTime);
  const wake = parseHM(wakeTime);
  if (bed === null || wake === null) return '';
  let diff = wake - bed;
  if (diff <= 0) diff += 24 * 60;
  return `평균 ${Math.floor(diff / 60)}시간 ${String(diff % 60).padStart(2, '0')}분`;
};

// 클릭해서 선택/해제하는 단일선택 체크그룹 (출결/징계여부/교우관계/학업성취도 등에서 재사용)
const SingleCheckGroup: React.FC<{ options: string[]; value: string; editable: boolean; onChange: (v: string) => void }> = ({ options, value, editable, onChange }) => (
  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
    {options.map(opt => (
      <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, cursor: editable ? 'pointer' : 'default' }}>
        <input type="checkbox" readOnly={!editable} tabIndex={editable ? 0 : -1}
          checked={value === opt} onChange={() => editable && onChange(value === opt ? '' : opt)}
          style={{ accentColor: '#2A6EF0', pointerEvents: editable ? 'auto' : 'none' }} />
        {opt}
      </label>
    ))}
  </div>
);

// ─── 공통 스타일 ────────────────────────────────────────────────────────────────

const textareaS: React.CSSProperties = { ...inputS, width: '100%', minHeight: 40, resize: 'vertical', lineHeight: 1.4, fontSize: 13.5 };
const textDisplayS: React.CSSProperties = { ...textareaS, border: '1px solid transparent', background: 'transparent', whiteSpace: 'pre-wrap' };
const TITLE_H = 24;
const SUB_H = 18;
const HEADER_H = 46;
const HEADER_H_TALL = HEADER_H + SUB_H;
const thV: React.CSSProperties = { ...thL, writingMode: 'vertical-rl', textOrientation: 'upright', padding: '5px 2px', letterSpacing: 1, minWidth: 22, height: HEADER_H, verticalAlign: 'middle' };
const thV2: React.CSSProperties = { ...thL, whiteSpace: 'pre-line', lineHeight: 1.25, padding: '4px 3px', minWidth: 22, height: HEADER_H, verticalAlign: 'middle' };
const thVTall: React.CSSProperties = { ...thV, height: HEADER_H_TALL };
const thV2Tall: React.CSSProperties = { ...thV2, height: HEADER_H_TALL };
const tdCompact: React.CSSProperties = { ...tdL, padding: '5px 4px', minWidth: 22 };
const COL_W = 38;
const COL_W_QUAL = 32;
const inputGrayS: React.CSSProperties = { ...inputS, padding: '5px 12px', fontSize: 14, borderRadius: 8 };

// ─── 메인 컴포넌트 ───────────────────────────────────────────────────────────────

export default function StudentDetail({ studentId, onBack, onUpdated }: Props) {
  const isNew = studentId === null;
  const [record, setRecord]   = useState<FullStudent | null>(null);
  const [draft, setDraft]     = useState<FullStudent | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [saving, setSaving]   = useState(false);
  const [loading, setLoading] = useState(true);

  const [resources, setResources] = useState<ResourceRecord[]>([]);
  const [programs, setPrograms]   = useState<ProgramRecord[]>([]);
  const [counseling, setCounseling] = useState<CounselingRecord[]>([]);
  const [studentDirectory, setStudentDirectory] = useState<FullStudent[]>([]);
  const [welfareCategories, setWelfareCategories] = useState<{ label: string; items: string[] }[]>([]);

  const [activeGrade, setActiveGrade]     = useState(1);
  const [familyTab, setFamilyTab]         = useState('가족관계');
  const [pageTab, setPageTab]             = useState<PageTab>('basic');
  const [previewFile, setPreviewFile]     = useState<{ id: string; name: string; storedPath: string } | null>(null);

  const load = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setLoading(true);
    const [allStudents, allRes, allProgs, allCouns, welfareItems] = await Promise.all([
      readData<FullStudent>('students.json'),
      readData<ResourceRecord & { userId: string }>('resources.json'),
      readData<ProgramRecord>('programs.json'),
      readData<CounselingRecord>('counseling.json'),
      loadWelfareServiceItems(uid),
    ]);
    setWelfareCategories(groupByCategory(welfareItems));
    setStudentDirectory(allStudents.filter(s => (s as any).userId === uid || (s as any).userId === ''));

    if (isNew) {
      const fresh = EMPTY_NEW_STUDENT();
      setRecord(fresh);
      setDraft(fresh);
      setEditMode(true);
      setActiveGrade(1);
      setResources([]);
      setPrograms([]);
      setCounseling([]);
      setLoading(false);
      return;
    }

    const found = allStudents.find(s => s.id === studentId) ?? null;
    setRecord(found);
    setActiveGrade(found?.currentGrade ?? Number(found?.grade) ?? 1);
    setResources(allRes.filter(r => (r.userId === uid || r.userId === '') && r.studentId === studentId));
    setPrograms(allProgs.filter(p => (p.userId === uid || p.userId === '') && p.participantStudentIds?.includes(studentId)));
    setCounseling(allCouns.filter(c => c.userId === uid && found && c.studentName === found.name));
    setLoading(false);
  };

  useEffect(() => { load(); }, [studentId]);

  useEffect(() => {
    const gd = (record?.gradeData ?? {})[activeGrade];
    if (!gd?.role && (pageTab === 'plan' || pageTab === 'midcheck' || pageTab === 'eval')) setPageTab('basic');
  }, [record, activeGrade, pageTab]);

  const startEdit = () => { setDraft(record ? JSON.parse(JSON.stringify(record)) : null); setEditMode(true); };
  const cancelEdit = () => { setDraft(null); setEditMode(false); };

  const handleSave = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      const uid = auth.currentUser?.uid;
      const all = await readData<FullStudent>('students.json');
      const now = new Date().toISOString().slice(0, 10);
      const curGrade = draft.currentGrade ?? activeGrade;
      const curGd = draft.gradeData?.[curGrade] ?? EMPTY_GRADE_INFO;
      const merged: FullStudent = {
        ...draft,
        id: isNew ? `s${Date.now()}` : draft.id,
        contact: curGd.guardianPhone ?? '',
        studentPhone: curGd.studentPhone ?? '',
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
      if (isNew) {
        await writeData('students.json', [...all, { ...merged, userId: uid }]);
      } else {
        await writeData('students.json', all.map(s => s.id === studentId ? { ...s, ...merged } : s));
      }
      setRecord(merged);
      setDraft(null);
      setEditMode(false);
      onUpdated();
      if (isNew) onBack();
    } finally {
      setSaving(false);
    }
  };

  const handlePrint = () => {
    printSection('student-detail-print-area', `학생세부정보 - ${cur?.name ?? ''}`);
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

  const handleClose = () => {
    if (editMode && JSON.stringify(draft) !== JSON.stringify(record)) {
      if (!window.confirm('저장하지 않은 내용이 있습니다.\n닫으시겠습니까?')) return;
    }
    onBack();
  };

  if (loading || !cur) {
    return (
      <div style={{ position: 'fixed', top: 0, left: 'var(--sidebar-width)', right: 0, bottom: 0, background: 'var(--bg)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {loading ? '불러오는 중...' : '학생 정보를 찾을 수 없습니다.'}
      </div>
    );
  }

  const detail = { ...EMPTY_DETAIL(), ...cur.detail };
  const gradeData = cur.gradeData ?? {};
  const gradeNums = Array.from(new Set([...Object.keys(gradeData).map(Number), activeGrade, cur.currentGrade ?? 0].filter(n => n > 0))).sort((a, b) => a - b);
  const gd = gradeData[activeGrade] ?? EMPTY_GRADE_INFO;
  const age = cur.birthDate ? (new Date().getFullYear() - Number(cur.birthDate.slice(0, 4)) + 1) : null;
  const thisYear = new Date().getFullYear();
  const baseGrade = cur.currentGrade ?? (Number(cur.grade) || activeGrade);
  const gradeYear = (g: number) => thisYear - (baseGrade - g);

  const qualified60 = (() => { const r = parseFloat(cur.incomeRatio || ''); return !isNaN(r) && r <= 60; })();
  const legalQualified = cur.welfare_생계 || cur.welfare_의료 || cur.welfare_주거 || cur.welfare_교육 || cur.welfare_한부모 || cur.welfare_차상위 || qualified60;
  const nonLegalWelfare = cur.welfare_국가유형 || cur.welfare_다문화 || cur.welfare_조손 || cur.welfare_특수 || cur.welfare_기타 ||
    cur.welfare_다자녀 || cur.welfare_탈북 || cur.welfare_소년소녀 || cur.welfare_보훈대상 || cur.welfare_난민 || cur.welfare_위탁 || cur.welfare_외국인;
  const isPotential = !legalQualified && !cur.welfare_학교장 && nonLegalWelfare;
  const isGeneralQual = !legalQualified && !cur.welfare_학교장 && !nonLegalWelfare;

  const roleOptions: Array<NonNullable<GradeInfo['role']> | ''> = ["W'er", 'Agt', 'PM'];
  const curEnrollStatus: '전학' | '유예' | '재학' = cur.enrollStatus ?? (cur.enrolled === false ? '전학' : '재학');

  const boolField = (key: keyof Student) => !!(cur as any)[key];
  const toggleBool = (key: keyof Student) => setField(key as keyof FullStudent, !boolField(key) as any);

  const householdQualCols: Array<{ label: string; on: boolean }> = [
    { label: '생계', on: boolField('welfare_생계') },
    { label: '의료', on: boolField('welfare_의료') },
    { label: '주거', on: boolField('welfare_주거') },
    { label: '교육', on: boolField('welfare_교육') },
    { label: '한부모', on: boolField('welfare_한부모') },
    { label: '차상위', on: boolField('welfare_차상위') },
    { label: '60%이하', on: qualified60 },
    { label: '학교장', on: boolField('welfare_학교장') },
    { label: '잠재적', on: isPotential },
    { label: '일반', on: isGeneralQual },
  ];
  const computedHouseholdQual = householdQualCols.find(c => c.on)?.label || '—';

  const familyTypeGroups: Array<{ title: string; tooltip?: string; cols: Array<{ label: string; key: keyof Student; wrap?: boolean }> }> = [
    { title: '돌봄취약', tooltip: "'돌봄공백'과 '경제적취약성'이 발생하기 쉬운 가정입니다.\n기초생계지원과 방과후 돌봄, 정서적 멘토링이 우선적으로 필요한 가정입니다.", cols: [
      { label: '위탁', key: 'welfare_위탁' },
      { label: '조부모', key: 'welfare_조손' },
      { label: '한부모', key: 'welfare_한부모' },
    ] },
    { title: '이주배경', cols: [
      { label: '탈북', key: 'welfare_탈북' },
      { label: '난민', key: 'welfare_난민' },
      { label: '다\n문화', key: 'welfare_다문화', wrap: true },
      { label: '외국\n인', key: 'welfare_외국인', wrap: true },
    ] },
    { title: '예우', cols: [
      { label: '국가\n유공', key: 'welfare_국가유형', wrap: true },
      { label: '보훈\n대상', key: 'welfare_보훈대상', wrap: true },
    ] },
    { title: '양육가중', cols: [
      { label: '특수\n교육', key: 'welfare_특수', wrap: true },
      { label: '다자녀', key: 'welfare_다자녀' },
    ] },
  ];
  const computedFamilyType = familyTypeGroups.flatMap(g => g.cols).find(c => boolField(c.key))?.label.replace('\n', '') || '—';
  const computedGuardianRelation = detail.familyMembers.find(m => m.isPrimary)?.relation || '—';

  const autoProgramCount = programs.length;
  const autoScholarshipCount = resources.filter(r => (r.content || '').includes('장학') || (r.orgName || '').includes('장학')).length;

  return (
    <div style={{ position: 'fixed', top: 0, left: 'var(--sidebar-width)', right: 0, bottom: 0, background: 'var(--bg)', zIndex: 100, overflowY: 'auto', scrollbarGutter: 'stable' }}>
      <div style={{ position: 'fixed', top: 100, right: 12, zIndex: -1, display: 'flex', flexDirection: 'column', gap: 7 }}>
        {(gd.role ? [...BASE_PAGE_TABS, ...ROLE_PAGE_TABS] : BASE_PAGE_TABS).map(t => (
          <button key={t.key} onClick={() => setPageTab(t.key)} style={{
            writingMode: 'vertical-rl', textOrientation: 'upright', letterSpacing: 2,
            padding: '16px 6px', minHeight: t.minHeight, border: 'none', borderRadius: '0 10px 10px 0',
            fontSize: 15, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer',
            background: pageTab === t.key ? '#2A6EF0' : '#C7CBD6',
            color: pageTab === t.key ? '#fff' : '#5b6270',
          }}>
            {t.label}
          </button>
        ))}
      </div>
      <div id="student-detail-print-area" style={{ padding: '24px 40px 20px 28px', pointerEvents: 'none' }}>
        <div style={{ display: 'flex', flexDirection: 'column', flexShrink: 0, height: 60, boxSizing: 'border-box', pointerEvents: 'auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', flex: 1 }}>
            <span onClick={handleClose} style={{ fontSize: 22, fontWeight: 700, color: 'var(--text)', cursor: 'pointer', lineHeight: 1 }}>{isNew ? '학생 신규입력' : '학생세부정보'}</span>
            <span style={{ fontSize: 14, color: 'var(--text-muted)', marginLeft: 12, lineHeight: 1 }}>
              <span onClick={handleClose} style={{ cursor: 'pointer' }}>학생관리</span> {'>'} <span onClick={handleClose} style={{ cursor: 'pointer' }}>학생정보</span> {'>'} {isNew ? '신규입력' : cur.name}
            </span>
            <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
              {isNew ? (
                <ActionButton variant="primary" onClick={handleSave} disabled={saving}>{saving ? '저장 중...' : '저장'}</ActionButton>
              ) : editMode ? (
                <>
                  <ActionButton variant="secondary" onClick={cancelEdit}>취소</ActionButton>
                  <ActionButton variant="primary" onClick={handleSave} disabled={saving}>{saving ? '저장 중...' : '저장'}</ActionButton>
                </>
              ) : (
                <>
                  <ActionButton variant="primary" onClick={handlePrint}>프린터</ActionButton>
                  <ActionButton variant="primary" onClick={startEdit}>수정</ActionButton>
                </>
              )}
              <ActionButton variant="secondary" onClick={handleClose}>닫기</ActionButton>
            </div>
          </div>
          <div style={{ height: 1, background: 'var(--border)' }} />
        </div>

        {pageTab === 'basic' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.05fr) minmax(0,0.95fr)', gridAutoRows: 'auto', gap: 14, marginTop: 12, pointerEvents: 'auto' }}>

          {/* ── 기본정보 영역 ── */}
          <div style={cardS}>
            <CardTitle right={
              <div style={{ display: 'flex', gap: 8 }}>
                <div style={{ display: 'flex', border: '1px solid #E7E7ED', borderRadius: 7, overflow: 'hidden' }}>
                  {(['전학', '유예', '재학'] as const).map((opt, i) => (
                    <button key={opt} disabled={!editMode}
                      onClick={() => { setField('enrollStatus', opt); setField('enrolled', opt === '재학'); }}
                      style={{ padding: '3px 22px', border: 'none', borderRight: i < 2 ? '1px solid #E7E7ED' : 'none', background: curEnrollStatus === opt ? '#2A6EF0' : '#fff', color: curEnrollStatus === opt ? '#fff' : 'var(--text-muted)', fontSize: 12.5, fontWeight: 600, cursor: editMode ? 'pointer' : 'default' }}>
                      {opt}
                    </button>
                  ))}
                </div>
                <div style={{ border: '1px solid #E7E7ED', borderRadius: 7, overflow: 'hidden', minWidth: 240 }}>
                  <div style={{ display: 'flex', fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textAlign: 'center', background: '#F4F6FA', whiteSpace: 'nowrap' }}>
                    <div style={{ flex: 2, padding: '1px 0', borderRight: '1px solid #E7E7ED' }}>사례관리</div>
                    <div style={{ flex: 1, padding: '1px 0' }}>프로그램 관리</div>
                  </div>
                  <div style={{ display: 'flex' }}>
                    {roleOptions.map((r, i) => (
                      <button key={r} disabled={!editMode}
                        onClick={() => setGradeField(activeGrade, 'role', gd.role === r ? '' : r)}
                        style={{ flex: 1, padding: '3px 12px', border: 'none', borderRight: i < roleOptions.length - 1 ? '1px solid #E7E7ED' : 'none', background: gd.role === r ? '#2A6EF0' : '#fff', color: gd.role === r ? '#fff' : 'var(--text-muted)', fontSize: 11, fontWeight: 700, cursor: editMode ? 'pointer' : 'default' }}>
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            }>기본정보 영역</CardTitle>

            <div style={{ border: '1px solid #E7E7ED', borderRadius: 10, padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', gap: 14 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, justifyContent: 'center', minWidth: 100, flexShrink: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {editMode ? (
                        <>
                          <input value={cur.name} onChange={e => setField('name', e.target.value)} placeholder="이름"
                            style={{ ...inputS, fontSize: 18, fontWeight: 800, width: 90, padding: '3px 6px' }} />
                          {isNew && (
                            <select value={cur.currentGrade ?? 1} onChange={e => handleGradeChange(Number(e.target.value))}
                              style={{ ...inputS, fontSize: 13, width: 62, padding: '3px 4px' }}>
                              {[1, 2, 3].map(n => <option key={n} value={n}>{n}학년</option>)}
                            </select>
                          )}
                          <input value={cur.cls} onChange={e => setField('cls', e.target.value)} placeholder="반"
                            style={{ ...inputS, fontSize: 13, width: 40, padding: '3px 6px' }} />
                        </>
                      ) : (
                        <span style={{ fontSize: 20, fontWeight: 800 }}>{cur.name}</span>
                      )}
                      {gd.role && <span style={{ padding: '2px 9px', borderRadius: 6, fontSize: 11.5, fontWeight: 700, background: '#2A6EF0', color: '#fff' }}>{gd.role}</span>}
                    </div>
                    {editMode ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <select value={cur.gender ?? '남'} onChange={e => setField('gender', e.target.value as FullStudent['gender'])}
                          style={{ ...inputS, padding: '2px 4px', fontSize: 12, width: 48 }}>
                          <option value="남">남</option>
                          <option value="여">여</option>
                        </select>
                        <input value={cur.birthDate ?? ''} onChange={e => setField('birthDate', formatBirthDate(e.target.value))} placeholder="생년월일(0000-00-00)"
                          style={{ ...inputS, padding: '2px 6px', fontSize: 12, width: 108 }} maxLength={10} />
                      </div>
                    ) : (
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{cur.gender} · {age !== null ? `${age}세` : '나이 미상'}{cur.birthDate ? `(${cur.birthDate})` : ''}</span>
                    )}
                    <div style={{ height: 8 }} />
                    <SiblingPicker refs={detail.siblingRefs} editable={editMode} students={studentDirectory} selfId={studentId ?? ''} onChange={t => setDetail('siblingRefs', t)} />
                  </div>

                  <div style={{ width: 1, background: '#E7E7ED', flexShrink: 0 }} />

                  <div style={{ flex: 1, display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 22 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>가구자격</div>
                      <div style={{ fontSize: 15, fontWeight: 700 }}>{computedHouseholdQual}</div>
                      {cur.incomeRatio && <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text)' }}>({cur.incomeRatio}%)</div>}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>가정유형</div>
                      <div style={{ fontSize: 15, fontWeight: 700 }}>{computedFamilyType}</div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>주양육자</div>
                      <div style={{ fontSize: 15, fontWeight: 700 }}>{computedGuardianRelation}</div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>참여P/G</div>
                      <div style={{ fontSize: 15, fontWeight: 700 }}>{autoProgramCount}개</div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>장학금</div>
                      <div style={{ fontSize: 15, fontWeight: 700 }}>{autoScholarshipCount}회</div>
                    </div>
                  </div>

                  <table style={{ borderCollapse: 'collapse', flex: 1.1, height: 'fit-content', border: '1px solid #E7E7ED' }}>
                    <thead>
                      <tr>
                        <th style={{ ...thL, width: 68 }} rowSpan={2}>학년도</th>
                        <th style={{ ...thL, width: 68 }} rowSpan={2}>학년·반</th>
                        <th style={{ ...thL, width: 68 }} rowSpan={2}>담임교사</th>
                        <th style={{ ...thL, width: 68 }} rowSpan={2}>가구자격</th>
                      </tr>
                    </thead>
                    <tbody>
                      {gradeNums.slice().reverse().map(g => {
                        const row = gradeData[g] ?? EMPTY_GRADE_INFO;
                        return (
                          <tr key={g}>
                            <td style={tdL}>{gradeYear(g)}</td>
                            <td style={tdL}>{g}-{row.class ?? '—'}</td>
                            <td style={tdL}>
                              {editMode ? <input value={row.teacher} onChange={e => setGradeField(g, 'teacher', e.target.value)} style={{ ...inputS, width: '100%', textAlign: 'center', padding: '4px 6px', fontSize: 12.5, borderRadius: 0 }} /> : (row.teacher || '—')}
                            </td>
                            <td style={tdL}>{row.householdQualification || cur.householdQual || '—'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {editMode && (
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>가구자격/가정유형은 아래 표 체크값, 주양육자는 가족 영역 가족관계 표 체크값, 참여P/G·장학금은 자동 집계됩니다</div>
                )}

                <div style={{ height: 1, background: '#E7E7ED' }} />

                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, flexShrink: 0 }}>필요 복지서비스</span>
                  <WelfareServicePicker categories={welfareCategories} tags={detail.welfareServices} editable={editMode} onChange={t => setDetail('welfareServices', t)} />
                </div>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <div style={{ flex: 0.6, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={labelS}>학생 연락처</span>
                {editMode ? <input value={gd.studentPhone} onChange={e => setGradeField(activeGrade, 'studentPhone', formatPhone(e.target.value))} style={inputGrayS} /> : <div style={{ ...grayBoxS, padding: '5px 12px' }}>{gd.studentPhone || '—'}</div>}
              </div>
              <div style={{ flex: 0.6, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={labelS}>주양육자 연락처</span>
                {editMode ? <input value={gd.guardianPhone} onChange={e => setGradeField(activeGrade, 'guardianPhone', formatPhone(e.target.value))} style={inputGrayS} /> : <div style={{ ...grayBoxS, padding: '5px 12px' }}>{gd.guardianPhone || '—'}</div>}
              </div>
              <div style={{ flex: 2.1, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={labelS}>주소</span>
                {editMode ? (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input value={gd.zipCode} onChange={e => setGradeField(activeGrade, 'zipCode', e.target.value)} placeholder="우편번호" style={{ ...inputGrayS, width: 90 }} />
                    <input value={gd.address} onChange={e => setGradeField(activeGrade, 'address', e.target.value)} style={{ ...inputGrayS, flex: 1 }} />
                  </div>
                ) : (
                  <div style={{ ...grayBoxS, padding: '5px 12px' }}>{gd.address ? `${gd.zipCode ? `(우.${gd.zipCode}) ` : ''}${gd.address}` : '—'}</div>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 14, alignItems: 'stretch', marginTop: 10 }}>
              <ProfilePhoto path={detail.photoPath} editable={editMode} onPick={p => setDetail('photoPath', p)} />

              {/* 학생자격 */}
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>
                  학생자격 <span style={{ fontWeight: 700, fontSize: 11.5, color: 'var(--text-muted)' }}>(중위소득: <span style={{ color: 'var(--text)' }}>{cur.incomeRatio || '00'}%</span>)</span>
                </div>
                <table style={{ borderCollapse: 'collapse', tableLayout: 'fixed' }}>
                  <colgroup>{Array.from({ length: 10 }, (_, i) => <col key={i} style={{ width: COL_W_QUAL }} />)}</colgroup>
                  <thead>
                    <tr>
                      <th style={{ ...thL, height: TITLE_H }} colSpan={4}>수급자</th>
                      <th style={thV} rowSpan={2}>한부모</th>
                      <th style={thV} rowSpan={2}>차상위</th>
                      <th style={thV} rowSpan={2}>60%</th>
                      <th style={thV} rowSpan={2}>학교장</th>
                      <th style={thV} rowSpan={2}>잠재적</th>
                      <th style={thV} rowSpan={2}>일반</th>
                    </tr>
                    <tr>
                      <th style={thVTall}>생계</th><th style={thVTall}>의료</th><th style={thVTall}>주거</th><th style={thVTall}>교육</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td style={tdCompact}><CheckCell checked={boolField('welfare_생계')} editable={editMode} onToggle={() => toggleBool('welfare_생계')} /></td>
                      <td style={tdCompact}><CheckCell checked={boolField('welfare_의료')} editable={editMode} onToggle={() => toggleBool('welfare_의료')} /></td>
                      <td style={tdCompact}><CheckCell checked={boolField('welfare_주거')} editable={editMode} onToggle={() => toggleBool('welfare_주거')} /></td>
                      <td style={tdCompact}><CheckCell checked={boolField('welfare_교육')} editable={editMode} onToggle={() => toggleBool('welfare_교육')} /></td>
                      <td style={tdCompact}><CheckCell checked={boolField('welfare_한부모')} editable={editMode} onToggle={() => toggleBool('welfare_한부모')} /></td>
                      <td style={tdCompact}><CheckCell checked={boolField('welfare_차상위')} editable={editMode} onToggle={() => toggleBool('welfare_차상위')} /></td>
                      <td style={tdCompact}><Dot on={qualified60} /></td>
                      <td style={tdCompact}><CheckCell checked={boolField('welfare_학교장')} editable={editMode} onToggle={() => toggleBool('welfare_학교장')} /></td>
                      <td style={tdCompact}><Dot on={isPotential} /></td>
                      <td style={tdCompact}><Dot on={isGeneralQual} /></td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* 가정유형: 돌봄취약/이주배경/예우/양육가중 4개 표 */}
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>
                  가정유형 <span style={{ fontWeight: 400, fontSize: 11, color: 'var(--text-muted)' }}>(일반가정 포함)중복체크 가능</span>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'nowrap' }}>
                  {familyTypeGroups.map(group => (
                    <table key={group.title} style={{ borderCollapse: 'collapse', border: '1px solid #E7E7ED', tableLayout: 'fixed' }}>
                      <colgroup>{group.cols.map((c, i) => <col key={i} style={{ width: COL_W }} />)}</colgroup>
                      <thead>
                        <tr>
                          <th style={{ ...thL, whiteSpace: 'nowrap', height: TITLE_H }} colSpan={group.cols.length}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>{group.title}{group.tooltip && <Tooltip text={group.tooltip} />}</span>
                          </th>
                        </tr>
                        {group.title === '이주배경' && (
                          <tr>
                            <th style={{ ...thL, fontWeight: 400, padding: '0 4px', fontSize: 10.5, height: SUB_H }} colSpan={group.cols.length}>
                              {editMode ? (
                                <input value={detail.migrationCountry} onChange={e => setDetail('migrationCountry', e.target.value)} placeholder="국가명" style={{ ...inputS, fontSize: 10.5, padding: '0px 3px', width: 40, height: 14, textAlign: 'center' }} />
                              ) : (
                                <>국가: {detail.migrationCountry || '—'}</>
                              )}
                            </th>
                          </tr>
                        )}
                        <tr>{group.cols.map(c => {
                          const isCountry = group.title === '이주배경';
                          const s = c.wrap ? (isCountry ? thV2 : thV2Tall) : (isCountry ? thV : thVTall);
                          return <th key={c.label} style={s}>{c.label}</th>;
                        })}</tr>
                      </thead>
                      <tbody>
                        <tr>{group.cols.map(c => (
                          <td key={c.label} style={tdCompact}>
                            <CheckCell checked={boolField(c.key)} editable={editMode} onToggle={() => toggleBool(c.key)} />
                          </td>
                        ))}</tr>
                      </tbody>
                    </table>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, marginBottom: 4 }}>
                <span style={{ fontSize: 14, fontWeight: 700 }}>비고</span>
                <UpdatedBadge date={detail.noteUpdatedAt} />
              </div>
              {editMode ? (
                <textarea value={detail.note} onChange={e => setDetail('note', e.target.value)} style={{ ...textareaS, ...grayBoxS }} />
              ) : (
                <div style={{ ...grayBoxS, fontSize: 13.5, whiteSpace: 'pre-wrap', minHeight: 40 }}>{detail.note || '—'}</div>
              )}
            </div>
          </div>

          {/* ── 가족 영역 ── */}
          <div style={cardS}>
            <CardTitle>가족 영역</CardTitle>

            <div>
              <div style={{ fontSize: 14, fontWeight: 700, marginTop: 10, marginBottom: 4 }}>가정형태</div>
              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 13.5, alignItems: 'center' }}>
                {([
                  { key: '한부모' as const, subs: ['부', '모'] },
                  { key: '조손' as const, subs: ['조부', '조모'] },
                  { key: '일반' as const, subs: ['부', '모'] },
                  { key: '친인척/위탁' as const, subs: [] as string[] },
                  { key: '보호시설(그룹홈 등)' as const, subs: [] as string[] },
                ]).map(opt => (
                  <div key={opt.key} style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: editMode ? 'pointer' : 'default' }}>
                      <input type="checkbox" readOnly={!editMode} tabIndex={editMode ? 0 : -1} checked={detail.familyEnvType === opt.key} onChange={() => editMode && setDetail('familyEnvType', opt.key)} style={{ accentColor: '#2A6EF0', pointerEvents: editMode ? 'auto' : 'none' }} />
                      {opt.key}
                    </label>
                    {opt.subs.length > 0 && (
                      <span style={{ display: 'flex', alignItems: 'center' }}>
                        (
                        {opt.subs.map((sub, i) => (
                          <label key={sub} style={{ display: 'flex', alignItems: 'center', gap: 2, cursor: editMode ? 'pointer' : 'default', marginLeft: i > 0 ? 4 : 0 }}>
                            <input type="checkbox" readOnly={!editMode} tabIndex={editMode ? 0 : -1}
                              checked={detail.familyEnvType === opt.key && detail.familyEnvSub === sub}
                              onChange={() => { if (!editMode) return; setDetail('familyEnvType', opt.key); setDetail('familyEnvSub', sub); }}
                              style={{ accentColor: '#2A6EF0', pointerEvents: editMode ? 'auto' : 'none' }} />
                            {sub}
                          </label>
                        ))}
                        )
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div style={{ border: '1px solid #E7E7ED', borderRadius: 10, padding: 12, display: 'flex', flexDirection: 'column', gap: 10, marginTop: 10 }}>
              <CardTitle>취침시간</CardTitle>
              <div style={{ ...grayBoxS, display: 'flex', alignItems: 'center', gap: 5, fontSize: 13.5 }}>
                {editMode ? (
                  <>
                    <span>취침</span>
                    <input value={detail.bedTime} onChange={e => setDetail('bedTime', formatTime(e.target.value))} style={{ ...inputS, background: 'transparent', border: 'none', padding: 0, fontSize: 13.5, width: 36, textAlign: 'center' }} maxLength={5} />
                    <span>~ 기상</span>
                    <input value={detail.wakeTime} onChange={e => setDetail('wakeTime', formatTime(e.target.value))} style={{ ...inputS, background: 'transparent', border: 'none', padding: 0, fontSize: 13.5, width: 36, textAlign: 'center' }} maxLength={5} />
                  </>
                ) : (
                  <span>{detail.bedTime || detail.wakeTime ? `취침 ${detail.bedTime || '—'} ~ 기상 ${detail.wakeTime || '—'}` : '—'}</span>
                )}
                {sleepDuration(detail.bedTime, detail.wakeTime) && <span style={{ color: 'var(--text-muted)', fontSize: 12.5 }}>({sleepDuration(detail.bedTime, detail.wakeTime)})</span>}
              </div>

              <div style={{ height: 1, background: '#E7E7ED' }} />

              <MealResolutionFields detail={detail} editMode={editMode} setDetail={setDetail} />
            </div>

            <div>
              <SubTabBar tabs={['가족관계', '주거환경']} active={familyTab} onChange={setFamilyTab} />
              <div style={{ paddingTop: 10 }}>
                {familyTab === '가족관계' ? (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ borderCollapse: 'collapse', width: '100%' }}>
                      <colgroup>
                        <col style={{ width: 44 }} /><col style={{ width: 70 }} /><col style={{ width: 64 }} /><col style={{ width: 50 }} />
                        <col style={{ width: 70 }} /><col style={{ width: 40 }} /><col style={{ width: 125 }} /><col />
                        {editMode && <col style={{ width: 28 }} />}
                      </colgroup>
                      <thead>
                        <tr>
                          <th style={thL}>주양육자</th>
                          <th style={thL}>성명</th><th style={thL}>관계</th><th style={thL}>연령</th><th style={thL}>직업</th>
                          <th style={thL}>동거</th><th style={thL}>연락처</th><th style={thL}>비고 (건강·국적·형제)</th>
                          {editMode && <th style={thL} />}
                        </tr>
                      </thead>
                      <tbody>
                        {detail.familyMembers.length === 0 && !editMode && (
                          <tr><td style={tdL} colSpan={8}>등록된 가족관계가 없습니다.</td></tr>
                        )}
                        {detail.familyMembers.map((m, i) => (
                          <tr key={m.id}>
                            <td style={tdL}>
                              <CheckCell checked={m.isPrimary} editable={editMode} onToggle={() => setDetail('familyMembers', detail.familyMembers.map((x, j) => ({ ...x, isPrimary: j === i })))} />
                            </td>
                            {(['name', 'relation', 'age', 'job'] as const).map(k => (
                              <td key={k} style={tdL}>
                                {editMode ? <input value={m[k]} onChange={e => setDetail('familyMembers', detail.familyMembers.map((x, j) => j === i ? { ...x, [k]: e.target.value } : x))} style={{ ...inputS, width: '100%', textAlign: 'center' }} /> : m[k] || '—'}
                              </td>
                            ))}
                            <td style={tdL}>
                              <span onClick={() => editMode && setDetail('familyMembers', detail.familyMembers.map((x, j) => j === i ? { ...x, cohabiting: !x.cohabiting } : x))} style={{ cursor: editMode ? 'pointer' : 'default' }}>
                                {m.cohabiting ? 'O' : 'X'}
                              </span>
                            </td>
                            <td style={tdL}>
                              {editMode ? <input value={m.contact} onChange={e => setDetail('familyMembers', detail.familyMembers.map((x, j) => j === i ? { ...x, contact: formatPhone(e.target.value) } : x))} style={{ ...inputS, width: '100%', textAlign: 'center' }} /> : m.contact || '—'}
                            </td>
                            <td style={{ ...tdL, textAlign: 'left' }}>
                              {editMode ? <input value={m.note} onChange={e => setDetail('familyMembers', detail.familyMembers.map((x, j) => j === i ? { ...x, note: e.target.value } : x))} style={{ ...inputS, width: '100%' }} /> : m.note || '—'}
                            </td>
                            {editMode && (
                              <td style={tdL}>
                                <button onClick={() => setDetail('familyMembers', detail.familyMembers.filter((_, j) => j !== i))} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#bbb' }}><X size={13} /></button>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {editMode && (
                      <button onClick={() => setDetail('familyMembers', [...detail.familyMembers, { id: `fm-${Date.now()}`, name: '', relation: '', age: '', job: '', cohabiting: false, contact: '', note: '', isPrimary: detail.familyMembers.length === 0 } as FamilyMember])}
                        style={{ marginTop: 6, padding: '5px 12px', border: '1px dashed #C7CBD6', borderRadius: 6, background: 'none', cursor: 'pointer', fontSize: 12.5, color: 'var(--text-muted)' }}>+ 가족 추가</button>
                    )}
                  </div>
                ) : (
                  editMode ? <textarea value={detail.housingEnv} onChange={e => setDetail('housingEnv', e.target.value)} style={textareaS} /> : <div style={textDisplayS}>{detail.housingEnv || '—'}</div>
                )}
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 10, marginBottom: 4 }}>
                <span style={{ color: '#e11d48', fontSize: 14, fontWeight: 700 }}>*</span>
                <span style={{ fontSize: 14, fontWeight: 700 }}>가정방문 기록지</span>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>(양식지 참고)</span>
              </div>
              <FileUploadField
                files={detail.homeVisitFiles}
                editable={editMode}
                onOpen={f => setPreviewFile(f)}
                onAdd={async f => {
                  const saved = await saveAttachment(f.path);
                  if (saved) setDetail('homeVisitFiles', [...detail.homeVisitFiles, { id: `hv-${Date.now()}`, name: saved.name, storedPath: saved.storedPath }]);
                }}
                onRemove={id => setDetail('homeVisitFiles', detail.homeVisitFiles.filter(f => f.id !== id))}
              />
            </div>
          </div>

          {/* ── 학교 및 지역서비스 영역 (가로 전체) ── */}
          <div style={{ ...cardS, gridColumn: '1 / -1' }}>
            <CardTitle>학교 및 지역서비스 영역</CardTitle>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 0.75fr 1fr', gap: 16 }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>상담 내역</div>
                {counseling.length === 0 ? <div style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>등록된 상담 기록이 없습니다.</div> : (
                  <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
                    <colgroup>
                      <col style={{ width: 68 }} /><col style={{ width: 34 }} /><col style={{ width: 96 }} /><col />
                    </colgroup>
                    <thead>
                      <tr><th style={thL}>날짜</th><th style={thL}>관계</th><th style={thL}>상담유형</th><th style={thL}>내용</th></tr>
                    </thead>
                    <tbody>
                      {counseling.sort((a, b) => b.date.localeCompare(a.date)).map(c => (
                        <tr key={c.id}>
                          <td style={{ ...tdL, whiteSpace: 'nowrap' }}>{c.date.replace(/^20/, '')}</td>
                          <td style={tdL}>{c.relations?.map(r => RELATION_OPTIONS.find(o => o.key === r)?.short || r).join(',') || '—'}</td>
                          <td style={tdL}>{c.counselingType || '—'}</td>
                          <td style={{ ...tdL, textAlign: 'left' }}>{c.content || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div style={{ borderLeft: '1px solid #E7E7ED', paddingLeft: 16 }}>
                <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>교내 프로그램</div>
                {programs.length === 0 ? <div style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>참여 중인 교내 프로그램이 없습니다.</div> : (
                  <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
                    <colgroup>
                      <col style={{ width: 42 }} /><col /><col style={{ width: 70 }} /><col style={{ width: 60 }} />
                    </colgroup>
                    <thead><tr><th style={thL}>날짜</th><th style={thL}>프로그램 명</th><th style={thL}>횟수</th><th style={thL}>비고</th></tr></thead>
                    <tbody>
                      {programs.slice().sort((a, b) => b.year.localeCompare(a.year)).map(p => {
                        const total = (p.sessionDates || []).filter(Boolean).length;
                        const attended = (p.attendance?.[studentId ?? ''] || []).filter(Boolean).length;
                        return (
                          <tr key={p.id}>
                            <td style={tdL}>{p.year}</td>
                            <td style={tdL}>{p.name}</td>
                            <td style={tdL}>{total}강/{attended}회</td>
                            <td style={tdL}>{p.division || '—'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>

              <div style={{ borderLeft: '1px solid #E7E7ED', paddingLeft: 16 }}>
                <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>외부 연계 <span style={{ fontWeight: 400, fontSize: 11, color: 'var(--text-muted)' }}>(기관연계·장학금·긴급지원금 등)</span></div>
                {resources.length === 0 ? <div style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>등록된 외부 연계 내역이 없습니다.</div> : (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
                      <colgroup>
                        <col style={{ width: 70 }} /><col style={{ width: 46 }} /><col /><col style={{ width: 76 }} /><col style={{ width: 70 }} />
                      </colgroup>
                      <thead><tr><th style={thL}>신청일</th><th style={thL}>구분</th><th style={thL}>연계내용</th><th style={thL}>금액</th><th style={thL}>비고</th></tr></thead>
                      <tbody>
                        {resources.slice().sort((a, b) => b.appliedDate.localeCompare(a.appliedDate)).map(r => (
                          <tr key={r.id}>
                            <td style={tdL}>{r.appliedDate || '—'}</td>
                            <td style={tdL}>{RESOURCE_CATEGORIES.find(c => c.id === r.categoryId)?.label || '—'}</td>
                            <td style={{ ...tdL, textAlign: 'left', padding: '4px 6px 4px 10px' }}>
                              {r.orgName && <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{r.orgName}</div>}
                              <div>{r.content || '—'}</div>
                            </td>
                            <td style={tdL}>{r.amount ? Number(r.amount).toLocaleString() : '—'}</td>
                            <td style={tdL}>{r.note || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ── 학교 생활 (가로 전체) ── */}
          <div style={{ ...cardS, gridColumn: '1 / -1' }}>
            <CardTitle>학교 생활</CardTitle>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 0.75fr 1fr', gap: 16 }}>
              {/* 왼쪽: 출결/징계/학업성취도 | 교우관계/친한친구, 아래 학교생활 만족도 */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '5.5fr 4.5fr', gap: 10 }}>
                  <div style={{ border: '1px solid #E7E7ED', borderRadius: 10, padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 4 }}>출결</div>
                        <SingleCheckGroup options={SCHOOL_ATTENDANCE_OPTIONS} value={detail.schoolAttendance} editable={editMode}
                          onChange={v => setDetail('schoolAttendance', v as StudentDetailExtra['schoolAttendance'])} />
                      </div>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 4 }}>징계여부</div>
                        <SingleCheckGroup options={SCHOOL_DISCIPLINARY_OPTIONS} value={detail.schoolDisciplinary} editable={editMode}
                          onChange={v => setDetail('schoolDisciplinary', v as StudentDetailExtra['schoolDisciplinary'])} />
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 4 }}>학업성취도 <span style={{ fontWeight: 400, fontSize: 11, color: 'var(--text-muted)' }}>(학생기준)</span></div>
                      <SingleCheckGroup options={SCHOOL_ACADEMIC_OPTIONS} value={detail.schoolAcademicAchievement} editable={editMode}
                        onChange={v => setDetail('schoolAcademicAchievement', v as StudentDetailExtra['schoolAcademicAchievement'])} />
                    </div>
                  </div>

                  <div style={{ border: '1px solid #E7E7ED', borderRadius: 10, padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 4 }}>교우관계</div>
                      <SingleCheckGroup options={SCHOOL_PEER_RELATION_OPTIONS} value={detail.schoolPeerRelation} editable={editMode}
                        onChange={v => setDetail('schoolPeerRelation', v as StudentDetailExtra['schoolPeerRelation'])} />
                    </div>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 4 }}>친한친구</div>
                      {editMode ? (
                        <input value={detail.closeFriends} onChange={e => setDetail('closeFriends', e.target.value)} style={{ ...inputGrayS, width: '100%', boxSizing: 'border-box' }} />
                      ) : (
                        <div style={{ ...grayBoxS, padding: '5px 12px' }}>{detail.closeFriends || '—'}</div>
                      )}
                    </div>
                  </div>
                </div>

                <div style={{ border: '1px solid #E7E7ED', borderRadius: 10, padding: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <span style={{ fontSize: 13, fontWeight: 700 }}>학교생활 만족도 <span style={{ fontWeight: 400, fontSize: 11, color: 'var(--text-muted)' }}>(10점 만점)</span></span>
                    <span style={{ fontSize: 13, fontWeight: 700, color: '#2A6EF0' }}>· {detail.schoolLifeSatisfaction}</span>
                  </div>
                  <input type="range" min={0} max={10} step={1} value={detail.schoolLifeSatisfaction} disabled={!editMode}
                    onChange={e => setDetail('schoolLifeSatisfaction', Number(e.target.value))}
                    style={{ width: '100%', accentColor: '#2A6EF0' }} />
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)', flexShrink: 0 }}>이유</span>
                    {editMode ? (
                      <input value={detail.schoolLifeSatisfactionReason} onChange={e => setDetail('schoolLifeSatisfactionReason', e.target.value)} style={{ ...inputGrayS, flex: 1, boxSizing: 'border-box' }} />
                    ) : (
                      <div style={{ ...grayBoxS, flex: 1, padding: '5px 12px' }}>{detail.schoolLifeSatisfactionReason || '—'}</div>
                    )}
                  </div>
                </div>
              </div>

              {/* 중간: 참여 희망 프로그램/장래희망/취미특기/방과후 활동 */}
              <div style={{ borderLeft: '1px solid #E7E7ED', paddingLeft: 16, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 4 }}>참여 희망 프로그램 <span style={{ fontWeight: 400, fontSize: 11, color: 'var(--text-muted)' }}>(배우고 싶은 것)</span></div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {([['desiredProgram1', '1'], ['desiredProgram2', '2'], ['desiredProgram3', '3']] as const).map(([key, num]) => (
                      <div key={key} style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 4 }}>
                        <span style={{ fontSize: 12, color: 'var(--text-muted)', flexShrink: 0 }}>{num}</span>
                        {editMode ? (
                          <input value={detail[key]} onChange={e => setDetail(key, e.target.value)} style={{ ...inputGrayS, flex: 1, minWidth: 0, boxSizing: 'border-box', fontSize: 12.5, padding: '4px 8px' }} />
                        ) : (
                          <div style={{ ...grayBoxS, flex: 1, minWidth: 0, padding: '4px 8px', fontSize: 12.5 }}>{detail[key] || '—'}</div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 4 }}>장래희망</div>
                    {editMode ? (
                      <input value={detail.futureGoal} onChange={e => setDetail('futureGoal', e.target.value)} style={{ ...inputGrayS, width: '100%', boxSizing: 'border-box' }} />
                    ) : (
                      <div style={{ ...grayBoxS, padding: '5px 12px' }}>{detail.futureGoal || '—'}</div>
                    )}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 4 }}>취미·특기</div>
                    {editMode ? (
                      <input value={detail.hobby} onChange={e => setDetail('hobby', e.target.value)} style={{ ...inputGrayS, width: '100%', boxSizing: 'border-box' }} />
                    ) : (
                      <div style={{ ...grayBoxS, padding: '5px 12px' }}>{detail.hobby || '—'}</div>
                    )}
                  </div>
                </div>

                <div style={{ marginTop: 6 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 4 }}>방과후 활동(보호)</div>
                  <div style={{ display: 'flex', gap: 10 }}>
                    {([
                      { label: '1순위', typeKey: 'afterSchool1Type' as const, detailKey: 'afterSchool1Detail' as const },
                      { label: '2순위', typeKey: 'afterSchool2Type' as const, detailKey: 'afterSchool2Detail' as const },
                      { label: '3순위', typeKey: 'afterSchool3Type' as const, detailKey: 'afterSchool3Detail' as const },
                    ]).map(({ label, typeKey, detailKey }) => {
                      const type = detail[typeKey];
                      const isHome = type === '자택';
                      return (
                        <div key={typeKey} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                            <span style={{ fontSize: 11, color: 'var(--text-muted)', flexShrink: 0 }}>{label}</span>
                            {editMode ? (
                              <select value={type} onChange={e => setDetail(typeKey, e.target.value)} style={{ ...inputS, flex: 1, minWidth: 0, fontSize: 12.5, padding: '3px 4px' }}>
                                <option value="">선택</option>
                                {ASSESS_AFTER_SCHOOL_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
                              </select>
                            ) : (
                              <span style={{ fontSize: 12.5, fontWeight: 700 }}>{type || '—'}</span>
                            )}
                          </div>
                          {isHome ? (
                            editMode ? (
                              <select value={detail[detailKey]} onChange={e => setDetail(detailKey, e.target.value)} style={{ ...inputGrayS, fontSize: 12, padding: '4px 6px' }}>
                                <option value="">동반자 선택</option>
                                {ASSESS_HOME_ALONE_COMPANION_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
                              </select>
                            ) : (
                              <div style={{ ...grayBoxS, padding: '4px 6px', fontSize: 12 }}>동반자: {detail[detailKey] || '—'}</div>
                            )
                          ) : (
                            editMode ? (
                              <input value={detail[detailKey]} onChange={e => setDetail(detailKey, e.target.value)} placeholder="기관명 입력" style={{ ...inputGrayS, fontSize: 12, padding: '4px 6px', boxSizing: 'border-box' }} />
                            ) : (
                              <div style={{ ...grayBoxS, padding: '4px 6px', fontSize: 12 }}>{detail[detailKey] || '—'}</div>
                            )
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 오른쪽: 교육복지사 의견 / 담임교사 및 외부담당자 의견 */}
              <div style={{ borderLeft: '1px solid #E7E7ED', paddingLeft: 16, display: 'flex', gap: 10 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span style={{ fontSize: 14, fontWeight: 700 }}>교육복지사 의견</span>
                    <UpdatedBadge date={detail.welfareOpinionUpdatedAt} />
                  </div>
                  {editMode ? (
                    <textarea value={detail.welfareOpinion} onChange={e => setDetail('welfareOpinion', e.target.value)} style={{ ...textareaS, ...grayBoxS, minHeight: 110 }} />
                  ) : (
                    <div style={{ ...grayBoxS, fontSize: 13.5, whiteSpace: 'pre-wrap', minHeight: 110 }}>{detail.welfareOpinion || '—'}</div>
                  )}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span style={{ fontSize: 14, fontWeight: 700 }}>담임교사 및 외부담당자 의견</span>
                    <UpdatedBadge date={detail.teacherOpinionUpdatedAt} />
                  </div>
                  {editMode ? (
                    <textarea value={detail.teacherOpinion} onChange={e => setDetail('teacherOpinion', e.target.value)} style={{ ...textareaS, ...grayBoxS, minHeight: 110 }} />
                  ) : (
                    <div style={{ ...grayBoxS, fontSize: 13.5, whiteSpace: 'pre-wrap', minHeight: 110 }}>{detail.teacherOpinion || '—'}</div>
                  )}
                </div>
              </div>
            </div>
          </div>

        </div>
        )}

        {pageTab === 'assessment' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.05fr) minmax(0,0.95fr)', gridAutoRows: 'auto', gap: 14, marginTop: 12, pointerEvents: 'auto' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={cardS}>
                <CardTitle>1. 기본 학생정보</CardTitle>
                <div style={{ border: '1px solid #E7E7ED', borderRadius: 10, padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', gap: 14 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, justifyContent: 'center', minWidth: 100, flexShrink: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 20, fontWeight: 800 }}>{cur.name}</span>
                        {gd.role && <span style={{ padding: '2px 9px', borderRadius: 6, fontSize: 11.5, fontWeight: 700, background: '#2A6EF0', color: '#fff' }}>{gd.role}</span>}
                      </div>
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{cur.gender} · {age !== null ? `${age}세` : '나이 미상'}{cur.birthDate ? `(${cur.birthDate})` : ''}</span>
                      <div style={{ height: 8 }} />
                      <SiblingPicker refs={detail.siblingRefs} editable={false} students={studentDirectory} selfId={studentId ?? ''} onChange={() => {}} />
                    </div>

                    <div style={{ width: 1, background: '#E7E7ED', flexShrink: 0 }} />

                    <div style={{ flex: 1, display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 22 }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>가구자격</div>
                        <div style={{ fontSize: 15, fontWeight: 700 }}>{computedHouseholdQual}</div>
                        {cur.incomeRatio && <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text)' }}>({cur.incomeRatio}%)</div>}
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>가정유형</div>
                        <div style={{ fontSize: 15, fontWeight: 700 }}>{computedFamilyType}</div>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>주양육자</div>
                        <div style={{ fontSize: 15, fontWeight: 700 }}>{computedGuardianRelation}</div>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>참여P/G</div>
                        <div style={{ fontSize: 15, fontWeight: 700 }}>{autoProgramCount}개</div>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>장학금</div>
                        <div style={{ fontSize: 15, fontWeight: 700 }}>{autoScholarshipCount}회</div>
                      </div>
                    </div>

                    <table style={{ borderCollapse: 'collapse', flex: 1.1, height: 'fit-content', border: '1px solid #E7E7ED' }}>
                      <thead>
                        <tr>
                          <th style={{ ...thL, width: 68 }} rowSpan={2}>학년도</th>
                          <th style={{ ...thL, width: 68 }} rowSpan={2}>학년·반</th>
                          <th style={{ ...thL, width: 68 }} rowSpan={2}>담임교사</th>
                          <th style={{ ...thL, width: 68 }} rowSpan={2}>가구자격</th>
                        </tr>
                      </thead>
                      <tbody>
                        {gradeNums.slice().reverse().map(g => {
                          const row = gradeData[g] ?? EMPTY_GRADE_INFO;
                          return (
                            <tr key={g}>
                              <td style={tdL}>{gradeYear(g)}</td>
                              <td style={tdL}>{g}-{row.class ?? '—'}</td>
                              <td style={tdL}>{row.teacher || '—'}</td>
                              <td style={tdL}>{row.householdQualification || cur.householdQual || '—'}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {detail.statusTags.length > 0 && (
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      {detail.statusTags.map((t, i) => (
                        <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'var(--text-muted)' }}>
                          <span style={{ width: 6, height: 6, borderRadius: '50%', background: ['#ef4444', '#9ca3af', '#f59e0b', '#3b82f6'][i % 4] }} />
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <ReferralSection detail={detail} editMode={editMode} setDetail={setDetail} />
              </div>

              <FamilyAfterSchoolSection detail={detail} editMode={editMode} setDetail={setDetail} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <ComprehensiveAssessmentSection detail={detail} editMode={editMode} setDetail={setDetail} onTypeChange={handleAssessmentTypeChange} welfareCategories={welfareCategories} />
            </div>
          </div>
        )}

        {(pageTab === 'plan' || pageTab === 'midcheck' || pageTab === 'eval') && (
          <div style={{ marginTop: 12, pointerEvents: 'auto' }}>
            <div style={{ ...cardS, alignItems: 'center', color: 'var(--text-muted)', padding: '60px 0' }}>
              {ROLE_PAGE_TABS.find(t => t.key === pageTab)?.label} 서식은 준비 중입니다.
            </div>
          </div>
        )}
      </div>

      {previewFile && <FilePreviewModal file={previewFile as any} onClose={() => setPreviewFile(null)} />}
    </div>
  );
}
