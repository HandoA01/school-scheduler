import { isFocusStudent } from '../../constants/program';
import React, { useEffect, useMemo, useState } from 'react';
import { Pencil, ClipboardList, Target, ListChecks, Users, Activity, MessageSquare, CalendarCheck } from 'lucide-react';
import type { CounselingRecord, CaseConferenceRecord, ProcessLogRecord, MonitoringRecord, StudentDetailExtra } from '../../types';
import type { ProgramRecord } from '../../constants/program';
import { readData, writeData } from '../../lib/storage';
import { EMPTY_DETAIL } from '../../constants/student';
import { byGradeClsNumName } from '../../lib/sortOrder';
import { auth } from '../../firebase';
import type { FullStudent, WelfareServiceCategoryGroup } from '../studentDetail/common';
import { loadWelfareServiceItems, groupByCategory } from '../../lib/welfareServiceItems';
import { ReferralSection, VerdictBlock, ComprehensiveAssessmentSection } from '../studentDetail/AssessmentSection';
import { ConsentCard, PlanAttachmentCard, InterventionPlanCard, ProcessLogCard } from '../studentDetail/PlanSection';
import { MonitoringRoundCard, MidCheckReportCard } from '../studentDetail/MidCheckSection';
import { CaseProgressCard, CloseReportCard } from '../studentDetail/EvalSection';
import { CaseConfListCard, CaseConfFormCard, ParticipantPanel } from '../studentDetail/CaseConfSection';
import StudentDetail, { type PageTab } from '../StudentDetail';
import PageTitle from '../../components/ui/PageTitle';
import TitleMark from '../../components/ui/TitleMark';
import ActionButton from '../../components/ui/ActionButton';
import Select from '../../components/ui/Select';
import { Table, Th, Td, Tr, EmptyRow, Pager } from '../../components/ui/Table';
import { card, filterSelect, FilterBar, SearchBox, Labeled, ListCount, Pill, Section, DetailRow, Rows, BodyText, Muted, fmtDate, useListKeys, type Tint } from './common';
import { Avatar } from './StudentListBright';
import { CASE_STAGES, caseStageOf, caseStateOf, autoCaseStage, type CaseStage, type CaseState } from '../../lib/caseStage';
import { belongsTo } from '../../lib/studentLink';

// 학생관리 > 집중지원 학생 (컬러 모드). 학생현황에서 사례관리 역할(W'er·Agt·PM)이 있는 학생만 모은다.
// 학생세부정보에서 사례회의~평가·종결 탭이 보이는 학생과 같은 기준이다.
// 탭은 학생세부정보 탭 내용을 줄여 보여주고, 칸의 '수정'은 그 자리에서 학생세부정보와 같은 입력 카드로 고친다.

// embedded: 프로그램 상세(맞춤형 통합사례관리) 안에 넣을 때 페이지 제목·여백 없이
// onClose: 사업 총괄표(컬러)에서 맞춤형 통합사례관리를 눌러 열었을 때 오른쪽 위 [닫기]로 돌아가기
interface Props { onNavigateToHomeVisit: (recordId: string) => void; embedded?: boolean; onClose?: () => void }

const PAGE_SIZE = 12;
const curGradeOf = (s: FullStudent) => s.currentGrade ?? (Number(s.grade) || 1);
const gradeInfoOf = (s: FullStudent) => s.gradeData?.[curGradeOf(s)];
const isFocus = (s: FullStudent) => isFocusStudent(s);
const STATE_TINT: Record<CaseState, Tint> = { 대기: { tone: 'warning' }, 진행중: { tone: 'success' }, 완료: { tone: 'neutral' } };
const ageOf = (birth?: string) => {
  const m = /^(\d{4})\D?(\d{2})\D?(\d{2})/.exec(birth ?? '');
  if (!m) return null;
  const now = new Date(), b = new Date(+m[1], +m[2] - 1, +m[3]);
  return now.getFullYear() - b.getFullYear() - (now < new Date(now.getFullYear(), b.getMonth(), b.getDate()) ? 1 : 0);
};

