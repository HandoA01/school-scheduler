import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Users, ChevronDown, ChevronUp } from 'lucide-react';
import * as XLSX from 'xlsx';
import type { Student, StudentDetailExtra, HomeVisitRecord } from '../types';
import { ALL_COLS, type ColDef } from '../constants/student';
import { readData, writeData } from '../lib/storage';
import { computeStudentStats } from '../lib/studentStats';
import { computeHouseholdQualLabel } from '../lib/householdQual';
import { byGradeClsNumName } from '../lib/sortOrder';
import { gradeCountOf } from '../lib/normalize';
import { printSections } from '../lib/print';
import { parseStudentWorkbook, parsePromotionWorkbook, detectWorkbookKind, buildStudentExportRows, type ParsedStudent } from '../lib/importStudentExcel';
import { auth } from '../firebase';
import StudentFilters, { FilterState } from '../components/student/StudentFilters';
import StudentTable from '../components/student/StudentTable';
import StudentDetail from './StudentDetail';
import PageTitle from '../components/ui/PageTitle';
import ActionButton from '../components/ui/ActionButton';
import SectionCard from '../components/ui/SectionCard';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import ImportPreviewModal, { type ImportPreviewData, type ImportAppRow, type ImportChange } from '../components/student/ImportPreviewModal';

// 학생목록 표의 체크 열(수급자·유형별 현황·위기군)
const CHECK_COL_KEYS = ALL_COLS.filter(c => c.group).map(c => c.key);

// 열 설정 패널에서 보여줄 그룹 묶음. ALL_COLS의 group은 표 헤더용이라 값이 3종류뿐이라,
// 나머지 열(기본정보·기타영역)은 여기서 키를 직접 지정해 채운다.
const PANEL_GROUP_LABELS: Record<string, string> = { 수급자: '수급유형', 유형별현황: '유형별 현황', 위기군: '위기유형' };
const PANEL_EXTRA_GROUPS: Record<string, string[]> = {
  '기본 정보': ['gender', 'manageType', 'householdQual', 'incomeRatio'],
  '기타영역': ['risk_가족수', 'siblings', 'scholarship', 'programCount', 'afterSchool', 'homeVisit', 'summary'],
};
const COL_PANEL_GROUPS: { title: string; cols: ColDef[] }[] = ['기본 정보', '수급유형', '유형별 현황', '위기유형', '기타영역'].map(title => ({
  title,
  cols: ALL_COLS.filter(c => !c.always && (PANEL_GROUP_LABELS[c.group ?? ''] === title || PANEL_EXTRA_GROUPS[title]?.includes(c.key))),
}));
const withCheckDefaults = <T extends object>(s: T): T => {
  const out: any = { ...s };
  for (const k of CHECK_COL_KEYS) if (typeof out[k] !== 'boolean') out[k] = false;
  return out;
};

// 가구유형 필터키 → Student 필드명 매핑
const WELFARE_FIELD_MAP: Record<string, string> = {
  생계: 'welfare_생계', 의료: 'welfare_의료', 주거: 'welfare_주거', 교육: 'welfare_교육',
  한부모: 'welfare_한부모', 차상위: 'welfare_차상위',
};

// ─── 공통 UI ─────────────────────────────────────────────────────────────────


const Section: React.FC<{ title: string; action?: React.ReactNode; children: React.ReactNode }> = ({ title, action, children }) => (
  <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 10px)', boxShadow: 'var(--shadow-card, none)', marginBottom: 14 }}>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ width: 4, height: 18, background: 'var(--primary)', borderRadius: 2 }} />
        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{title}</span>
      </div>
      {action}
    </div>
    <div style={{ padding: '12px 14px' }}>{children}</div>
  </div>
);

// ─── 타입 ─────────────────────────────────────────────────────────────────────

const StatGroup: React.FC<{ title: string; children: React.ReactNode; grow: number; minWidth: number }> = ({ title, children, grow, minWidth }) => (
  <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 10px)', boxShadow: 'var(--shadow-card, none)', padding: '8px 10px', flex: `${grow} 1 0%`, minWidth }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 7 }}>
      <div style={{ width: 4, height: 14, background: 'var(--primary)', borderRadius: 2 }} />
      <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', whiteSpace: 'nowrap' }}>{title}</span>
    </div>
    <div style={{ display: 'flex', alignItems: 'stretch', gap: 5 }}>{children}</div>
  </div>
);

