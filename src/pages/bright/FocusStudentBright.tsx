import React, { useEffect, useMemo, useState } from 'react';
import { Pencil, ClipboardList, Target, ListChecks, Users, Activity, MessageSquare, CalendarCheck } from 'lucide-react';
import type { CounselingRecord, CaseConferenceRecord, ProcessLogRecord, MonitoringRecord } from '../../types';
import type { ProgramRecord } from '../../constants/program';
import { readData, writeData } from '../../lib/storage';
import { EMPTY_DETAIL } from '../../constants/student';
import { byGradeClsNumName } from '../../lib/sortOrder';
import { auth } from '../../firebase';
import type { FullStudent } from '../studentDetail/common';
import StudentDetail from '../StudentDetail';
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
                onEdit={() => setDetailId(selected.id)} />
            : <div style={{ ...card, padding: 40, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>학생을 선택하세요.</div>}
        </div>
      </div>

      {detailId !== undefined && (
        <StudentDetail studentId={detailId} initialName="" onBack={() => setDetailId(undefined)} onUpdated={load} onNavigateToHomeVisit={onNavigateToHomeVisit} />
      )}
    </div>
  );
}

const desc = (a: { date: string }, b: { date: string }) => (b.date || '').localeCompare(a.date || '');

const CasePanel: React.FC<{
  s: FullStudent; stage: CaseStage; autoStage: CaseStage; onStage: (st: CaseStage) => void;
  counseling: CounselingRecord[]; programs: ProgramRecord[]; confs: CaseConferenceRecord[]; logs: ProcessLogRecord[]; onEdit: () => void;
}> = ({ s, stage, autoStage, onStage, counseling, programs, confs, logs, onEdit }) => {
  const d = { ...EMPTY_DETAIL(), ...s.detail };
  const gi = gradeInfoOf(s);
  const age = ageOf(s.birthDate);
  const guardian = (d.familyMembers ?? []).find(m => m.isPrimary) ?? d.familyMembers?.[0];
  const referral = [...(d.assessReferralPath ?? []).filter(p => p !== '기타'), d.assessReferralPathOther].filter(Boolean).join(', ');
  const overview = d.assessmentType === '가형' ? d.assessASummary : d.assessSummary || d.assessASummary;
  const goals = (d.planGoals ?? []).map(g => g.shortGoal).filter(t => t?.trim());
  const stageIdx = CASE_STAGES.indexOf(stage);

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
        <ActionButton variant="secondary" onClick={onEdit}><Pencil size={12} style={{ marginRight: 4, verticalAlign: -2 }} />상세·수정</ActionButton>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        {/* 사례정보: 기초조사·사정 탭 내용 */}
        <div style={{ flex: '3 1 0', minWidth: 320, display: 'flex' }}>
          <Section title="사례정보" icon={<ClipboardList size={14} />} grow>
            <Rows>
              <DetailRow label="의뢰 경로">{referral}</DetailRow>
              <DetailRow label="주 호소 문제">{d.assessChiefComplaint}</DetailRow>
              <DetailRow label="향후 조치">{d.assessFutureAction}</DetailRow>
            </Rows>
            <div style={{ marginTop: 10, padding: 10, border: '1px solid var(--border)', borderRadius: 'var(--r-8)', flex: 1 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>사례 개요 (사정 종합의견)</div>
              {overview ? <BodyText>{overview}</BodyText> : <Muted>기초조사·사정 탭에서 적어요.</Muted>}
            </div>
          </Section>
        </div>

        {/* 오른쪽: 사례진행 현황 · 최근 상담일지 · 관련 프로그램 */}
        <div style={{ flex: '2 1 0', minWidth: 280, display: 'flex', flexDirection: 'column', gap: 12 }}>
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
          <Section title="최근 상담일지" icon={<MessageSquare size={14} />}>
            <Table fixed>
              <thead><tr><Th style={{ width: 84 }}>일자</Th><Th>상담내용</Th><Th style={{ width: 64 }}>방법</Th></tr></thead>
              <tbody>
                {[...counseling].sort(desc).slice(0, 4).map(c => (
                  <tr key={c.id}><Td>{fmtDate(c.date)}</Td><Td style={{ textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.content || c.counselingType || '-'}</Td><Td>{c.method || '-'}</Td></tr>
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
                  <tr key={p.id}><Td style={{ textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</Td><Td style={{ whiteSpace: 'nowrap' }}>{p.operationPeriod || '-'}</Td></tr>
                ))}
                {programs.length === 0 && <EmptyRow colSpan={2}>참여한 프로그램이 없습니다.</EmptyRow>}
              </tbody>
            </Table>
          </Section>
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        {/* 지원목표: 계획·과정기록 탭의 개입 계획 */}
        <div style={{ flex: '1 1 0', minWidth: 300, display: 'flex' }}>
          <Section title="지원목표" icon={<Target size={14} />} grow>
            <Rows>
              <DetailRow label="장기목표">{d.planLongTermGoal}</DetailRow>
              {goals.length ? goals.map((g, i) => <DetailRow key={i} label={`단기목표 ${i + 1}`}>{g}</DetailRow>) : <DetailRow label="단기목표">{''}</DetailRow>}
              <DetailRow label="기간">{d.planPeriod}</DetailRow>
            </Rows>
          </Section>
        </div>
        {/* 최근 지원 내용: 과정기록 */}
        <div style={{ flex: '1 1 0', minWidth: 300, display: 'flex' }}>
          <Section title="최근 지원 내용" icon={<ListChecks size={14} />} grow>
            <Table fixed>
              <thead><tr><Th style={{ width: 84 }}>일자</Th><Th style={{ width: 84 }}>영역</Th><Th>지원 내용</Th></tr></thead>
              <tbody>
                {[...logs].sort(desc).slice(0, 5).map(l => (
                  <tr key={l.id}><Td>{fmtDate(l.date)}</Td><Td>{l.category || '-'}</Td><Td style={{ textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.content || '-'}</Td></tr>
                ))}
                {logs.length === 0 && <EmptyRow colSpan={3}>계획·과정기록 탭의 과정기록이 여기에 보여요.</EmptyRow>}
              </tbody>
            </Table>
          </Section>
        </div>
      </div>

      {/* 사례회의 이력: 이 학생이 대상인 사례회의 */}
      <Section title="사례회의 이력" icon={<Users size={14} />}>
        <Table fixed>
          <thead><tr><Th style={{ width: 84 }}>회의일자</Th><Th style={{ width: 110 }}>구분</Th><Th style={{ width: 160 }}>참석자</Th><Th>안건</Th><Th>결과</Th></tr></thead>
          <tbody>
            {[...confs].sort(desc).slice(0, 5).map(c => (
              <tr key={c.id}>
                <Td>{fmtDate(c.date)}</Td><Td>{c.kind}</Td>
                <Td style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{(c.participantAdults ?? []).join(', ') || '-'}</Td>
                <Td style={{ textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.topic || '-'}</Td>
                <Td style={{ textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.result || '-'}</Td>
              </tr>
            ))}
            {confs.length === 0 && <EmptyRow colSpan={5}>사례회의 기록이 없습니다.</EmptyRow>}
          </tbody>
        </Table>
      </Section>
    </div>
  );
};
