import React, { useEffect, useMemo, useState } from 'react';
import { ClipboardList, ArrowRight, CalendarCheck, Wallet, Flag, Users, Link2 } from 'lucide-react';
import { auth } from '../../firebase';
import { readData } from '../../lib/storage';
import { CATEGORIES, PROGRAM_CAT_COLOR, STATUS_OPTIONS, getComputedStatus, type ProgramRecord, type ProgramStatus, type CouncilRecord } from '../../constants/program';
import type { ProgramSubTab } from '../programDetail/BudgetCouncilCard';
import PageTitle from '../../components/ui/PageTitle';
import ActionButton from '../../components/ui/ActionButton';
import Select from '../../components/ui/Select';
import { Table, Th, Td, Tr, EmptyRow, Pager } from '../../components/ui/Table';
import type { Student } from '../../types';
import type { Cat } from '../../components/ui/StatTile';
import ProgramManagePage from '../ProgramManagePage';
import {
  StatTable, StatFilterRow, FilterBar, SearchBox, Labeled, ListDetail, ListCount, DetailHero, heroIcon, DetailRow, TextBox, Section, Rows,
  EmptyDetail, Pill, filterSelect, fmtDate, ymdOf, type Tint, useListKeys,
} from './common';

// 컬러 디자인 사업 총괄표 (#511): 왼쪽 프로그램 목록 + 오른쪽 고른 프로그램 요약(기간·강사·참여·예산·회기별 출석).
// 입력·수정은 '상세 보기'로 기존 프로그램 상세(ProgramDetail)를 그대로 쓴다. 총괄표·복사(ProgramOverview)는 컬러 화면에 두지 않는다.

const PAGE_SIZE = 15;
const CAT_TINT: Record<string, Tint> = Object.fromEntries(Object.entries(PROGRAM_CAT_COLOR).map(([k, c]) => [k, { cat: c }]));
const STATUS_TINT: Record<ProgramStatus, Tint> = { 진행중: { tone: 'success' }, 계획중: { tone: 'info' }, 종료: { tone: 'neutral' } };
const catLabel = (id: string) => CATEGORIES.find(c => c.id === id)?.label ?? '';
const num = (s?: string) => parseFloat((s ?? '').replace(/[^\d.]/g, '')) || 0;

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const isoOf = (s: string) => { const p = ymdOf(s); return p ? `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}` : ''; };

// 회기별 출석률: 날짜가 지난(오늘 포함) 회기만, 참여 학생 중 출석 체크한 비율
const sessionRates = (p: ProgramRecord) => {
  const ids = p.participantStudentIds;
  const t = today();
  return p.sessionDates.map((d, i) => {
    const iso = isoOf(d || '');
    if (!iso || iso > t || ids.length === 0) return { date: d, rate: null as number | null };
    const n = ids.filter(id => p.attendance?.[id]?.[i]).length;
    return { date: d, rate: Math.round(n / ids.length * 100) };
  });
};
const avgRate = (p: ProgramRecord) => {
  const held = sessionRates(p).filter(s => s.rate !== null).map(s => s.rate as number);
  return held.length ? Math.round(held.reduce((a, b) => a + b, 0) / held.length) : null;
};
const spentOf = (p: ProgramRecord) => Object.values(p.monthlyExpenses ?? {}).reduce((s, v) => s + num(v), 0);
const execRate = (p: ProgramRecord) => { const b = num(p.budget); return b > 0 ? Math.round(spentOf(p) / b * 100) : null; };

const Bar: React.FC<{ pct: number | null; tint: string }> = ({ pct, tint }) => pct === null ? <span style={{ color: 'var(--text-muted)' }}>-</span> : (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-6)' }}>
    <span style={{ width: 70, height: 6, borderRadius: 'var(--r-20)', background: 'var(--surface-2)', overflow: 'hidden', display: 'inline-block' }}>
      <span style={{ display: 'block', height: '100%', width: `${Math.min(pct, 100)}%`, background: tint, borderRadius: 'var(--r-20)' }} />
    </span>
    <span style={{ fontSize: 'var(--fs-9)', minWidth: 30, textAlign: 'right' }}>{pct}%</span>
  </span>
);

