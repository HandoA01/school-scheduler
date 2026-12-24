import React, { useEffect, useMemo, useState } from 'react';
import { Pencil, ClipboardList, Target, ListChecks, Users, Activity, MessageSquare, CalendarCheck } from 'lucide-react';
import type { CounselingRecord, CaseConferenceRecord, ProcessLogRecord, MonitoringRecord } from '../../types';
import type { ProgramRecord } from '../../constants/program';
import { readData, writeData } from '../../lib/storage';
import { EMPTY_DETAIL } from '../../constants/student';
import { byGradeClsNumName } from '../../lib/sortOrder';
import { auth } from '../../firebase';
import type { FullStudent } from '../studentDetail/common';
import StudentDetail, { type PageTab } from '../StudentDetail';
import PageTitle from '../../components/ui/PageTitle';
import ActionButton from '../../components/ui/ActionButton';
import Select from '../../components/ui/Select';
import { Table, Th, Td, Tr, EmptyRow, Pager } from '../../components/ui/Table';
import { card, filterSelect, FilterBar, SearchBox, Labeled, ListCount, Pill, Section, DetailRow, Rows, BodyText, Muted, fmtDate, useListKeys, type Tint } from './common';
import { Avatar } from './StudentListBright';
import { CASE_STAGES, caseStageOf, caseStateOf, autoCaseStage, type CaseStage, type CaseState } from '../../lib/caseStage';

// 학생관리 > 집중지원 학생 (컬러 모드). 학생현황에서 사례관리 역할(W'er·Agt·PM)이 있는 학생만 모은다.
// 학생세부정보에서 사례회의~평가·종결 탭이 보이는 학생과 같은 기준이다. 지금은 '사례정보' 한 화면만 (탭은 나중에).

interface Props { onNavigateToHomeVisit: (recordId: string) => void }

const PAGE_SIZE = 12;
const curGradeOf = (s: FullStudent) => s.currentGrade ?? (Number(s.grade) || 1);
const gradeInfoOf = (s: FullStudent) => s.gradeData?.[curGradeOf(s)];
const isFocus = (s: FullStudent) => s.enrolled !== false && !!gradeInfoOf(s)?.role;
const sameStudent = (s: FullStudent, name: string, grade?: string, cls?: string) =>
  name === s.name && (!grade || grade === s.grade) && (!cls || cls === s.cls);
const STATE_TINT: Record<CaseState, Tint> = { 대기: { tone: 'warning' }, 진행중: { tone: 'success' }, 완료: { tone: 'neutral' } };
const ageOf = (birth?: string) => {
  const m = /^(\d{4})\D?(\d{2})\D?(\d{2})/.exec(birth ?? '');
  if (!m) return null;
  const now = new Date(), b = new Date(+m[1], +m[2] - 1, +m[3]);
  return now.getFullYear() - b.getFullYear() - (now < new Date(now.getFullYear(), b.getMonth(), b.getDate()) ? 1 : 0);
};