export default function FocusStudentBright({ onNavigateToHomeVisit, embedded, onClose }: Props) {
  const [students, setStudents] = useState<FullStudent[]>([]);
  const [counseling, setCounseling] = useState<CounselingRecord[]>([]);
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [confs, setConfs] = useState<CaseConferenceRecord[]>([]);
  const [logs, setLogs] = useState<ProcessLogRecord[]>([]);
  const [mons, setMons] = useState<MonitoringRecord[]>([]);
  const [directory, setDirectory] = useState<FullStudent[]>([]); // 사례회의 참여 학생 고르기용 (모든 학생)
  const [welfareCategories, setWelfareCategories] = useState<WelfareServiceCategoryGroup[]>([]);
  const [query, setQuery] = useState('');
  const [grade, setGrade] = useState('');
  const [cls, setCls] = useState('');
  const [state, setState] = useState<'' | CaseState>('');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | undefined>(undefined);
  const [detailTab, setDetailTab] = useState<PageTab>('basic');
  const [tab, setTab] = useState<FocusTab>('사례정보');

  const load = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const mine = <T extends { userId?: string }>(l: T[]) => l.filter(r => r.userId === uid || r.userId === '');
    const [all, couns, progs, cc, pl, mo, welfare] = await Promise.all([
      readData<FullStudent>('students.json'), readData<CounselingRecord>('counseling.json'), readData<ProgramRecord>('programs.json'),
      readData<CaseConferenceRecord>('caseconference.json'), readData<ProcessLogRecord>('processlog.json'), readData<MonitoringRecord>('monitoring.json'),
      loadWelfareServiceItems(uid),
    ]);
    setWelfareCategories(groupByCategory(welfare));
    const dedup = new Map<string, FullStudent>();
    for (const s of mine(all)) if (!dedup.has(s.id) || s.userId === uid) dedup.set(s.id, s);
    setDirectory([...dedup.values()]);
    setStudents([...dedup.values()].filter(isFocus));
    setCounseling(mine(couns)); setPrograms(mine(progs)); setConfs(mine(cc)); setLogs(mine(pl)); setMons(mine(mo));
  };
  useEffect(() => { load(); }, []);

  const countsOf = (id: string) => ({ processLogs: logs.filter(l => l.studentId === id).length, monitorings: mons.filter(m => m.studentId === id).length });
  const stageMap = useMemo(() => Object.fromEntries(students.map(s => [s.id, caseStageOf(s.detail, countsOf(s.id))])) as Record<string, CaseStage>, [students, logs, mons]);

  const grades = useMemo(() => [...new Set(students.map(s => s.grade).filter(Boolean))].sort(), [students]);
  const classes = useMemo(() => [...new Set(students.filter(s => !grade || s.grade === grade).map(s => s.cls).filter(Boolean))].sort((a, b) => Number(a) - Number(b)), [students, grade]);
  const filtered = useMemo(() => students.filter(s => {
    if (grade && s.grade !== grade) return false;
    if (cls && s.cls !== cls) return false;
    if (state && caseStateOf(stageMap[s.id]) !== state) return false;
    return !query.trim() || s.name.includes(query.trim());
  }).sort(byGradeClsNumName(s => ({ grade: s.grade, cls: s.cls, num: s.num, name: s.name }))), [students, grade, cls, state, query, stageMap]);
  useEffect(() => { setPage(1); }, [grade, cls, state, query]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const selected = students.find(s => s.id === selectedId) ?? filtered[0] ?? null;
  const cursorId = useListKeys(filtered.map(s => s.id), selected?.id, setSelectedId, { enabled: detailId === undefined, pageSize: PAGE_SIZE, onPage: setPage });

  // 단계 직접 고르기: 자동 값과 같은 걸 고르면 직접 고른 값을 지운다 (다시 자동으로 따라가게)
  const setStage = async (s: FullStudent, st: CaseStage) => {
    const auto = autoCaseStage(s.detail, countsOf(s.id));
    const all = await readData<FullStudent>('students.json');
    await writeData('students.json', all.map(x => x.id !== s.id ? x : { ...x, detail: { ...EMPTY_DETAIL(), ...x.detail, caseStageOverride: st === auto ? undefined : st } }));
    load();
  };

  // 그 자리 고치기: 학생세부정보 핸들러와 같은 파일에 같은 모양으로 저장한다
  const uidOf = () => auth.currentUser?.uid ?? '';
  const ops: CaseOps = {
    saveDetail: async (id, detail) => {
      const all = await readData<FullStudent>('students.json');
      await writeData('students.json', all.map(x => x.id !== id ? x : { ...x, detail: { ...EMPTY_DETAIL(), ...x.detail, ...detail } }));
      await load();
    },
    addLog: async (studentId, rec) => {
      const all = await readData<ProcessLogRecord>('processlog.json');
      await writeData('processlog.json', [...all, { ...rec, id: `pl${Date.now()}`, userId: uidOf(), studentId }]);
      await load();
    },
    delLog: async id => { const all = await readData<ProcessLogRecord>('processlog.json'); await writeData('processlog.json', all.filter(r => r.id !== id)); await load(); },
    addMon: async (studentId, rec) => {
      const all = await readData<MonitoringRecord>('monitoring.json');
      const round = all.filter(r => r.studentId === studentId).length + 1;
      await writeData('monitoring.json', [...all, { ...rec, id: `mo${Date.now()}`, userId: uidOf(), studentId, round }]);
      await load();
    },
    delMon: async id => { const all = await readData<MonitoringRecord>('monitoring.json'); await writeData('monitoring.json', all.filter(r => r.id !== id)); await load(); },
    addConf: async rec => {
      const all = await readData<CaseConferenceRecord>('caseconference.json');
      await writeData('caseconference.json', [...all, { ...rec, id: `cc${Date.now()}`, userId: uidOf() }]);
      await load();
    },
    delConf: async id => { const all = await readData<CaseConferenceRecord>('caseconference.json'); await writeData('caseconference.json', all.filter(r => r.id !== id)); await load(); },
  };

  return (
    <div style={embedded ? undefined : { padding: '24px 28px' }}>
      {!embedded && <PageTitle title="집중지원 학생" breadcrumb={onClose ? ['사업관리', '사업 총괄표', '맞춤형 통합사례관리'] : ['학생관리', '집중지원 학생']} actions={onClose && <ActionButton variant="secondary" onClick={onClose}>닫기</ActionButton>} />}
      <FilterBar>
        <SearchBox value={query} onChange={setQuery} placeholder="학생 이름을 입력하세요." />
        <Labeled label="학년"><Select value={grade} onChange={v => { setGrade(v); setCls(''); }} style={filterSelect} options={[{ value: '', label: '전체' }, ...grades.map(g => ({ value: String(g), label: `${g}학년` }))]} /></Labeled>
        <Labeled label="반"><Select value={cls} onChange={setCls} style={filterSelect} options={[{ value: '', label: '전체' }, ...classes.map(c => ({ value: String(c), label: `${c}반` }))]} /></Labeled>
        <Labeled label="사례상태"><Select<'' | CaseState> value={state} onChange={setState} style={filterSelect} options={[{ value: '', label: '전체' }, { value: '대기', label: '대기' }, { value: '진행중', label: '진행중' }, { value: '완료', label: '완료' }]} /></Labeled>
      </FilterBar>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-start', marginTop: 12 }}>
        <div data-tour="focus-list" style={{ ...card, padding: 12, ...(embedded ? { flex: '0 0 230px' } : { flex: '1 1 0', minWidth: 300, maxWidth: 420 }) }}>
          <ListCount n={filtered.length} unit="명" />
          <Table>
            <thead><tr>{(embedded ? ['학년/반', '학생명', '사례상태'] : ['학년/반', '번호', '학생명', '사례상태']).map(h => <Th key={h}>{h}</Th>)}</tr></thead>
            <tbody>
              {pageRows.map(s => {
                const st = caseStateOf(stageMap[s.id]);
                return (
                  <Tr key={s.id} selected={selected?.id === s.id} active={cursorId === s.id} onClick={() => setSelectedId(s.id)}>
                    <Td>{s.grade}-{s.cls}</Td>{!embedded && <Td>{s.num}</Td>}<Td style={{ fontWeight: 600 }}>{s.name}</Td>
                    <Td><Pill tint={STATE_TINT[st]}>{st}</Pill></Td>
                  </Tr>
                );
              })}
              {pageRows.length === 0 && <EmptyRow colSpan={embedded ? 3 : 4}>{students.length ? '조건에 맞는 학생이 없습니다.' : '학생현황에서 사례관리 역할(교육복지사·기관연계·프로그램 관리)을 정한 학생이 여기에 모여요.'}</EmptyRow>}
            </tbody>
          </Table>
          <Pager page={page} pageCount={pageCount} onChange={setPage} />
        </div>
        <div style={{ flex: '3 1 0', minWidth: 640 }}>
          {selected
            ? <CasePanel s={selected} stage={stageMap[selected.id]} autoStage={autoCaseStage(selected.detail, countsOf(selected.id))} onStage={st => setStage(selected, st)}
                counseling={counseling.filter(c => belongsTo(c, selected.id, directory))}
                programs={programs.filter(p => p.participantStudentIds?.includes(selected.id))}
                confs={confs.filter(c => c.subjectStudentId === selected.id)}
                logs={logs.filter(l => l.studentId === selected.id)}
                mons={mons.filter(m => m.studentId === selected.id)}
                tab={tab} setTab={setTab} ops={ops} welfareCategories={welfareCategories} directory={directory}
                onEdit={t => { setDetailTab(t); setDetailId(selected.id); }} />
            : <div style={{ ...card, padding: 40, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>학생을 선택하세요.</div>}
        </div>
      </div>

      {detailId !== undefined && (
        <StudentDetail studentId={detailId} initialTab={detailTab} initialName="" onBack={() => setDetailId(undefined)} onUpdated={load} onNavigateToHomeVisit={onNavigateToHomeVisit} />
      )}
    </div>
  );
}


// ─── 오른쪽 사례 화면 ────────────────────────────────────────────
// 탭마다 학생세부정보의 탭 내용을 줄여 보여준다. 칸의 '수정'을 누르면 그 칸이 학생세부정보와 같은 입력 카드로 바뀌어
// 그 자리에서 고친다 (글은 '저장'을 눌러야 저장, 과정기록·중간점검·사례회의 추가/삭제는 누르는 즉시 저장)
const FOCUS_TABS = ['사례정보', '욕구사정', '지원계획', '지원내역', '사례회의', '모니터링', '종결'] as const;
type FocusTab = typeof FOCUS_TABS[number];
type EditKey = 'caseinfo' | 'referral' | 'verdict' | 'assess' | 'plan' | 'consent' | 'logs' | 'conf' | 'mon' | 'progress' | 'close';

interface CaseOps {
  saveDetail: (studentId: string, detail: StudentDetailExtra) => Promise<void>;
  addLog: (studentId: string, rec: Omit<ProcessLogRecord, 'id' | 'userId' | 'studentId'>) => Promise<void>;
  delLog: (id: string) => Promise<void>;
  addMon: (studentId: string, rec: Omit<MonitoringRecord, 'id' | 'userId' | 'studentId' | 'round'>) => Promise<void>;
  delMon: (id: string) => Promise<void>;
  addConf: (rec: Omit<CaseConferenceRecord, 'id' | 'userId'>) => Promise<void>;
  delConf: (id: string) => Promise<void>;
}

const desc = (a: { date: string }, b: { date: string }) => (b.date || '').localeCompare(a.date || '');
const join = (list?: string[], other?: string) => [...(list ?? []).filter(v => v !== '기타'), other].filter(t => t?.trim()).join(', ');
const cut: React.CSSProperties = { textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
const cutC: React.CSSProperties = { ...cut, textAlign: 'center' }; // 좁은 칸: 넘치면 말줄임 (표에 가로 스크롤 안 생기게)
const wrapL: React.CSSProperties = { textAlign: 'left', whiteSpace: 'pre-wrap', wordBreak: 'keep-all' };

const Pair: React.FC<{ children: React.ReactNode }> = ({ children }) => <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>{children}</div>;
// 고치는 중인 칸은 한 줄을 다 쓴다 (입력 카드가 넓어서)
const Half: React.FC<{ w?: number; min?: number; wide?: boolean; children: React.ReactNode }> = ({ w = 1, min = 300, wide, children }) => (
  <div style={{ flex: wide ? '1 1 100%' : `${w} 1 0`, minWidth: min, display: 'flex', flexDirection: 'column', gap: 12 }}>{children}</div>
);
const Para: React.FC<{ label: string; text?: string }> = ({ label, text }) => (
  <div>
    <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 2 }}>{label}</div>
    {text?.trim() ? <BodyText>{text}</BodyText> : <Muted>-</Muted>}
  </div>
);

const CasePanel: React.FC<{
  s: FullStudent; stage: CaseStage; autoStage: CaseStage; onStage: (st: CaseStage) => void;
  counseling: CounselingRecord[]; programs: ProgramRecord[]; confs: CaseConferenceRecord[]; logs: ProcessLogRecord[]; mons: MonitoringRecord[];
  tab: FocusTab; setTab: (t: FocusTab) => void; onEdit: (t: PageTab) => void;
  ops: CaseOps; welfareCategories: WelfareServiceCategoryGroup[]; directory: FullStudent[];
}> = ({ s, stage, autoStage, onStage, counseling, programs, confs, logs, mons, tab, setTab, onEdit, ops, welfareCategories, directory }) => {
  const saved = { ...EMPTY_DETAIL(), ...s.detail };
  const [editing, setEditing] = useState<EditKey | null>(null);
  const [draft, setDraft] = useState<StudentDetailExtra>(saved);
  const [busy, setBusy] = useState(false);
  const [confStudents, setConfStudents] = useState<string[]>([]);
  const [confAdults, setConfAdults] = useState<string[]>([]);
  useEffect(() => { setEditing(null); }, [s.id, tab]);
  // 보기는 저장된 값, 고치는 칸은 draft
  const d = editing ? draft : saved;
  const setD = <K extends keyof StudentDetailExtra>(k: K, v: StudentDetailExtra[K]) => setDraft(p => ({ ...p, [k]: v }));
  const start = (k: EditKey) => { setDraft(saved); setConfStudents([]); setConfAdults([]); setEditing(k); };
  const save = async () => { setBusy(true); try { await ops.saveDetail(s.id, draft); setEditing(null); } finally { setBusy(false); } };
  const studentLabel = `${s.grade}학년 ${s.cls}반 ${s.name}`;

  const gi = gradeInfoOf(s);
  const age = ageOf(s.birthDate);
  const guardian = (saved.familyMembers ?? []).find(m => m.isPrimary) ?? saved.familyMembers?.[0];
  const goals = (saved.planGoals ?? []).map((g, i) => ({ ...g, i })).filter(g => g.shortGoal?.trim() || g.actionPlan?.trim());
  const stageIdx = CASE_STAGES.indexOf(stage);
  const sortedLogs = [...logs].sort(desc), sortedConfs = [...confs].sort(desc), sortedMons = [...mons].sort(desc);
  const isA = saved.assessmentType !== '나형'; // 학생세부정보와 같게: 비어 있으면 가형

  // 칸 하나: 보기(제목 + 수정 버튼) ↔ 고치기(같은 입력 카드 + 저장·취소). records면 추가·삭제가 즉시 저장이라 '닫기'만
  const box = (key: EditKey, title: string, icon: React.ReactNode, view: React.ReactNode, editor: () => React.ReactNode, opt: { grow?: boolean; records?: boolean } = {}) =>
    editing === key ? (
      <div style={{ border: '2px solid var(--primary)', borderRadius: 'var(--r-8)', padding: 12, display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <TitleMark icon={<span style={{ color: 'var(--primary)', display: 'flex' }}>{icon}</span>} />
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--gray-700)' }}>{title} 고치기</span>
          <span style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
            {opt.records
              ? <ActionButton variant="primary" onClick={() => setEditing(null)}>닫기</ActionButton>
              : <>
                <ActionButton variant="secondary" onClick={() => setEditing(null)} disabled={busy}>취소</ActionButton>
                <ActionButton variant="primary" onClick={save} disabled={busy}>{busy ? '저장 중…' : '저장'}</ActionButton>
              </>}
          </span>
        </div>
        {opt.records && <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>추가·삭제는 누르는 즉시 저장돼요.</div>}
        {editor()}
      </div>
    ) : (
      <Section title={title} icon={icon} grow={opt.grow} extra={<ActionButton variant="secondary" onClick={() => start(key)} disabled={!!editing}><Pencil size={11} style={{ marginRight: 3, verticalAlign: -1 }} />수정</ActionButton>}>{view}</Section>
    );
  const wide = (...keys: EditKey[]) => !!editing && keys.includes(editing);

  const stageBox = (
    <Section title="사례진행 현황" icon={<Activity size={14} />} extra={stage !== autoStage && <button onClick={() => onStage(autoStage)} style={{ fontSize: 10, color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline' }}>기록대로 ({autoStage})</button>}>
      <div style={{ display: 'flex', alignItems: 'flex-start' }}>
        {CASE_STAGES.map((st, i) => {
          const done = i <= stageIdx, cur = i === stageIdx;
          return (
            <React.Fragment key={st}>
              {i > 0 && <div style={{ flex: 1, height: 2, marginTop: 11, background: i <= stageIdx ? 'var(--primary)' : 'var(--border)' }} />}
              <button onClick={() => onStage(st)} title={`${st}(으)로 바꾸기`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}>
                <span style={{ width: 24, height: 24, borderRadius: 'var(--r-20)', boxSizing: 'border-box', border: `2px solid ${done ? 'var(--primary)' : 'var(--border)'}`, background: cur ? 'var(--primary)' : 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {cur && <span style={{ width: 8, height: 8, borderRadius: 'var(--r-20)', background: 'var(--surface)' }} />}
                </span>
                <span style={{ fontSize: 10.5, fontWeight: cur ? 700 : 500, color: done ? 'var(--primary)' : 'var(--text-muted)', whiteSpace: 'nowrap' }}>{st}</span>
              </button>
            </React.Fragment>
          );
        })}
      </div>
      <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 8 }}>기록으로 자동으로 정해져요. 다르면 동그라미를 눌러 바꿔요.</div>
    </Section>
  );

  const logTable = (rows: ProcessLogRecord[], empty: string, withNote = false) => (
    <Table fixed>
      <thead><tr><Th style={{ width: 84 }}>일자</Th><Th style={{ width: 96 }}>영역</Th><Th>지원 내용</Th>{withNote && <Th style={{ width: '24%' }}>비고</Th>}</tr></thead>
      <tbody>
        {rows.map(l => (
          <tr key={l.id}><Td>{fmtDate(l.date)}</Td><Td style={cutC}>{l.category || '-'}</Td><Td style={withNote ? wrapL : cut}>{l.content || '-'}</Td>{withNote && <Td style={wrapL}>{l.note || '-'}</Td>}</tr>
        ))}
        {rows.length === 0 && <EmptyRow colSpan={withNote ? 4 : 3}>{empty}</EmptyRow>}
      </tbody>
    </Table>
  );
  const confTable = (rows: CaseConferenceRecord[], full = false) => (
    <Table fixed>
      <thead><tr><Th style={{ width: 84 }}>회의일자</Th><Th style={{ width: 110 }}>구분</Th><Th style={{ width: 150 }}>참석자</Th><Th>안건</Th>{full && <Th>협의 내용</Th>}<Th>결과</Th></tr></thead>
      <tbody>
        {rows.map(c => (
          <tr key={c.id}>
            <Td>{fmtDate(c.date)}</Td><Td style={cutC}>{c.kind}</Td>
            <Td style={full ? wrapL : cut}>{(c.participantAdults ?? []).join(', ') || '-'}</Td>
            <Td style={full ? wrapL : cut}>{c.topic || '-'}</Td>
            {full && <Td style={wrapL}>{c.content || '-'}</Td>}
            <Td style={full ? wrapL : cut}>{c.result || '-'}</Td>
          </tr>
        ))}
        {rows.length === 0 && <EmptyRow colSpan={full ? 6 : 5}>사례회의 기록이 없습니다.</EmptyRow>}
      </tbody>
    </Table>
  );
  const goalTable = (
    <Table fixed>
      <thead><tr><Th style={{ width: 44 }}>목표</Th><Th>단기 목표</Th><Th>실천계획·서비스</Th><Th style={{ width: 120 }}>연계기관·담당</Th><Th style={{ width: 64 }}>주기</Th></tr></thead>
      <tbody>
        {goals.map(g => (
          <tr key={g.i}><Td>{g.i + 1}</Td><Td style={wrapL}>{g.shortGoal || '-'}</Td><Td style={wrapL}>{g.actionPlan || '-'}</Td><Td style={wrapL}>{g.agency || '-'}</Td><Td style={cutC}>{g.cycle || '-'}</Td></tr>
        ))}
        {goals.length === 0 && <EmptyRow colSpan={5}>단기 목표가 아직 없어요.</EmptyRow>}
      </tbody>
    </Table>
  );

  // ─── 입력 카드 (학생세부정보와 같은 부품) ───
  const ed = { detail: draft, editMode: true, setDetail: setD };
  const summaryKey: keyof StudentDetailExtra = draft.assessmentType === '나형' ? 'assessSummary' : 'assessASummary';
  const caseInfoEditor = () => <>
    <ReferralSection {...ed} />
    <VerdictBlock {...ed} welfareCategories={welfareCategories} />
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
      사정 종합의견 ({draft.assessmentType || '가형'})
      <textarea value={String(draft[summaryKey] ?? '')} onChange={e => setD(summaryKey, e.target.value as never)} rows={4}
        style={{ padding: 8, border: '1px solid var(--border)', borderRadius: 'var(--r-6)', fontSize: 12, fontFamily: 'inherit', resize: 'vertical', color: 'var(--text)', background: 'var(--surface)' }} />
    </label>
  </>;
  const logEditor = () => <ProcessLogCard {...ed} records={logs} onAdd={rec => ops.addLog(s.id, rec)} onDelete={ops.delLog} />;
  const confEditor = () => <>
    <CaseConfListCard records={sortedConfs} studentDirectory={directory} onDelete={ops.delConf} editMode />
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 300px', gap: 12, alignItems: 'start' }}>
      <CaseConfFormCard editMode subjectStudent={{ id: s.id, name: s.name, grade: s.grade, cls: s.cls }} participantStudentIds={confStudents} participantAdults={confAdults}
        onSave={ops.addConf} onAfterSave={() => { setConfStudents([]); setConfAdults([]); }} />
      <ParticipantPanel editMode studentDirectory={directory} studentIds={confStudents} onChangeStudentIds={setConfStudents} adults={confAdults} onChangeAdults={setConfAdults} />
    </div>
  </>;
  const monEditor = () => (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 12, alignItems: 'start' }}>
      <MonitoringRoundCard records={sortedMons} onDelete={ops.delMon} editMode />
      <MidCheckReportCard editMode studentLabel={studentLabel} nextRound={mons.length + 1} onSave={rec => ops.addMon(s.id, rec)} />
    </div>
  );

  const caseInfoView = <>
    <Rows>
      <DetailRow label="의뢰 경로">{join(d.assessReferralPath, d.assessReferralPathOther)}</DetailRow>
      <DetailRow label="주 호소 문제">{d.assessChiefComplaint}</DetailRow>
      <DetailRow label="필요한 지원">{join(d.assessNeededSupport, d.assessNeededSupportOther)}</DetailRow>
      <DetailRow label="향후 조치">{d.assessFutureAction}</DetailRow>
    </Rows>
    <div style={{ marginTop: 10, padding: 10, border: '1px solid var(--border)', borderRadius: 'var(--r-8)', flex: 1 }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>사정 종합의견 <span style={{ fontWeight: 400 }}>· 기초조사·사정 탭 종합 사정의 마지막 칸</span></div>
      {(isA ? d.assessASummary : d.assessSummary) ? <BodyText>{isA ? d.assessASummary : d.assessSummary}</BodyText> : <Muted>아직 적지 않았어요.</Muted>}
    </div>
  </>;

  // 사례정보 탭: 오른쪽 칸(진행 현황·상담일지·프로그램)은 머리·탭 옆까지 올려 붙인다
  const caseInfoBox = box('caseinfo', '사례정보', <ClipboardList size={14} />, caseInfoView, caseInfoEditor, { grow: true });
  const sideCol = <>
            {stageBox}
            <Section title="최근 상담일지" icon={<MessageSquare size={14} />}>
              <Table fixed>
                <thead><tr><Th style={{ width: 84 }}>일자</Th><Th>상담내용</Th><Th style={{ width: 88 }}>방법</Th></tr></thead>
                <tbody>
                  {[...counseling].sort(desc).slice(0, 4).map(c => (
                    <tr key={c.id}><Td>{fmtDate(c.date)}</Td><Td style={cut}>{c.content || c.counselingType || '-'}</Td><Td style={cutC} title={c.method}>{c.method || '-'}</Td></tr>
                  ))}
                  {counseling.length === 0 && <EmptyRow colSpan={3}>상담 기록이 없습니다.</EmptyRow>}
                </tbody>
              </Table>
            </Section>
            <Section title="관련 프로그램" icon={<CalendarCheck size={14} />}>
              <Table fixed>
                <thead><tr><Th>프로그램명</Th><Th style={{ width: 150 }}>기간</Th></tr></thead>
                <tbody>
                  {programs.slice(0, 4).map(p => (
                    <tr key={p.id}><Td style={cut}>{p.name}</Td><Td style={cutC}>{p.operationPeriod || '-'}</Td></tr>
                  ))}
                  {programs.length === 0 && <EmptyRow colSpan={2}>참여한 프로그램이 없습니다.</EmptyRow>}
                </tbody>
              </Table>
            </Section>
  </>;
  const top = <>
      {/* 머리: 사진 + 이름 + 상태 + 상세·수정 / 아래 줄에 기본 정보 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Avatar path={saved.photoPath} size={36} />
          <span style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 17, fontWeight: 800, color: 'var(--gray-700)' }}>{s.name}</span>
            <span style={{ fontSize: 11, color: 'var(--text-muted)', padding: '1px 8px', border: '1px solid var(--border)', borderRadius: 'var(--r-20)', whiteSpace: 'nowrap' }}>{s.grade}학년 {s.cls}반 {s.num}번</span>
            <Pill tint={STATE_TINT[caseStateOf(stage)]}>{caseStateOf(stage)}</Pill><Pill tint={{ cat: 'caseconf' }}>{stage}</Pill>
          </span>
          <span data-tour="focus-edit" style={{ flexShrink: 0 }}><ActionButton variant="secondary" onClick={() => onEdit('basic')}><Pencil size={12} style={{ marginRight: 4, verticalAlign: -2 }} />상세·수정</ActionButton></span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 12, color: 'var(--text)', paddingLeft: 46 }}>
          {[s.gender, s.birthDate ? `${fmtDate(s.birthDate)}${age !== null ? ` (만 ${age}세)` : ''}` : '',
            guardian ? `보호자 ${guardian.name}${guardian.relation ? `(${guardian.relation})` : ''}` : '',
            guardian?.contact || gi?.guardianPhone || s.contact || ''].filter(Boolean).map((t, i) => (
            <React.Fragment key={i}>{i > 0 && <span style={{ color: 'var(--border)' }}>|</span>}<span style={{ whiteSpace: 'nowrap' }}>{t}</span></React.Fragment>
          ))}
        </div>
      </div>

      {/* 탭: 학생세부정보 탭을 줄여 보기 */}
      <div data-tour="focus-tabs" style={{ display: 'flex', gap: 4, flexWrap: 'wrap', borderBottom: '1px solid var(--border)', paddingBottom: 8, alignItems: 'center' }}>
        {FOCUS_TABS.map(t => (
          <button key={t} onClick={() => setTab(t)} style={{
            padding: '6px 14px', borderRadius: 'var(--r-6)', fontSize: 12, fontWeight: 600, border: 'none', cursor: 'pointer',
            background: tab === t ? 'var(--primary)' : 'var(--surface-2)', color: tab === t ? 'var(--on-primary)' : 'var(--text)',
          }}>{t}</button>
        ))}
      </div>

  </>;
  const body = (() => {
    switch (tab) {
      case '사례정보': return <>
        <Pair>
          <Half wide={wide('plan')}>
            {box('plan', '지원목표', <Target size={14} />, <Rows>
              <DetailRow label="장기목표">{d.planLongTermGoal}</DetailRow>
              {goals.length ? goals.map(g => <DetailRow key={g.i} label={`단기목표 ${g.i + 1}`}>{g.shortGoal}</DetailRow>) : <DetailRow label="단기목표">{''}</DetailRow>}
              <DetailRow label="기간">{d.planPeriod}</DetailRow>
            </Rows>, () => <InterventionPlanCard {...ed} />, { grow: true })}
          </Half>
          <Half wide={wide('logs')}>
            {box('logs', '최근 지원 내용', <ListChecks size={14} />, logTable(sortedLogs.slice(0, 5), '과정기록이 아직 없어요.'), logEditor, { grow: true, records: true })}
          </Half>
        </Pair>
        {box('conf', '사례회의 이력', <Users size={14} />, confTable(sortedConfs.slice(0, 5)), confEditor, { records: true })}
      </>;

      case '욕구사정': {
        const prior = [
          d.assessPriorSupportSchoolCounsel && `교내 상담${d.assessPriorSupportSchoolCounselDetail ? `(${d.assessPriorSupportSchoolCounselDetail})` : ''}`,
          d.assessPriorSupportSchoolProgram && `교내 프로그램${d.assessPriorSupportSchoolProgramDetail ? `(${d.assessPriorSupportSchoolProgramDetail})` : ''}`,
          d.assessPriorSupportSpecialistTreatment && `전문기관 치료${d.assessPriorSupportSpecialistTreatmentDetail ? `(${d.assessPriorSupportSpecialistTreatmentDetail})` : ''}`,
          d.assessPriorSupportEmergencyWelfare && `긴급 복지지원${d.assessPriorSupportEmergencyWelfareDetail ? `(${d.assessPriorSupportEmergencyWelfareDetail})` : ''}`,
        ].filter(Boolean).join(', ');
        return <>
          <Pair>
            <Half wide={wide('referral')}>
              {box('referral', '의뢰 및 접수', <ClipboardList size={14} />, <Rows>
                <DetailRow label="의뢰 경로">{join(d.assessReferralPath, d.assessReferralPathOther)}</DetailRow>
                <DetailRow label="주 호소 문제">{d.assessChiefComplaint}</DetailRow>
                <DetailRow label="이전 지원">{d.assessPriorSupportStatus === '무' ? '없음' : prior || d.assessPriorSupportStatus}</DetailRow>
              </Rows>, () => <ReferralSection {...ed} />, { grow: true })}
            </Half>
            <Half wide={wide('verdict')}>
              {box('verdict', '판정', <Target size={14} />, <Rows>
                <DetailRow label="필요한 지원">{join(d.assessNeededSupport, d.assessNeededSupportOther)}</DetailRow>
                <DetailRow label="향후 조치">{d.assessFutureAction}</DetailRow>
                <DetailRow label="작성일">{fmtDate(d.assessDate)}</DetailRow>
                <DetailRow label="작성자">{d.assessAuthor}</DetailRow>
              </Rows>, () => <VerdictBlock {...ed} welfareCategories={welfareCategories} />, { grow: true })}
            </Half>
          </Pair>
          {box('assess', `종합 사정 (${isA ? '가형' : '나형'})`, <Activity size={14} />, isA ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
              <Rows>
                <DetailRow label="출결">{d.assessAAttendance}</DetailRow>
                <DetailRow label="교우관계">{d.assessAPeerRelation}</DetailRow>
                <DetailRow label="징계">{d.assessADisciplinary}</DetailRow>
                <DetailRow label="학업성취">{d.assessAAcademic}</DetailRow>
                <DetailRow label="심리검사">{join(d.assessAPsychTest, d.assessAPsychTestOther)}</DetailRow>
                <DetailRow label="관찰된 어려움">{join(d.assessADifficulty, d.assessADifficultyOther)}</DetailRow>
              </Rows>
              <Rows>
                <DetailRow label="가족관계">{join(d.assessAFamilyIssue, d.assessAFamilyIssueOther)}</DetailRow>
                <DetailRow label="복지적 어려움">{join(d.assessAWelfareNeed, d.assessAWelfareNeedOther)}</DetailRow>
                <DetailRow label="학생 강점">{join(d.assessAStudentStrength)}</DetailRow>
                <DetailRow label="환경 자원">{join(d.assessAEnvResource, d.assessAEnvResourceOther)}</DetailRow>
              </Rows>
              <Para label="학교생활·심리정서" text={d.assessASchoolLifeContent} />
              <Para label="가족·복지" text={d.assessAFamilyContent} />
              <Para label="강점 내용" text={d.assessAStudentStrengthContent} />
              <Para label="사정 종합의견" text={d.assessASummary} />
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
              <Para label="개인 (심리·건강)" text={d.assessIndividual} />
              <Para label="가족 (관계·경제)" text={d.assessFamily} />
              <Para label="학교생활 (교우·출석)" text={d.assessSchoolLife} />
              <Para label="지역사회 (자원)" text={d.assessCommunity} />
              <Para label="학생 내적 강점" text={d.assessStudentStrength} />
              <Para label="환경적 자원" text={d.assessEnvResource} />
              <Para label="사정 종합의견" text={d.assessSummary} />
            </div>
          ), () => <ComprehensiveAssessmentSection {...ed} onTypeChange={v => setD('assessmentType', v)} welfareCategories={welfareCategories} />)}
        </>;
      }

      case '지원계획': return <>
        <Pair>
          <Half wide={wide('plan')}>
            {box('plan', '개입 계획', <Target size={14} />, <Rows>
              <DetailRow label="장기목표">{d.planLongTermGoal}</DetailRow>
              <DetailRow label="기간">{d.planPeriod}</DetailRow>
              <DetailRow label="진행상태">{d.planStatus}</DetailRow>
              <DetailRow label="사례회의">{d.caseConfProgress}</DetailRow>
            </Rows>, () => <InterventionPlanCard {...ed} />, { grow: true })}
          </Half>
          <Half wide={wide('consent')}>
            {box('consent', '동의', <ClipboardList size={14} />, <Rows>
              <DetailRow label="보호자">{d.planConsentGuardian}</DetailRow>
              <DetailRow label="학생">{d.planConsentStudent}</DetailRow>
              <DetailRow label="첨부">{(d.planAttachments ?? []).map(f => f.name).join(', ')}</DetailRow>
            </Rows>, () => <><ConsentCard {...ed} /><PlanAttachmentCard {...ed} /></>, { grow: true })}
          </Half>
        </Pair>
        {editing !== 'plan' && <Section title="단기 목표와 실천 계획" icon={<ListChecks size={14} />}>{goalTable}</Section>}
      </>;

      case '지원내역': return <>
        {box('logs', `과정기록 (${logs.length}건)`, <ListChecks size={14} />, logTable(sortedLogs, '과정기록이 아직 없어요. 수정을 눌러 추가해요.', true), logEditor, { records: true })}
        <Pair>
          <Half>
            <Section title={`상담 (${counseling.length}회)`} icon={<MessageSquare size={14} />}>
              <Table fixed>
                <thead><tr><Th style={{ width: 84 }}>일자</Th><Th style={{ width: 96 }}>유형</Th><Th>상담내용</Th></tr></thead>
                <tbody>
                  {[...counseling].sort(desc).slice(0, 8).map(c => (
                    <tr key={c.id}><Td>{fmtDate(c.date)}</Td><Td style={cut}>{c.counselingType || '-'}</Td><Td style={cut}>{c.content || '-'}</Td></tr>
                  ))}
                  {counseling.length === 0 && <EmptyRow colSpan={3}>상담 기록이 없습니다.</EmptyRow>}
                </tbody>
              </Table>
            </Section>
          </Half>
          <Half>
            <Section title={`프로그램 (${programs.length}개)`} icon={<CalendarCheck size={14} />}>
              <Table fixed>
                <thead><tr><Th>프로그램명</Th><Th style={{ width: 150 }}>기간</Th></tr></thead>
                <tbody>
                  {programs.map(p => <tr key={p.id}><Td style={cut}>{p.name}</Td><Td style={cutC}>{p.operationPeriod || '-'}</Td></tr>)}
                  {programs.length === 0 && <EmptyRow colSpan={2}>참여한 프로그램이 없습니다.</EmptyRow>}
                </tbody>
              </Table>
            </Section>
          </Half>
        </Pair>
      </>;

      case '사례회의': return box('conf', `사례회의 (${confs.length}건)`, <Users size={14} />, confTable(sortedConfs, true), confEditor, { records: true });

      case '모니터링': return box('mon', `모니터링·중간점검 (${mons.length}회)`, <Activity size={14} />, (
        <Table fixed>
          <thead><tr><Th style={{ width: 50 }}>회차</Th><Th style={{ width: 84 }}>점검일</Th><Th style={{ width: 80 }}>방법</Th><Th>서비스 이용</Th><Th>전체 평가</Th><Th style={{ width: 90 }}>다음 점검</Th></tr></thead>
          <tbody>
            {sortedMons.map(m => (
              <tr key={m.id}>
                <Td>{m.round}회</Td><Td>{fmtDate(m.date)}</Td><Td style={cutC}>{[m.method, m.methodDetail].filter(Boolean).join(' · ') || '-'}</Td>
                <Td style={wrapL}>{(m.serviceChecks ?? []).filter(c => c.service).map(c => `${c.service}: ${c.useState}`).join('\n') || '-'}</Td>
                <Td style={wrapL}>{m.evaluation || '-'}</Td><Td>{fmtDate(m.nextCheckDate) || '-'}</Td>
              </tr>
            ))}
            {mons.length === 0 && <EmptyRow colSpan={6}>점검 기록이 아직 없어요. 수정을 눌러 추가해요.</EmptyRow>}
          </tbody>
        </Table>
      ), monEditor, { records: true });

      case '종결': return <>
        <Pair>
          <Half wide={wide('progress')}>
            {box('progress', '사례 진행', <Activity size={14} />, <Rows>
              <DetailRow label="사례 상태">{d.caseStatus?.replace(/\s+/g, '')}</DetailRow>
              <DetailRow label="최초 접수일">{fmtDate(d.closeInitialDate)}</DetailRow>
              <DetailRow label="종결일">{fmtDate(d.closeDate)}</DetailRow>
              <DetailRow label="종결 사유">{[d.closeReason, d.closeReasonDetail].filter(Boolean).join(' · ')}</DetailRow>
            </Rows>, () => <CaseProgressCard {...ed} />, { grow: true })}
          </Half>
          <Half wide={wide('close')}>
            {box('close', '종결 보고서', <ClipboardList size={14} />, <>
              {d.closeSummary?.trim() ? <BodyText>{d.closeSummary}</BodyText> : <Muted>종결 요약이 아직 없어요.</Muted>}
            </>, () => <CloseReportCard {...ed} studentLabel={studentLabel} />, { grow: true })}
          </Half>
        </Pair>
        {editing !== 'close' && <Section title="목표 달성도" icon={<Target size={14} />}>
          <Table fixed>
            <thead><tr><Th style={{ width: 44 }}>목표</Th><Th>단기 목표</Th><Th style={{ width: 120 }}>달성도</Th><Th>비고</Th></tr></thead>
            <tbody>
              {goals.map(g => (
                <tr key={g.i}><Td>{g.i + 1}</Td><Td style={wrapL}>{g.shortGoal || '-'}</Td><Td style={cutC}>{d.closeGoalAchievements?.[g.i]?.achievement || '-'}</Td><Td style={wrapL}>{d.closeGoalAchievements?.[g.i]?.note || '-'}</Td></tr>
              ))}
              {goals.length === 0 && <EmptyRow colSpan={4}>지원계획의 단기 목표가 있어야 달성도를 적을 수 있어요.</EmptyRow>}
            </tbody>
          </Table>
        </Section>}
      </>;
    }
  })();

  return (
    <div style={{ ...card, padding: 'var(--sp-14)', display: 'flex', flexDirection: 'column', gap: 12 }}>
      {tab === '사례정보' ? <>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'stretch' }}>
          <div style={{ flex: '3 1 0', minWidth: 320, display: 'flex', flexDirection: 'column', gap: 12 }}>
            {top}
            {caseInfoBox}
          </div>
          {editing !== 'caseinfo' && <div style={{ flex: '2 1 0', minWidth: 280, display: 'flex', flexDirection: 'column', gap: 12 }}>{sideCol}</div>}
        </div>
        {body}
      </> : <>{top}{body}</>}
    </div>
  );
};