// 오른쪽 요약 상자 하나: 제목·건수·자세히(상세의 그 탭으로) + 내용 두어 줄. 고치기·추가는 상세에서만 한다
const Summary: React.FC<{ title: string; icon: React.ReactNode; cat: Cat; count?: number; onMore: () => void; children: React.ReactNode }> = ({ title, icon, cat, count, onMore, children }) => (
  // 상자는 분류 색 파스텔 바탕, 건수 알약은 흰 바탕으로 띄운다
  <Section title={title} icon={icon} tint={{ cat }} extra={<>
    {count !== undefined && <span style={{ padding: '1px 8px', borderRadius: 'var(--r-20)', fontSize: 10, fontWeight: 700, background: 'var(--surface)', color: `var(--cat-${cat}-fg)` }}>{count}건</span>}
    <button type="button" onClick={onMore} style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: 11, color: 'var(--text-muted)', fontFamily: 'inherit', padding: 0 }}>
      자세히<ArrowRight size={11} style={{ marginLeft: 2, verticalAlign: -2 }} />
    </button>
  </>}>{children}</Section>
);
const lineS: React.CSSProperties = { fontSize: 12, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', lineHeight: 1.8 };
// 색 상자 안 내용은 흰 바탕 줄로 (없어요 문구도 같은 줄)
const whiteS: React.CSSProperties = { background: 'var(--surface)', borderRadius: 'var(--r-6)', padding: '2px 8px' };
const Recent: React.FC<{ items: { date: string; text: string }[] }> = ({ items }) => items.length === 0
  ? <div style={{ ...lineS, ...whiteS, color: 'var(--text-muted)' }}>아직 없어요</div>
  // 내용이 있으면 한 건씩 흰 바탕 줄로 (색 상자 위에서 읽기 쉽게)
  : <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>{[...items].sort((a, b) => (isoOf(b.date) || '').localeCompare(isoOf(a.date) || '')).slice(0, 2).map((it, i) => (
      <div key={i} style={{ ...lineS, ...whiteS }}><span style={{ color: 'var(--text-muted)', marginRight: 'var(--sp-6)' }}>{fmtDate(it.date).slice(5) || '-'}</span>{it.text || '(내용 없음)'}</div>
    ))}</div>;

export default function ProgramBright() {
  const [view, setView] = useState<'card' | 'detail' | 'attendance'>('card');
  const [detailTab, setDetailTab] = useState<ProgramSubTab | undefined>(undefined);
  const openDetail = (tab?: ProgramSubTab) => { setDetailTab(tab); setView('detail'); };
  const [councils, setCouncils] = useState<CouncilRecord[]>([]);
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [cat, setCat] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  // ponytail: 읽기만 한다. "맞춤형 통합사례관리" 기본 항목 넣기·예전 협의회 옮기기는 기존 화면(ProgramManagePage)이 열릴 때 한다
  const load = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const [all, allStudents, allCouncils] = await Promise.all([readData<ProgramRecord>('programs.json'), readData<Student & { userId: string }>('students.json'), readData<CouncilRecord & { userId: string }>('councils.json')]);
    setCouncils(allCouncils.filter(c => (c.userId === uid || c.userId === '') && c.programId));
    setPrograms(all.filter(p => p.userId === uid || p.userId === ''));
    setStudents(allStudents.filter(s => s.userId === uid || s.userId === ''));
  };
  useEffect(() => { load(); }, [view]);

  const years = useMemo(() => {
    const set = new Set(programs.map(p => p.year).filter(Boolean));
    set.add(String(new Date().getFullYear()));
    return [...set].sort((a, b) => b.localeCompare(a));
  }, [programs]);

  const filtered = useMemo(() => programs.filter(p => {
    if (year && p.year && p.year !== year) return false;
    if (cat && p.categoryId !== cat) return false;
    if (status && getComputedStatus(p.operationPeriod) !== status) return false;
    const q = query.trim();
    if (q && !`${p.name} ${p.instructor}`.includes(q)) return false;
    return true;
  }).sort((a, b) => CATEGORIES.findIndex(c => c.id === a.categoryId) - CATEGORIES.findIndex(c => c.id === b.categoryId)), [programs, year, cat, status, query]);

  useEffect(() => { setPage(1); }, [year, cat, status, query]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const selected = filtered.find(p => p.id === selectedId) ?? filtered[0] ?? null;
  const cursorId = useListKeys(filtered.map(p => p.id), selected?.id, setSelectedId, { enabled: view === 'card', pageSize: PAGE_SIZE, onPage: setPage });

  if (view !== 'card' && selected) return <ProgramManagePage key={`${view}-${selected.id}-${detailTab ?? ''}`} initialView="detail" initialSelectedId={selected.id} openAttendance={view === 'attendance'} initialSubTab={detailTab} onExitDetail={() => setView('card')} />;
  // 참여율: 재학생 중 고른 연도 프로그램에 한 번이라도 참여한 학생 비율 (기본 화면 참여율 표와 같은 셈, 연도만 따른다)
  const joined = new Set(programs.filter(p => !year || !p.year || p.year === year).flatMap(p => p.participantStudentIds));
  const enrolled = students.filter(s => s.enrolled !== false);
  const rate = (list: Student[]) => {
    const n = list.filter(s => joined.has(s.id)).length;
    return list.length ? { pct: `${(n / list.length * 100).toFixed(1)}%`, sub: `${n}/${list.length}명` } : { pct: '-', sub: '' };
  };
  const rateCols: [string, Student[], Cat][] = [
    ['전체', enrolled, 'program'], ['남', enrolled.filter(s => s.gender === '남'), 'counsel'], ['여', enrolled.filter(s => s.gender === '여'), 'homevisit'],
  ];
  const rs = selected ? sessionRates(selected) : [];
  const progCouncils = selected ? councils.filter(c => c.programId === selected.id) : [];
  const lastHeld = rs.map((s, i) => ({ ...s, i })).filter(s => s.rate !== null).pop();

  return (
    <div>
      <div style={{ padding: '24px 28px' }}>
        <PageTitle title="사업 총괄표" breadcrumb={['사업관리', '사업 총괄표']} />

        <div data-tour="program-overview-stats">
        <StatFilterRow stats={<StatTable items={rateCols.map(([label, list, c]) => {
          const r = rate(list);
          return { label: `참여율(${label})`, tint: { cat: c }, value: <>{r.pct}{r.sub && <span style={{ fontSize: 'var(--fs-9)', fontWeight: 600, color: 'var(--text-muted)', marginLeft: 'var(--sp-4)' }}>{r.sub}</span>}</> };
        })} />}>
        <FilterBar>
          <SearchBox value={query} onChange={setQuery} placeholder="프로그램 이름 또는 강사 검색" />
          <Labeled label="연도"><Select value={year} onChange={setYear} style={filterSelect} options={[{ value: '', label: '전체' }, ...years.map(y => ({ value: y, label: `${y}년` }))]} /></Labeled>
          <Labeled label="구분"><Select value={cat} onChange={setCat} style={filterSelect} options={[{ value: '', label: '전체' }, ...CATEGORIES.map(c => ({ value: c.id, label: c.label }))]} /></Labeled>
          <Labeled label="상태"><Select value={status} onChange={setStatus} style={filterSelect} options={[{ value: '', label: '전체' }, ...STATUS_OPTIONS.map(s => ({ value: s as string, label: s }))]} /></Labeled>
        </FilterBar>
        </StatFilterRow>
        </div>

        <ListDetail
          list={<div data-tour="program-overview-list">
            <ListCount n={filtered.length} unit="개" />
            <Table>
              <thead><tr>{['구분', '프로그램', '운영기간', '참여', '출석률', '예산 집행', '상태'].map(h => <Th key={h}>{h}</Th>)}</tr></thead>
              <tbody>
                {rows.map((p, i) => {
                  const st = getComputedStatus(p.operationPeriod);
                  // 구분은 같은 구분이 이어지는 줄을 한 칸으로 합쳐 가운데에 한 번만 적는다 (목록이 구분 순으로 정렬돼 있다)
                  const groupStart = i === 0 || rows[i - 1].categoryId !== p.categoryId;
                  let span = 1;
                  while (groupStart && rows[i + span]?.categoryId === p.categoryId) span++;
                  return (
                    <Tr key={p.id} selected={selected?.id === p.id} active={cursorId === p.id} onClick={() => setSelectedId(p.id)}>
                      {groupStart && <Td rowSpan={span} style={{ background: 'var(--surface)' }}>{catLabel(p.categoryId) ? <Pill tint={CAT_TINT[p.categoryId] ?? { tone: 'neutral' }}>{catLabel(p.categoryId)}</Pill> : '-'}</Td>}
                      <Td style={{ textAlign: 'left', maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        <b>{p.name || '(이름 없음)'}</b>{p.instructor && <span style={{ marginLeft: 5, fontSize: 'var(--fs-9)', color: 'var(--text-muted)' }}>{p.instructor}</span>}
                      </Td>
                      <Td>{p.operationPeriod || '-'}</Td>
                      <Td>{p.participantStudentIds.length ? `${p.participantStudentIds.length}명` : '-'}</Td>
                      <Td><Bar pct={avgRate(p)} tint="var(--cat-program-chart, var(--primary))" /></Td>
                      <Td><Bar pct={execRate(p)} tint="var(--cat-resource-chart, var(--primary))" /></Td>
                      <Td><Pill tint={STATUS_TINT[st]}>{st}</Pill></Td>
                    </Tr>
                  );
                })}
                {rows.length === 0 && <EmptyRow colSpan={7}>조건에 맞는 프로그램이 없습니다.</EmptyRow>}
              </tbody>
            </Table>
            <Pager page={page} pageCount={pageCount} onChange={setPage} />
          </div>}
          detail={selected ? <>
            <DetailHero icon={<ClipboardList {...heroIcon} />}
              title={selected.name || '(이름 없음)'}
              date={lastHeld ? `${lastHeld.i + 1}회기 · ${fmtDate(lastHeld.date).slice(5)}` : undefined}
              badges={<>
                {catLabel(selected.categoryId) && <Pill big tint={CAT_TINT[selected.categoryId] ?? { tone: 'neutral' }}>{catLabel(selected.categoryId)}</Pill>}
                <Pill big tint={STATUS_TINT[getComputedStatus(selected.operationPeriod)]}>{getComputedStatus(selected.operationPeriod)}</Pill>
                {selected.participantStudentIds.length > 0 && <Pill big tint={{ tone: 'neutral' }}>{selected.participantStudentIds.length}명</Pill>}
                {avgRate(selected) !== null && <Pill big tint={{ cat: 'council' }}>출석 {avgRate(selected)}%</Pill>}
              </>}
              action={<ActionButton variant="secondary" onClick={() => openDetail()}>상세 보기<ArrowRight size={12} style={{ marginLeft: 4, verticalAlign: -2 }} /></ActionButton>} />
            <Section title="프로그램 정보" icon={<ClipboardList size={14} />}>
              <Rows>
            <DetailRow label="기간">{[selected.operationPeriod, selected.operationSessions && `${selected.operationSessions}회기`].filter(Boolean).join(' · ')}</DetailRow>
            <DetailRow label="강사">{[selected.instructor, selected.instructorContact].filter(Boolean).join(' · ')}</DetailRow>
            <DetailRow label="참여">{[
              selected.participantStudentIds.length && `학생 ${selected.participantStudentIds.length}명`,
              selected.adultParticipants?.length && `성인 ${selected.adultParticipants.length}명`,
            ].filter(Boolean).join(' · ')}</DetailRow>
              </Rows>
            </Section>
            <Section title="회기별 출석" icon={<CalendarCheck size={14} />} extra={
              <ActionButton variant="secondary" onClick={() => { setDetailTab(undefined); setView('attendance'); }}><CalendarCheck size={12} style={{ marginRight: 4, verticalAlign: -2 }} />출석부</ActionButton>}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--sp-12)' }}>
              {rs.length > 0 && (
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--sp-4)' }}>
                  {rs.map((s, i) => {
                    const t: Tint | null = s.rate === null ? null : s.rate >= 90 ? { cat: 'program' } : s.rate >= 70 ? { tone: 'warning' } : { cat: 'homevisit' };
                    return (
                      <span key={i} title={s.date ? `${fmtDate(s.date)}${s.rate !== null ? ` · 출석 ${s.rate}%` : ''}` : '날짜 없음'} style={{
                        width: 28, height: 28, borderRadius: 'var(--r-6)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 'var(--fs-9)', fontWeight: 600,
                        background: t ? ('cat' in t ? `var(--cat-${t.cat}-bg)` : `var(--tone-${t.tone}-bg)`) : 'var(--surface-2)',
                        color: t ? ('cat' in t ? `var(--cat-${t.cat}-fg)` : `var(--tone-${t.tone}-fg)`) : 'var(--text-light)',
                        border: t ? 'none' : '1px dashed var(--border)',
                      }}>{i + 1}</span>
                    );
                  })}
                </div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 'var(--sp-6)' }}>초록 90% 이상 · 노랑 70~89% · 분홍 70% 미만 · 점선은 아직 안 한 회기</div>
              </div>
              )}
              {rs.length === 0 && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>회기 날짜가 없어요. 출석부에서 정해요.</div>}
            </div>
            </Section>
            {/* 예산·협의회·공동추진·단위사업 요약: 보기만 여기서, 자세히는 상세의 그 탭으로 */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
              <Summary title="예산" icon={<Wallet size={14} />} cat="resource" onMore={() => openDetail('budget')}>
                {num(selected.budget) ? <div style={{ ...whiteS, padding: '6px 8px' }}>
                  {/* 상자 폭만큼 긴 막대 + 오른쪽 % */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ flex: 1, height: 6, borderRadius: 'var(--r-20)', background: 'var(--cat-resource-bg)', overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${Math.min(execRate(selected) ?? 0, 100)}%`, background: 'var(--cat-resource-chart)', borderRadius: 'var(--r-20)' }} />
                    </div>
                    <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--cat-resource-fg)' }}>{execRate(selected)}%</span>
                  </div>
                  <div style={lineS}>{spentOf(selected).toLocaleString()}원 집행 <span style={{ color: 'var(--text-muted)' }}>/ {num(selected.budget).toLocaleString()}원</span></div>
                </div> : <div style={{ ...lineS, ...whiteS, color: 'var(--text-muted)' }}>예산이 없어요</div>}
              </Summary>
              <Summary title="단위사업" icon={<Flag size={14} />} cat="program" count={selected.unitActivities?.length ?? 0} onMore={() => openDetail('unit')}>
                <Recent items={(selected.unitActivities ?? []).map(u => ({ date: u.date, text: u.content }))} />
              </Summary>
              <Summary title="협의회" icon={<Users size={14} />} cat="council" count={progCouncils.filter(c => c.minorCategory !== '공동추진').length} onMore={() => openDetail('council')}>
                <Recent items={progCouncils.filter(c => c.minorCategory !== '공동추진').map(c => ({ date: c.date, text: c.topic }))} />
              </Summary>
              <Summary title="공동추진" icon={<Link2 size={14} />} cat="homevisit" count={progCouncils.filter(c => c.minorCategory === '공동추진').length} onMore={() => openDetail('coop')}>
                <Recent items={progCouncils.filter(c => c.minorCategory === '공동추진').map(c => ({ date: c.date, text: c.topic }))} />
              </Summary>
            </div>
            <TextBox grow title="메모">{selected.memo || <span style={{ color: 'var(--text-muted)' }}>메모가 없습니다. 상세 보기에서 적어요.</span>}</TextBox>
          </> : <EmptyDetail text="프로그램을 고르면 내용이 여기에 보여요." />}
        />
      </div>
    </div>
  );
}