export default function FocusStudentBright({ onNavigateToHomeVisit }: Props) {
  const [students, setStudents] = useState<FullStudent[]>([]);
  const [counseling, setCounseling] = useState<CounselingRecord[]>([]);
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [confs, setConfs] = useState<CaseConferenceRecord[]>([]);
  const [logs, setLogs] = useState<ProcessLogRecord[]>([]);
  const [mons, setMons] = useState<MonitoringRecord[]>([]);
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
    const [all, couns, progs, cc, pl, mo] = await Promise.all([
      readData<FullStudent>('students.json'), readData<CounselingRecord>('counseling.json'), readData<ProgramRecord>('programs.json'),
      readData<CaseConferenceRecord>('caseconference.json'), readData<ProcessLogRecord>('processlog.json'), readData<MonitoringRecord>('monitoring.json'),
    ]);
    const dedup = new Map<string, FullStudent>();
    for (const s of mine(all)) if (!dedup.has(s.id) || s.userId === uid) dedup.set(s.id, s);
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

  return (
    <div style={{ padding: '24px 28px' }}>
      <PageTitle title="집중지원 학생" breadcrumb={['학생관리', '집중지원 학생']} />
      <FilterBar>
        <SearchBox value={query} onChange={setQuery} placeholder="학생 이름을 입력하세요." />
        <Labeled label="학년"><Select value={grade} onChange={v => { setGrade(v); setCls(''); }} style={filterSelect} options={[{ value: '', label: '전체' }, ...grades.map(g => ({ value: String(g), label: `${g}학년` }))]} /></Labeled>
        <Labeled label="반"><Select value={cls} onChange={setCls} style={filterSelect} options={[{ value: '', label: '전체' }, ...classes.map(c => ({ value: String(c), label: `${c}반` }))]} /></Labeled>
        <Labeled label="사례상태"><Select<'' | CaseState> value={state} onChange={setState} style={filterSelect} options={[{ value: '', label: '전체' }, { value: '대기', label: '대기' }, { value: '진행중', label: '진행중' }, { value: '완료', label: '완료' }]} /></Labeled>
      </FilterBar>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-start', marginTop: 12 }}>
        <div style={{ ...card, padding: 12, flex: '1 1 0', minWidth: 300, maxWidth: 420 }}>
          <ListCount n={filtered.length} unit="명" />
          <Table>
            <thead><tr>{['학년/반', '번호', '학생명', '사례상태'].map(h => <Th key={h}>{h}</Th>)}</tr></thead>
            <tbody>
              {pageRows.map(s => {
                const st = caseStateOf(stageMap[s.id]);
                return (
                  <Tr key={s.id} selected={selected?.id === s.id} active={cursorId === s.id} onClick={() => setSelectedId(s.id)}>
                    <Td>{s.grade}-{s.cls}</Td><Td>{s.num}</Td><Td style={{ fontWeight: 600 }}>{s.name}</Td>
                    <Td><Pill tint={STATE_TINT[st]}>{st}</Pill></Td>
                  </Tr>
                );
              })}
              {pageRows.length === 0 && <EmptyRow colSpan={4}>{students.length ? '조건에 맞는 학생이 없습니다.' : '학생현황에서 사례관리 역할(교육복지사·기관연계·프로그램 관리)을 정한 학생이 여기에 모여요.'}</EmptyRow>}
            </tbody>
          </Table>
          <Pager page={page} pageCount={pageCount} onChange={setPage} />
        </div>
        <div style={{ flex: '3 1 0', minWidth: 640 }}>
          {selected
            ? <CasePanel s={selected} stage={stageMap[selected.id]} autoStage={autoCaseStage(selected.detail, countsOf(selected.id))} onStage={st => setStage(selected, st)}
                counseling={counseling.filter(c => sameStudent(selected, c.studentName, c.grade, c.classNum))}
                programs={programs.filter(p => p.participantStudentIds?.includes(selected.id))}
                confs={confs.filter(c => c.subjectStudentId === selected.id)}
                logs={logs.filter(l => l.studentId === selected.id)}
                mons={mons.filter(m => m.studentId === selected.id)}
                tab={tab} setTab={setTab}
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
// 탭마다 학생세부정보의 탭 내용을 줄여 보여주고, 칸의 '수정'은 그 탭을 팝업으로 연다
const FOCUS_TABS = ['사례정보', '욕구사정', '지원계획', '지원내역', '사례회의', '모니터링', '종결'] as const;
type FocusTab = typeof FOCUS_TABS[number];

const desc = (a: { date: string }, b: { date: string }) => (b.date || '').localeCompare(a.date || '');
const join = (list?: string[], other?: string) => [...(list ?? []).filter(v => v !== '기타'), other].filter(t => t?.trim()).join(', ');
const cut: React.CSSProperties = { textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
const wrapL: React.CSSProperties = { textAlign: 'left', whiteSpace: 'pre-wrap', wordBreak: 'keep-all' };

const EditBtn: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <ActionButton variant="secondary" onClick={onClick}><Pencil size={11} style={{ marginRight: 3, verticalAlign: -1 }} />수정</ActionButton>
);
const Pair: React.FC<{ children: React.ReactNode }> = ({ children }) => <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>{children}</div>;
const Half: React.FC<{ w?: number; min?: number; children: React.ReactNode }> = ({ w = 1, min = 300, children }) => <div style={{ flex: `${w} 1 0`, minWidth: min, display: 'flex', flexDirection: 'column', gap: 12 }}>{children}</div>;
// 긴 글 한 칸: 제목 + 내용 (없으면 흐린 안내)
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
}> = ({ s, stage, autoStage, onStage, counseling, programs, confs, logs, mons, tab, setTab, onEdit }) => {
  const d = { ...EMPTY_DETAIL(), ...s.detail };
  const gi = gradeInfoOf(s);
  const age = ageOf(s.birthDate);
  const guardian = (d.familyMembers ?? []).find(m => m.isPrimary) ?? d.familyMembers?.[0];
  const goals = (d.planGoals ?? []).map((g, i) => ({ ...g, i })).filter(g => g.shortGoal?.trim() || g.actionPlan?.trim());
  const stageIdx = CASE_STAGES.indexOf(stage);
  const edit = (t: PageTab) => <EditBtn onClick={() => onEdit(t)} />;
  const sortedLogs = [...logs].sort(desc), sortedConfs = [...confs].sort(desc), sortedMons = [...mons].sort(desc);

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
          <tr key={l.id}><Td>{fmtDate(l.date)}</Td><Td>{l.category || '-'}</Td><Td style={withNote ? wrapL : cut}>{l.content || '-'}</Td>{withNote && <Td style={wrapL}>{l.note || '-'}</Td>}</tr>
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
            <Td>{fmtDate(c.date)}</Td><Td>{c.kind}</Td>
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
          <tr key={g.i}><Td>{g.i + 1}</Td><Td style={wrapL}>{g.shortGoal || '-'}</Td><Td style={wrapL}>{g.actionPlan || '-'}</Td><Td style={wrapL}>{g.agency || '-'}</Td><Td>{g.cycle || '-'}</Td></tr>
        ))}
        {goals.length === 0 && <EmptyRow colSpan={5}>계획·과정기록 탭의 개입 계획이 여기에 보여요.</EmptyRow>}
      </tbody>
    </Table>
  );

  const body = (() => {
    switch (tab) {
      case '사례정보': return <>
        <Pair>
          <Half w={3} min={320}>
            <Section title="사례정보" icon={<ClipboardList size={14} />} extra={edit('assessment')} grow>
              <Rows>
                <DetailRow label="의뢰 경로">{join(d.assessReferralPath, d.assessReferralPathOther)}</DetailRow>
                <DetailRow label="주 호소 문제">{d.assessChiefComplaint}</DetailRow>
                <DetailRow label="필요한 지원">{join(d.assessNeededSupport, d.assessNeededSupportOther)}</DetailRow>
                <DetailRow label="향후 조치">{d.assessFutureAction}</DetailRow>
              </Rows>
              <div style={{ marginTop: 10, padding: 10, border: '1px solid var(--border)', borderRadius: 'var(--r-8)', flex: 1 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>사정 종합의견 <span style={{ fontWeight: 400 }}>· 기초조사·사정 탭 종합 사정의 마지막 칸</span></div>
                {(d.assessSummary || d.assessASummary) ? <BodyText>{d.assessmentType === '가형' ? d.assessASummary : d.assessSummary || d.assessASummary}</BodyText> : <Muted>아직 적지 않았어요.</Muted>}
              </div>
            </Section>
          </Half>
          <Half w={2} min={280}>
            {stageBox}
            <Section title="최근 상담일지" icon={<MessageSquare size={14} />}>
              <Table fixed>
                <thead><tr><Th style={{ width: 84 }}>일자</Th><Th>상담내용</Th><Th style={{ width: 64 }}>방법</Th></tr></thead>
                <tbody>
                  {[...counseling].sort(desc).slice(0, 4).map(c => (
                    <tr key={c.id}><Td>{fmtDate(c.date)}</Td><Td style={cut}>{c.content || c.counselingType || '-'}</Td><Td>{c.method || '-'}</Td></tr>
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
                    <tr key={p.id}><Td style={cut}>{p.name}</Td><Td style={{ whiteSpace: 'nowrap' }}>{p.operationPeriod || '-'}</Td></tr>
                  ))}
                  {programs.length === 0 && <EmptyRow colSpan={2}>참여한 프로그램이 없습니다.</EmptyRow>}
                </tbody>
              </Table>
            </Section>
          </Half>
        </Pair>
        <Pair>
          <Half>
            <Section title="지원목표" icon={<Target size={14} />} extra={edit('plan')} grow>
              <Rows>
                <DetailRow label="장기목표">{d.planLongTermGoal}</DetailRow>
                {goals.length ? goals.map(g => <DetailRow key={g.i} label={`단기목표 ${g.i + 1}`}>{g.shortGoal}</DetailRow>) : <DetailRow label="단기목표">{''}</DetailRow>}
                <DetailRow label="기간">{d.planPeriod}</DetailRow>
              </Rows>
            </Section>
          </Half>
          <Half>
            <Section title="최근 지원 내용" icon={<ListChecks size={14} />} extra={edit('plan')} grow>
              {logTable(sortedLogs.slice(0, 5), '계획·과정기록 탭의 과정기록이 여기에 보여요.')}
            </Section>
          </Half>
        </Pair>
        <Section title="사례회의 이력" icon={<Users size={14} />} extra={edit('caseconf')}>{confTable(sortedConfs.slice(0, 5))}</Section>
      </>;

      case '욕구사정': {
        const prior = [
          d.assessPriorSupportSchoolCounsel && `교내 상담${d.assessPriorSupportSchoolCounselDetail ? `(${d.assessPriorSupportSchoolCounselDetail})` : ''}`,
          d.assessPriorSupportSchoolProgram && `교내 프로그램${d.assessPriorSupportSchoolProgramDetail ? `(${d.assessPriorSupportSchoolProgramDetail})` : ''}`,
          d.assessPriorSupportSpecialistTreatment && `전문기관 치료${d.assessPriorSupportSpecialistTreatmentDetail ? `(${d.assessPriorSupportSpecialistTreatmentDetail})` : ''}`,
          d.assessPriorSupportEmergencyWelfare && `긴급 복지지원${d.assessPriorSupportEmergencyWelfareDetail ? `(${d.assessPriorSupportEmergencyWelfareDetail})` : ''}`,
        ].filter(Boolean).join(', ');
        const isA = d.assessmentType === '가형';
        return <>
          <Pair>
            <Half>
              <Section title="의뢰 및 접수" icon={<ClipboardList size={14} />} extra={edit('assessment')} grow>
                <Rows>
                  <DetailRow label="의뢰 경로">{join(d.assessReferralPath, d.assessReferralPathOther)}</DetailRow>
                  <DetailRow label="주 호소 문제">{d.assessChiefComplaint}</DetailRow>
                  <DetailRow label="이전 지원">{d.assessPriorSupportStatus === '무' ? '없음' : prior || d.assessPriorSupportStatus}</DetailRow>
                </Rows>
              </Section>
            </Half>
            <Half>
              <Section title="판정" icon={<Target size={14} />} extra={edit('assessment')} grow>
                <Rows>
                  <DetailRow label="필요한 지원">{join(d.assessNeededSupport, d.assessNeededSupportOther)}</DetailRow>
                  <DetailRow label="향후 조치">{d.assessFutureAction}</DetailRow>
                  <DetailRow label="작성일">{fmtDate(d.assessDate)}</DetailRow>
                  <DetailRow label="작성자">{d.assessAuthor}</DetailRow>
                </Rows>
              </Section>
            </Half>
          </Pair>
          <Section title={`종합 사정${d.assessmentType ? ` (${d.assessmentType})` : ''}`} icon={<Activity size={14} />} extra={edit('assessment')}>
            {isA ? (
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
            )}
          </Section>
        </>;
      }

      case '지원계획': return <>
        <Pair>
          <Half>
            <Section title="개입 계획" icon={<Target size={14} />} extra={edit('plan')} grow>
              <Rows>
                <DetailRow label="장기목표">{d.planLongTermGoal}</DetailRow>
                <DetailRow label="기간">{d.planPeriod}</DetailRow>
                <DetailRow label="진행상태">{d.planStatus}</DetailRow>
                <DetailRow label="사례회의">{d.caseConfProgress}</DetailRow>
              </Rows>
            </Section>
          </Half>
          <Half>
            <Section title="동의" icon={<ClipboardList size={14} />} extra={edit('plan')} grow>
              <Rows>
                <DetailRow label="보호자">{d.planConsentGuardian}</DetailRow>
                <DetailRow label="학생">{d.planConsentStudent}</DetailRow>
                <DetailRow label="첨부">{(d.planAttachments ?? []).map(f => f.name).join(', ')}</DetailRow>
              </Rows>
            </Section>
          </Half>
        </Pair>
        <Section title="단기 목표와 실천 계획" icon={<ListChecks size={14} />} extra={edit('plan')}>{goalTable}</Section>
      </>;

      case '지원내역': return <>
        <Section title={`과정기록 (${logs.length}건)`} icon={<ListChecks size={14} />} extra={edit('plan')}>
          {logTable(sortedLogs, '계획·과정기록 탭에서 과정기록을 적으면 여기에 보여요.', true)}
        </Section>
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
                  {programs.map(p => <tr key={p.id}><Td style={cut}>{p.name}</Td><Td style={{ whiteSpace: 'nowrap' }}>{p.operationPeriod || '-'}</Td></tr>)}
                  {programs.length === 0 && <EmptyRow colSpan={2}>참여한 프로그램이 없습니다.</EmptyRow>}
                </tbody>
              </Table>
            </Section>
          </Half>
        </Pair>
      </>;

      case '사례회의': return (
        <Section title={`사례회의 (${confs.length}건)`} icon={<Users size={14} />} extra={edit('caseconf')}>{confTable(sortedConfs, true)}</Section>
      );

      case '모니터링': return (
        <Section title={`모니터링·중간점검 (${mons.length}회)`} icon={<Activity size={14} />} extra={edit('midcheck')}>
          <Table fixed>
            <thead><tr><Th style={{ width: 50 }}>회차</Th><Th style={{ width: 84 }}>점검일</Th><Th style={{ width: 80 }}>방법</Th><Th>서비스 이용</Th><Th>전체 평가</Th><Th style={{ width: 90 }}>다음 점검</Th></tr></thead>
            <tbody>
              {sortedMons.map(m => (
                <tr key={m.id}>
                  <Td>{m.round}회</Td><Td>{fmtDate(m.date)}</Td><Td>{[m.method, m.methodDetail].filter(Boolean).join(' · ') || '-'}</Td>
                  <Td style={wrapL}>{(m.serviceChecks ?? []).filter(c => c.service).map(c => `${c.service}: ${c.useState}`).join('\n') || '-'}</Td>
                  <Td style={wrapL}>{m.evaluation || '-'}</Td><Td>{fmtDate(m.nextCheckDate) || '-'}</Td>
                </tr>
              ))}
              {mons.length === 0 && <EmptyRow colSpan={6}>모니터링·중간점검 탭에서 점검을 기록하면 여기에 보여요.</EmptyRow>}
            </tbody>
          </Table>
        </Section>
      );

      case '종결': return <>
        <Pair>
          <Half>
            <Section title="사례 진행" icon={<Activity size={14} />} extra={edit('eval')} grow>
              <Rows>
                <DetailRow label="사례 상태">{d.caseStatus?.replace(/\s+/g, '')}</DetailRow>
                <DetailRow label="최초 접수일">{fmtDate(d.closeInitialDate)}</DetailRow>
                <DetailRow label="종결일">{fmtDate(d.closeDate)}</DetailRow>
                <DetailRow label="종결 사유">{[d.closeReason, d.closeReasonDetail].filter(Boolean).join(' · ')}</DetailRow>
              </Rows>
            </Section>
          </Half>
          <Half>
            <Section title="종결 요약" icon={<ClipboardList size={14} />} extra={edit('eval')} grow>
              {d.closeSummary?.trim() ? <BodyText>{d.closeSummary}</BodyText> : <Muted>평가·종결 탭에서 적어요.</Muted>}
            </Section>
          </Half>
        </Pair>
        <Section title="목표 달성도" icon={<Target size={14} />} extra={edit('eval')}>
          <Table fixed>
            <thead><tr><Th style={{ width: 44 }}>목표</Th><Th>단기 목표</Th><Th style={{ width: 120 }}>달성도</Th><Th>비고</Th></tr></thead>
            <tbody>
              {goals.map(g => (
                <tr key={g.i}><Td>{g.i + 1}</Td><Td style={wrapL}>{g.shortGoal || '-'}</Td><Td>{d.closeGoalAchievements?.[g.i]?.achievement || '-'}</Td><Td style={wrapL}>{d.closeGoalAchievements?.[g.i]?.note || '-'}</Td></tr>
              ))}
              {goals.length === 0 && <EmptyRow colSpan={4}>지원계획의 단기 목표가 있어야 달성도를 적을 수 있어요.</EmptyRow>}
            </tbody>
          </Table>
        </Section>
      </>;
    }
  })();

  return (
    <div style={{ ...card, padding: 'var(--sp-14)', display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* 머리: 사진 + 이름 + 기본 정보 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <Avatar path={d.photoPath} size={56} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
            <span style={{ fontSize: 19, fontWeight: 800, color: 'var(--gray-700)' }}>{s.name}</span>
            <span style={{ fontSize: 11, color: 'var(--text-muted)', padding: '1px 8px', border: '1px solid var(--border)', borderRadius: 'var(--r-20)', whiteSpace: 'nowrap' }}>{s.grade}학년 {s.cls}반 {s.num}번</span>
          </div>
          <div style={{ display: 'flex', gap: 4 }}><Pill tint={STATE_TINT[caseStateOf(stage)]}>{caseStateOf(stage)}</Pill><Pill tint={{ cat: 'caseconf' }}>{stage}</Pill></div>
        </div>
        <div style={{ flex: '1 1 300px', minWidth: 0, maxWidth: 560 }}>
          <Rows cols={2}>
            <DetailRow label="성별">{s.gender}</DetailRow>
            <DetailRow label="생년월일">{s.birthDate ? `${fmtDate(s.birthDate)}${age !== null ? ` (만 ${age}세)` : ''}` : ''}</DetailRow>
            <DetailRow label="보호자">{guardian ? `${guardian.name}${guardian.relation ? ` (${guardian.relation})` : ''}` : ''}</DetailRow>
            <DetailRow label="연락처">{guardian?.contact || gi?.guardianPhone || s.contact || ''}</DetailRow>
          </Rows>
        </div>
        <span style={{ marginLeft: 'auto' }}><ActionButton variant="secondary" onClick={() => onEdit('basic')}><Pencil size={12} style={{ marginRight: 4, verticalAlign: -2 }} />상세·수정</ActionButton></span>
      </div>

      {/* 탭: 학생세부정보 탭을 줄여 보기 */}
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', borderBottom: '1px solid var(--border)', paddingBottom: 8 }}>
        {FOCUS_TABS.map(t => (
          <button key={t} onClick={() => setTab(t)} style={{
            padding: '6px 14px', borderRadius: 'var(--r-6)', fontSize: 12, fontWeight: 600, border: 'none', cursor: 'pointer',
            background: tab === t ? 'var(--primary)' : 'var(--surface-2)', color: tab === t ? 'var(--on-primary)' : 'var(--text)',
          }}>{t}</button>
        ))}
      </div>

      {body}
    </div>
  );
};