const StatCard: React.FC<{ label: string; value: number; sub?: number; minWidth?: number }> = ({ label, value, sub, minWidth = 48 }) => (
  <div style={{ flex: '1 1 0%', minWidth, border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
    <div style={{ flex: 1, padding: '5px 4px', background: 'var(--surface-2)', textAlign: 'center', fontSize: 10, color: 'var(--text-muted)', whiteSpace: 'pre-line', lineHeight: 1.3, display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 36 }}>{label}</div>
    <div style={{ borderTop: '1px solid var(--border)', background: 'var(--surface)', padding: '4px 4px', textAlign: 'center' }}>
      <span style={{ fontSize: 14, fontWeight: 400, color: 'var(--text)' }}>{sub != null ? sub : value}</span>
      {sub != null && <span style={{ fontSize: 10, fontWeight: 400, color: 'var(--text-muted)' }}>({value})</span>}
    </div>
  </div>
);

// ─── 메인 컴포넌트 ────────────────────────────────────────────────────────────

interface Props {
  onNavigateToHomeVisit?: (recordId: string) => void;
  school?: string;
}

const StudentList: React.FC<Props> = ({ onNavigateToHomeVisit, school = '' }) => {
  const [students, setStudents]       = useState<Student[]>([]);
  const [programParticipants, setProgramParticipants] = useState<Record<string, number>>({});
  const [lastHomeVisit, setLastHomeVisit] = useState<Record<string, string>>({});

  const loadStudents = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    try {
      const [all, allProgs, allVisits] = await Promise.all([
        readData<Student & { userId: string }>('students.json'),
        readData<{ participantStudentIds?: string[]; userId: string }>('programs.json'),
        readData<HomeVisitRecord>('homeVisit.json'),
      ]);
      const mine = all.filter(s => s.userId === uid || s.userId === '');
      const deduped = new Map<string, typeof mine[0]>();
      for (const s of mine) {
        if (!deduped.has(s.id) || s.userId === uid) deduped.set(s.id, s);
      }
      // 표의 체크 열은 boolean일 때만 O 표시·수정이 되므로, 예전에 저장돼 값이 없는 항목은 false로 채운다
      setStudents([...deduped.values()].map(s => ({ ...withCheckDefaults(s), enrolled: s.enrolled !== false })));

      // programs.json에서 각 학생의 참여 프로그램 수 계산
      const counts: Record<string, number> = {};
      allProgs.filter(p => p.userId === uid || p.userId === '').forEach(p => {
        (p.participantStudentIds ?? []).forEach(id => {
          counts[id] = (counts[id] ?? 0) + 1;
        });
      });
      setProgramParticipants(counts);

      // "가정방문" 열은 이 학생 이름으로 등록된 가정방문 기록 중 가장 최근 방문일을 보여준다
      // (예전엔 아무 곳에서도 채워주지 않는 별도 문자열 필드를 보여주고 있었음)
      const latestVisit: Record<string, string> = {};
      allVisits.filter(v => v.userId === uid || v.userId === '').forEach(v => {
        if (!latestVisit[v.studentName] || v.date > latestVisit[v.studentName]) latestVisit[v.studentName] = v.date;
      });
      setLastHomeVisit(latestVisit);
    } catch {
      setStudents([]);
    }
  };

  useEffect(() => { loadStudents(); }, []);
  const [editMode, setEditMode]   = useState(false);
  const [editDraft, setEditDraft] = useState<Student[]>([]);
  const [editingIds, setEditingIds] = useState<Set<string>>(new Set());
  const [deleteMode, setDeleteMode] = useState(false);
  const [selectedForDelete, setSelectedForDelete] = useState<Set<string>>(new Set());
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [colPanelOpen, setColPanelOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [visibleCols, setVisibleCols]   = useState<Set<string>>(new Set(ALL_COLS.map(c => c.key)));
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [importPreview, setImportPreview] = useState<ImportPreviewData | null>(null);
  const [importing, setImporting] = useState(false);
  const [alertMsg, setAlertMsg] = useState<string | null>(null);

  const [filters, setFilters] = useState<FilterState>({
    grade: '', cls: '', name: '', genderM: true, genderF: true,
    household: { 생계: false, 의료: false, 주거: false, 교육: false, 한부모: false, 차상위: false, 기타60이하: false, 기타61이상80이하: false, 일반: false },
    manage: { wer: false, agt: false, pm: false },
    scholarship: { yes: true, no: true },
    enrollStatus: 'enrolled',
  });

  const filtered = useMemo(() => students.filter(s => {
    if (filters.enrollStatus === 'enrolled' && !s.enrolled) return false;
    if (filters.enrollStatus === 'transfer' && (s.enrolled || s.enrollStatus === '졸업')) return false;
    if (filters.enrollStatus === 'graduated' && s.enrollStatus !== '졸업') return false;
    if (filters.grade && String(s.grade) !== filters.grade.replace('학년', '')) return false;
    if (filters.cls   && String((s as any).cls ?? (s as any).class ?? '') !== filters.cls.replace('반', '')) return false;
    if (filters.name  && !s.name.includes(filters.name)) return false;
    if (!filters.genderM && s.gender === '남') return false;
    if (!filters.genderF && s.gender === '여') return false;

    const activeHousehold = (Object.keys(filters.household) as Array<keyof typeof filters.household>).filter(k => filters.household[k]);
    if (activeHousehold.length > 0) {
      const passes = activeHousehold.some(k => {
        if (k === '기타60이하' || k === '기타61이상80이하' || k === '일반') {
          // 가구자격이 "중위소득"인 학생만 대상으로, 소득비율(%) 구간에 따라 나눈다
          if (computeHouseholdQualLabel(s) !== '중위소득') return false;
          const r = parseFloat(s.incomeRatio);
          if (isNaN(r)) return false;
          if (k === '기타60이하') return r <= 60;
          if (k === '기타61이상80이하') return r > 60 && r <= 80;
          return r > 80;
        }
        const field = WELFARE_FIELD_MAP[k];
        return field ? Boolean((s as any)[field]) : false;
      });
      if (!passes) return false;
    }

    const activeManage = (Object.keys(filters.manage) as Array<keyof typeof filters.manage>).filter(k => filters.manage[k]);
    if (activeManage.length > 0) {
      const mt = s.manageType || '';
      const passes = activeManage.some(k => {
        if (k === 'wer') return mt.includes("W'er") || mt === 'W';
        if (k === 'agt') return mt.includes('Agt') || mt.includes('기관연계');
        if (k === 'pm')  return mt.includes('PM')  || mt.includes('프로그램');
        return false;
      });
      if (!passes) return false;
    }

    const activeSch = (Object.keys(filters.scholarship) as Array<keyof typeof filters.scholarship>).filter(k => filters.scholarship[k]);
    if (activeSch.length > 0) {
      const passes = activeSch.some(k => k === 'yes' ? s.scholarship === true : !s.scholarship);
      if (!passes) return false;
    }

    return true;
  }), [students, filters]);

  const stat = useMemo(() => {
    // 조건검색(학년/재학상태 등)에 맞춰 상단 학생현황도 같이 계산한다
    const en = filtered;
    // hh한부모: 법정 한부모급여(welfare_한부모) 전체 수 — 법정 한부모 카드에 "일반 포함" 수로 병기
    const hh한부모 = en.filter(s => s.welfare_한부모).length;
    // 가정유형 묶음 6종 (교육복지 우선지원사업 "유형별 구분" 기준, 각 필드 체크 학생 수 단순 집계)
    const hh탈북 = en.filter(s => s.welfare_탈북).length;
    const hh다문화 = en.filter(s => s.welfare_다문화).length;
    const hh기초학력미달 = en.filter(s => s.risk_미달).length;  // 기초학력미달 = 3RS 필드에 연동
    const hh특수 = en.filter(s => s.welfare_특수).length;
    const hh위탁 = en.filter(s => s.welfare_위탁).length;
    const hh기타 = en.filter(s => s.welfare_기타).length;
    return { ...computeStudentStats(filtered, false), hh한부모, hh탈북, hh다문화, hh기초학력미달, hh특수, hh위탁, hh기타 };
  }, [filtered]);

  type SortableKey = 'grade' | 'cls' | 'num' | 'name';
  const DEFAULT_SORT_ORDER: SortableKey[] = ['grade', 'cls', 'num', 'name'];
  const [sortKey, setSortKey] = useState<SortableKey | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  // 오름차순 -> 내림차순 -> (세 번째 클릭) 정렬 해제, 순으로 순환
  const handleSort = (key: SortableKey) => {
    if (sortKey !== key) { setSortKey(key); setSortDir('asc'); return; }
    if (sortDir === 'asc') setSortDir('desc');
    else setSortKey(null);
  };

  const compareStudentKey = (a: Student, b: Student, key: SortableKey) =>
    key === 'name'
      ? String(a.name ?? '').localeCompare(String(b.name ?? ''), 'ko')
      : (Number((a as any)[key]) || 0) - (Number((b as any)[key]) || 0);

  // 클릭한 열이 1순위(방향은 오름/내림 선택), 나머지 열은 기존 학년>반>번호>이름 순서로 오름차순 tie-break
  const sortStudents = (arr: Student[]) => {
    if (!sortKey) return [...arr].sort(byGradeClsNumName(s => ({ grade: s.grade, cls: s.cls, num: s.num, name: s.name })));
    const dir = sortDir === 'asc' ? 1 : -1;
    const tieBreakKeys = DEFAULT_SORT_ORDER.filter(k => k !== sortKey);
    return [...arr].sort((a, b) => {
      const primary = compareStudentKey(a, b, sortKey) * dir;
      if (primary !== 0) return primary;
      for (const k of tieBreakKeys) {
        const c = compareStudentKey(a, b, k);
        if (c !== 0) return c;
      }
      return 0;
    });
  };

  // "교내 형제/자매" 열은 학생상세의 형제자매 등록(siblingRefs)을 그대로 이름으로 풀어서 보여준다.
  // (예전에는 엑셀로 들어온 별도 siblings 문자열 필드를 보여줬는데, 학생상세에서 형제자매를
  // 추가/삭제해도 그 필드는 갱신되지 않아 실제 등록 내용과 어긋났다)
  const siblingNames = (s: Student): string =>
    (((s as any).detail as StudentDetailExtra | undefined)?.siblingRefs ?? [])
      .map(r => students.find(st => st.id === r.studentId)?.name)
      .filter((n): n is string => !!n)
      .join(', ');

  const activeCols = ALL_COLS.filter(c => visibleCols.has(c.key));
  const displayData = sortStudents(editMode ? editDraft : filtered).map(s => ({
    ...s,
    programCount: (programParticipants[s.id] ?? 0).toString(),
    ...(editMode ? {} : {
      siblings: siblingNames(s),
      homeVisit: lastHomeVisit[s.name] ? lastHomeVisit[s.name].slice(2) : '',
    }),
  }));

  const startEdit  = () => { setEditDraft(filtered.map(s => ({ ...s }))); setEditingIds(new Set(filtered.map(s => s.id))); setEditMode(true); };
  const saveEdit   = async () => {
    const uid = auth.currentUser?.uid;
    if (uid) {
      const all = await readData<Student & { userId: string }>('students.json');
      // 수정 시작 시점에 편집 대상이었던 학생들의 기존 레코드만 제거하고 나머지는 유지.
      // editDraft에서 파생시키면 삭제된 행은 editDraft에서 이미 빠져있어 제거 대상에서 누락되므로,
      // startEdit 시점에 고정해둔 editingIds를 기준으로 삼는다.
      const rest = all.filter(s => !(editingIds.has(s.id) && (s.userId === uid || s.userId === '')));
      const uniqueDraft = [...new Map(editDraft.map(s => [s.id, s])).values()];
      await writeData('students.json', [...rest, ...uniqueDraft.map(s => ({ ...s, userId: uid }))]);
      await loadStudents();
    }
    setEditMode(false);
  };
  const cancelEdit = () => setEditMode(false);

  const handleCellChange = (id: string, key: string, value: string) => {
    setEditDraft(prev => prev.map(s => {
      if (s.id !== id) return s;
      const cast: any = { ...s };
      cast[key] = typeof cast[key] === 'boolean' ? value === 'true' : value;
      return cast;
    }));
  };

  const toggleCol = (key: string) => setVisibleCols(prev => { const n = new Set(prev); n.has(key) ? n.delete(key) : n.add(key); return n; });
  const toggleColGroup = (keys: string[]) => setVisibleCols(prev => {
    const allOn = keys.every(k => prev.has(k));
    const n = new Set(prev);
    keys.forEach(k => allOn ? n.delete(k) : n.add(k));
    return n;
  });

  const startDeleteMode  = () => { setSelectedForDelete(new Set()); setDeleteMode(true); };
  const cancelDeleteMode = () => { setSelectedForDelete(new Set()); setDeleteMode(false); };
  const toggleSelectForDelete = (id: string) => setSelectedForDelete(prev => {
    const n = new Set(prev);
    n.has(id) ? n.delete(id) : n.add(id);
    return n;
  });
  const deleteSelected = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const all = await readData<Student & { userId: string }>('students.json');
    await writeData('students.json', all.filter(s => !selectedForDelete.has(s.id)));
    setConfirmDeleteOpen(false);
    cancelDeleteMode();
    await loadStudents();
  };

  const importFileRef = useRef<HTMLInputElement>(null);

  // 같은 학생인지 판단하는 기준(이름+생년월일, 없으면 학년/반/번호/이름) - 미리보기 계산과 실제 저장에서 동일하게 써야 한다.
  const findExistingStudentIndex = (mine: (Student & { birthDate?: string })[], p: ParsedStudent): number => {
    const byNameBirth = p.birthDate ? mine.findIndex(s => s.name === p.name && s.birthDate === p.birthDate) : -1;
    if (byNameBirth !== -1) return byNameBirth;
    return mine.findIndex(s => s.grade === p.grade && s.cls === p.cls && s.num === p.num && s.name === p.name);
  };

  // 불러오기 버튼을 누르면 바로 저장하지 않고, 먼저 어떻게 읽혔는지 미리보기로 보여준다.
  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    const buf = await file.arrayBuffer();
    let wb: XLSX.WorkBook;
    try {
      wb = XLSX.read(buf, { type: 'array' });
    } catch (err) {
      setAlertMsg(`파일을 열 수 없습니다.\n엑셀(.xlsx) 형식으로 저장된 파일인지 확인해주세요.\n(${(err as Error).message ?? err})`);
      return;
    }
    const kind = detectWorkbookKind(wb);

    if (kind === 'application') {
      const { students: parsed, skipped, warnings, syncableFields } = parseStudentWorkbook(wb);
      if (parsed.length === 0) {
        setAlertMsg(['불러올 학생 데이터를 찾지 못했습니다.', ...warnings].join('\n'));
        return;
      }
      const all = await readData<Student & { userId: string }>('students.json');
      const mine = all.filter(s => s.userId === uid || s.userId === '');

      const rows: ImportAppRow[] = parsed.map(p => {
        const existingIdx = findExistingStudentIndex(mine, p);
        if (existingIdx === -1) return { parsed: p, status: 'new', changes: [] };
        const existing = mine[existingIdx];
        const changes: ImportChange[] = [];
        syncableFields.forEach(field => {
          const newValue = (p as any)[field];
          const oldValue = (existing as any)[field];
          // 새 값이 빈 문자열이면 "이 행엔 값이 없다"가 아니라 "열은 찾았는데 이 학생 칸이 비어있다"일 수
          // 있어, 빈 값으로 기존 값을 지우지는 않는다 (체크박스는 false도 유효한 값이라 그대로 비교)
          if (typeof newValue === 'string' && newValue.trim() === '') return;
          if (newValue !== oldValue) changes.push({ field, oldValue, newValue });
        });
        return { parsed: p, status: changes.length > 0 ? 'updated' : 'unchanged', changes, existingId: existing.id };
      });
      // 신규/수정이 위로, 변경없음은 아래로 (같은 상태 안에서는 원래 순서 유지)
      const statusOrder = { new: 0, updated: 1, unchanged: 2 } as const;
      rows.sort((a, b) => statusOrder[a.status] - statusOrder[b.status]);

      setImportPreview({ kind: 'application', rows, skipped, warnings });
    } else if (kind === 'promotion') {
      const { rows: promoRows, warnings } = parsePromotionWorkbook(wb);
      if (promoRows.length === 0) {
        setAlertMsg(['반편성내역에서 진급 대상을 찾지 못했습니다.', ...warnings].join('\n'));
        return;
      }
      const all = await readData<Student & { userId: string }>('students.json');
      const mine = all.filter(s => s.userId === uid || s.userId === '');
      const unmatchedIdx = new Set<number>();
      promoRows.forEach((p, i) => {
        const idx = mine.findIndex(s => s.grade === p.oldGrade && s.cls === p.oldCls && s.num === p.oldNum && s.name === p.oldName);
        if (idx === -1) unmatchedIdx.add(i);
      });
      setImportPreview({ kind: 'promotion', rows: promoRows, warnings, unmatchedIdx });
    } else {
      setAlertMsg('엑셀 양식을 인식하지 못했습니다. 학생 신청서 또는 반편성내역 양식인지 확인해주세요.');
    }
  };

  // 미리보기에서 "가져오기"를 눌렀을 때 실제로 저장한다.
  const confirmImport = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid || !importPreview) return;
    setImporting(true);
    try {
      const all = await readData<Student & { userId: string }>('students.json');
      const mine = all.filter(s => s.userId === uid || s.userId === '');
      const others = all.filter(s => !(s.userId === uid || s.userId === ''));

      if (importPreview.kind === 'application') {
        let created = 0, updated = 0, unchanged = 0;
        const merged = [...mine];
        importPreview.rows.forEach(row => {
          if (row.status === 'new') {
            merged.push({ ...row.parsed, userId: uid } as unknown as Student & { userId: string });
            created++;
          } else if (row.status === 'updated') {
            const idx = merged.findIndex(s => s.id === row.existingId);
            if (idx !== -1) {
              const patch: Record<string, string | boolean> = {};
              row.changes.forEach(c => { patch[c.field] = c.newValue; });
              merged[idx] = { ...merged[idx], ...patch };
              updated++;
            }
          } else {
            unchanged++;
          }
        });
        await writeData('students.json', [...others, ...merged]);
        await loadStudents();
        setImportPreview(null);
        setAlertMsg(`${created}명 신규 추가, ${updated}명 정보 갱신, ${unchanged}명 변경사항 없음${importPreview.skipped ? `, ${importPreview.skipped}건 형식 오류로 건너뜀` : ''}`);
      } else {
        let promoted = 0, unmatched = 0;
        const merged = mine.map(s => ({ ...s }));
        importPreview.rows.forEach(p => {
          const idx = merged.findIndex(s => s.grade === p.oldGrade && s.cls === p.oldCls && s.num === p.oldNum && s.name === p.oldName);
          if (idx === -1) { unmatched++; return; }

          const target = merged[idx] as Student & { userId: string; gradeData?: Record<number, any> };
          const oldGradeNum = Number(p.oldGrade) || 0;
          const prevSnapshot = target.gradeData?.[oldGradeNum] ?? {};
          target.gradeData = {
            ...target.gradeData,
            [oldGradeNum]: {
              class: Number(p.oldCls) || null, number: Number(p.oldNum) || null,
              householdQualification: target.householdQual, caseManagement: false,
              contact: '', guardianPhone: '', studentPhone: '', zipCode: '', address: '',
              riskLevel: '', strengths: '', difficulties: '', scholarships: '', opinion: '', memo: '',
              ...prevSnapshot, // 이미 학년별 상세정보가 있으면 그 값을 우선 보존
            },
          };
          target.grade = p.newGrade;
          target.cls = p.newCls;
          target.num = p.newNum;
          target.name = p.newName;
          promoted++;
        });
        await writeData('students.json', [...others, ...merged]);
        await loadStudents();
        setImportPreview(null);
        setAlertMsg(`${promoted}명 진급 반영, ${unmatched}명은 학생목록에 없어 무시`);
      }
    } finally {
      setImporting(false);
    }
  };

  const exportExcel = () => {
    const aoa = buildStudentExportRows(filtered);
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, '학생명단');
    XLSX.writeFile(wb, '학생명단.xlsx');
  };

  const handlePrint = () => {
    printSections(['student-status-print', 'student-table-print'], '학생 목록');
  };

  return (
    <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%' }}>
      <PageTitle title="학생현황 및 조회" breadcrumb={['학생관리', '학생현황 및 조회']} actions={<>
        <input ref={importFileRef} type="file" style={{ display: 'none' }} onChange={handleImportFile} />
        <ActionButton variant="secondary" onClick={handlePrint}>프린터</ActionButton>
        <ActionButton variant="primary" onClick={exportExcel}>엑셀저장</ActionButton>
        <ActionButton variant="primary" onClick={() => importFileRef.current?.click()}>학생 불러오기</ActionButton>
      </>} />

      {/* 1. 학생현황 */}
      <div id="student-status-print">
      <Section title="2026학년도 학생현황">
        <div style={{ display: 'flex', gap: 6, alignItems: 'stretch', justifyContent: 'flex-start', overflowX: 'auto', overflowY: 'hidden' }}>
          {/* 우선지원학생수 */}
          <div style={{ background: 'var(--primary)', borderRadius: 14, padding: '14px 22px', flex: '1 1 0%', minWidth: 100, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--on-primary)', gap: 6 }}>
            <span style={{ fontSize: 14, fontWeight: 500, textAlign: 'center', lineHeight: 1.3, whiteSpace: 'nowrap' }}>우선지원학생수</span>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 3 }}>
                <span style={{ fontSize: 32, fontWeight: 800, lineHeight: 1 }}>{stat.계}</span>
                <span style={{ fontSize: 14, fontWeight: 500 }}>명</span>
              </div>
              <Users size={18} color="rgba(255,255,255,0.85)" style={{ marginBottom: 3 }} />
            </div>
          </div>
          <StatGroup title="교육복지 우선지원사업 학생현황" grow={4} minWidth={240}>
            <StatCard label={"기초생활\n수급"} value={stat.기초} />
            <StatCard label={"법정\n한부모"} value={stat.한부모} sub={stat.hh한부모} />
            <StatCard label={"법정\n차상위"} value={stat.차상위} />
            <StatCard label={"중위소득\n60% 이하"} value={stat.중위60} />
          </StatGroup>
          <StatGroup title="비법정대상자" grow={3} minWidth={300}>
            <StatCard label={"학교장(담임)\n추천"} value={stat.학교장} minWidth={88} />
            <StatCard label={"잠재적 지원대상\n(61%~80%)"} value={stat.잠재적지원대상} minWidth={108} />
            <StatCard label={"일반 학생\n(81%이상)"} value={stat.일반} minWidth={86} />
          </StatGroup>
          <StatGroup title="가정유형" grow={7} minWidth={430}>
            <StatCard label={"탈북\n가정학생"} value={stat.hh탈북} />
            <StatCard label={"다문화\n가정학생"} value={stat.hh다문화} />
            <StatCard label={"기초학력\n미달학생"} value={stat.hh기초학력미달} />
            <StatCard label={"특수교육\n대상자"} value={stat.hh특수} />
            <StatCard label={"가정위탁\n보호"} value={stat.hh위탁} />
            <StatCard label={"기타"} value={stat.hh기타} />
          </StatGroup>
        </div>
      </Section>
      </div>

      {/* 2. 조건검색 */}
      <div style={{ marginBottom: 14 }}>
        <SectionCard title="조건검색" action={
          <button onClick={() => setFiltersOpen(o => !o)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 10px', border: '1px solid var(--border)', borderRadius: 7, background: 'var(--surface)', color: 'var(--text-muted)', fontSize: 10, cursor: 'pointer', fontFamily: 'inherit' }}>
            {filtersOpen ? '상세조건 접기' : '상세조건 펼치기'}
            {filtersOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        }>
          <StudentFilters filters={filters} onChange={patch => setFilters(f => ({ ...f, ...patch }))} showAdvanced={filtersOpen} gradeCount={gradeCountOf(school)} />
        </SectionCard>
      </div>

      {/* 3. 학생 목록 */}
      <div id="student-table-print">
      <Section title="학생 목록" action={
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', paddingRight: 14 }}>
          <div style={{ position: 'relative' }}>
            <button onClick={() => setColPanelOpen(p => !p)} style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '5px 12px', border: '0.5px solid var(--border)', borderRadius: 7, fontSize: 11, cursor: 'pointer', background: 'var(--surface-2)', color: 'var(--text)' }}>
              열 설정
            </button>
            {colPanelOpen && (
              <div style={{ position: 'absolute', right: 0, top: 'calc(100% + 4px)', background: 'var(--surface)', border: '0.5px solid var(--border)', borderRadius: 10, padding: 14, zIndex: 50, width: 300, maxHeight: 480, overflowY: 'auto', boxShadow: '0 4px 16px rgba(0,0,0,.1)' }}>
                <div style={{ fontSize: 11, fontWeight: 500, color: 'var(--text)', marginBottom: 10 }}>표시할 열 선택</div>
                {COL_PANEL_GROUPS.map(group => {
                  const groupKeys = group.cols.map(c => c.key);
                  const allChecked = groupKeys.length > 0 && groupKeys.every(k => visibleCols.has(k));
                  return (
                    <div key={group.title} style={{ marginBottom: 12 }}>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 700, color: 'var(--text)', cursor: 'pointer', border: '1px solid var(--border)', borderRadius: 12, padding: '3px 10px', marginBottom: 8 }}>
                        <input type="checkbox" checked={allChecked} onChange={() => toggleColGroup(groupKeys)} style={{ accentColor: 'var(--primary)' }} />
                        {group.title}
                      </label>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, paddingLeft: 4 }}>
                        {group.cols.map(c => (
                          <label key={c.key} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10, cursor: 'pointer', color: 'var(--text)' }}>
                            <input type="checkbox" checked={visibleCols.has(c.key)} onChange={() => toggleCol(c.key)} style={{ accentColor: 'var(--primary)' }} />
                            {c.label}
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })}
                <ActionButton variant="secondary" onClick={() => setColPanelOpen(false)} style={{ width: '100%', marginTop: 4, justifyContent: 'center' }}>닫기</ActionButton>
              </div>
            )}
          </div>
          {editMode ? (
            <>
              <ActionButton variant="secondary" onClick={cancelEdit}>취소</ActionButton>
              <ActionButton variant="primary" onClick={saveEdit}>저장</ActionButton>
            </>
          ) : deleteMode ? (
            <>
              <ActionButton variant="secondary" onClick={cancelDeleteMode}>취소</ActionButton>
              <ActionButton variant="danger" onClick={() => setConfirmDeleteOpen(true)} disabled={selectedForDelete.size === 0}>
                선택 삭제{selectedForDelete.size > 0 ? ` (${selectedForDelete.size})` : ''}
              </ActionButton>
            </>
          ) : (
            <>
              <ActionButton variant="secondary" onClick={() => setShowCreateModal(true)}>+ 신규 입력</ActionButton>
              <ActionButton variant="primary" onClick={startEdit}>수정</ActionButton>
              <ActionButton variant="secondary" onClick={startDeleteMode}>삭제</ActionButton>
            </>
          )}
        </div>
      }>
        <StudentTable
          displayData={displayData}
          activeCols={activeCols}
          editMode={editMode}
          onCellChange={handleCellChange}
          deleteMode={deleteMode}
          selectedForDelete={selectedForDelete}
          onToggleSelectForDelete={toggleSelectForDelete}
          onRowClick={s => setSelectedStudentId(s.id)}
          sortKey={sortKey}
          sortDir={sortDir}
          onSort={handleSort}
        />
      </Section>
      </div>

      {selectedStudentId && (
        <StudentDetail
          studentId={selectedStudentId}
          onBack={() => setSelectedStudentId(null)}
          onUpdated={loadStudents}
          onNavigateToHomeVisit={onNavigateToHomeVisit}
        />
      )}
      {showCreateModal && (
        <StudentDetail studentId={null} onBack={() => setShowCreateModal(false)} onUpdated={loadStudents} />
      )}
      {importPreview && (
        <ImportPreviewModal data={importPreview} onConfirm={confirmImport} onCancel={() => setImportPreview(null)} confirming={importing} />
      )}
      <ConfirmDialog open={alertMsg !== null} title="학생정보" hideCancel confirmVariant="primary"
        message={alertMsg ?? ''} onConfirm={() => setAlertMsg(null)} />
      <ConfirmDialog open={confirmDeleteOpen} title="학생정보"
        message={`선택한 학생 ${selectedForDelete.size}명을 삭제할까요?`}
        onConfirm={deleteSelected}
        onCancel={() => setConfirmDeleteOpen(false)} />
    </div>
  );
};

export default StudentList;