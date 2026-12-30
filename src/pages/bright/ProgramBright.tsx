import React, { useEffect, useMemo, useState } from 'react';
import { ClipboardList, ArrowRight, CalendarCheck, Wallet, Flag, Users, Link2, ChevronLeft, ChevronRight, Paperclip, Plus } from 'lucide-react';
import { auth } from '../../firebase';
import { readData, writeData, saveAttachment } from '../../lib/storage';
import { CATEGORIES, PROGRAM_CAT_COLOR, STATUS_OPTIONS, EMPTY_FORM, copyProgramRecord, getComputedStatus, type ProgramRecord, type ProgramStatus, type CouncilRecord, type ProgramFile } from '../../constants/program';
import { FileUploadField } from '../programDetail/common';
import Modal from '../../components/ui/Modal';
import { CopyThisButton } from '../ProgramDetail';
import { printSections } from '../../lib/print';
import { exportProgramExcel } from '../../lib/programExcel';
import { useBudgetItems } from '../../hooks/useBudgetItems';
import { PanelShell, BudgetPanel, UnitPanel, CouncilPanel, PeoplePanel, newCouncil, type PanelKind } from './ProgramPanels';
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
  EmptyDetail, Pill, Bar, filterSelect, fmtDate, ymdOf, type Tint, useListKeys,
} from './common';

// 컬러 디자인 사업 총괄표 (#511): 왼쪽 프로그램 목록 + 오른쪽 고른 프로그램 요약(기간·강사·참여·예산·회기별 출석).
// 상세 기능을 이 화면으로 옮기는 중(#746): 파일·프로그램 추가, 그리고 상자(예산·단위사업·협의회·공동추진)·[참여자 명단]을 누르면 왼쪽 칸에 뜨는 입력(ProgramPanels)은 바로 저장. 아직 안 옮긴 정보 수정은 '상세 보기'(ProgramDetail). 총괄표·복사(ProgramOverview)는 컬러 화면에 두지 않는다.

const PAGE_SIZE = 15;
const SESSION_PAGE = 20; // 회기별 출석은 20회씩 ‹ › 로 넘긴다 (가끔 100회 넘게 하는 프로그램이 있다)
// 운영기간 '2026.12.02 ~ 2026.12.24' → '26.12.02 ~ 26.12.24' (표 칸이 좁아서)
export const shortPeriod = (s: string) => s.replace(/(^|[^\d])20(\d{2})(?=[.\-/])/g, '$1$2');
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



// 오른쪽 요약 상자 하나: 제목·건수 + 내용 두어 줄. 상자를 누르면 왼쪽 칸에 그 입력 화면이 열리고, 다시 누르면 닫힌다
const Summary: React.FC<{ title: string; icon: React.ReactNode; cat: Cat; count?: number; open: boolean; onToggle: () => void; children: React.ReactNode }> = ({ title, icon, cat, count, open, onToggle, children }) => (
  // 상자는 분류 색 파스텔 바탕, 건수 알약은 흰 바탕으로 띄운다. 열린 상자는 분류 색 테두리
  <div className="press-pop" data-on={open || undefined} role="button" tabIndex={0} aria-pressed={open} data-summary={title} onClick={onToggle} onKeyDown={e => { if (e.key === 'Enter') onToggle(); }}
    style={{ cursor: 'pointer', borderRadius: 'var(--r-12)', outline: open ? `2px solid var(--cat-${cat}-chart)` : 'none', outlineOffset: -1 }}>
  <Section title={title} icon={icon} tint={{ cat }} extra={<>
    {count !== undefined && <span style={{ padding: '1px 8px', borderRadius: 'var(--r-20)', fontSize: 10, fontWeight: 700, background: 'var(--surface)', color: `var(--cat-${cat}-fg)` }}>{count}건</span>}
    <span style={{ fontSize: 11, color: open ? `var(--cat-${cat}-fg)` : 'var(--text-muted)', fontWeight: open ? 700 : 400 }}>
      {open ? '닫기' : '열기'}<ArrowRight size={11} style={{ marginLeft: 2, verticalAlign: -2, transform: open ? 'rotate(180deg)' : undefined }} />
    </span>
  </>}>{children}</Section>
  </div>
);
const navBtn: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 24, height: 24, border: '1px solid var(--border)', borderRadius: 'var(--r-6)', background: 'var(--surface)', cursor: 'pointer', color: 'var(--text)', padding: 0 };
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
  const [sessPage, setSessPage] = useState(0);
  const [adding, setAdding] = useState<{ name: string; cat: string } | null>(null);
  const budgetItems = useBudgetItems();
  const [panel, setPanel] = useState<PanelKind | null>(null);
  const togglePanel = (k: PanelKind) => setPanel(cur => cur === k ? null : k);
  const [unitAdding, setUnitAdding] = useState(false);
  const [councilModal, setCouncilModal] = useState<{ record: CouncilRecord; isNew: boolean } | null>(null);

  // ponytail: 읽기만 한다. "맞춤형 통합사례관리" 기본 항목 넣기·예전 협의회 옮기기는 기존 화면(ProgramManagePage)이 열릴 때 한다
  const load = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const [all, allStudents, allCouncils] = await Promise.all([readData<ProgramRecord>('programs.json'), readData<Student & { userId: string }>('students.json'), readData<CouncilRecord & { userId: string }>('councils.json')]);
    setCouncils(allCouncils.filter(c => (c.userId === uid || c.userId === '') && c.programId));
    const mineStudents = allStudents.filter(s => s.userId === uid || s.userId === '');
    // 학생현황에서 지운 학생은 참여자 목록에 id만 남는다: 이 화면은 읽기만 하니 보여줄 때 빼서 인원·출석률에 넣지 않는다
    const known = new Set(mineStudents.map(s => s.id));
    setPrograms(all.filter(p => p.userId === uid || p.userId === '').map(p => ({ ...p, participantStudentIds: (p.participantStudentIds ?? []).filter(id => known.has(id)) })));
    setStudents(mineStudents);
  };
  useEffect(() => { load(); }, [view]);

  // 즉시 저장: 바꾼 칸만 파일에 덮어쓴다 (화면의 참여자 목록은 지운 학생을 뺀 것이라 통째로 쓰지 않는다)
  const patchProgram = async (id: string, change: Partial<ProgramRecord>) => {
    const all = await readData<ProgramRecord>('programs.json');
    await writeData('programs.json', all.map(p => p.id === id ? { ...p, ...change } : p));
    setPrograms(prev => prev.map(p => p.id === id ? { ...p, ...change } : p));
  };
  const addFile = async (p: ProgramRecord, key: 'planFiles' | 'resultFiles', file: { name: string; path: string }) => {
    const saved = await saveAttachment(file.path);
    if (!saved) return;
    const f: ProgramFile = { id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name: saved.name, storedPath: saved.storedPath };
    await patchProgram(p.id, { [key]: [...(p[key] ?? []), f] });
  };
  const removeFile = (p: ProgramRecord, key: 'planFiles' | 'resultFiles', id: string) => patchProgram(p.id, { [key]: (p[key] ?? []).filter(f => f.id !== id) });

  // 프로그램 추가 (학생현황의 학생 추가처럼 위쪽 버튼): 이름·구분만 받고 나머지는 빈 칸. 연도는 지금 보는 연도
  const addProgram = async () => {
    const uid = auth.currentUser?.uid;
    const name = adding?.name.trim();
    if (!uid || !adding || !name) return;
    const np: ProgramRecord = { id: `prog-${Date.now()}`, categoryId: adding.cat, userId: uid, ...EMPTY_FORM(), name, ...(year ? { year } : {}) };
    const all = await readData<ProgramRecord>('programs.json');
    await writeData('programs.json', [...all, np]);
    setPrograms(prev => [...prev, np]);
    setAdding(null);
    setQuery(''); setCat(''); setStatus('');
    setSelectedId(np.id);
  };
  // 복사: 고른 프로그램을 적은 연도로 복제하고 그 연도·복사본으로 넘어간다 (같은 이름이 있으면 묻는다)
  const copyThis = async (src: ProgramRecord, yr: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const key = (s: string) => s.replace(/\s+/g, '');
    if (programs.some(p => p.year === yr && key(p.name || '') === key(src.name || '')) && !window.confirm(`${yr}년에 이미 같은 이름의 프로그램이 있습니다: '${src.name}'\n그래도 복사할까요?`)) return;
    const c = copyProgramRecord(src, uid, yr);
    const all = await readData<ProgramRecord>('programs.json');
    await writeData('programs.json', [...all, c]);
    setPrograms(prev => [...prev, c]);
    setQuery(''); setCat(''); setStatus(''); setYear(yr);
    setSelectedId(c.id);
  };
  const dupName = adding && programs.find(p => (p.year === (year || p.year)) && p.name.replace(/\s+/g, '') === adding.name.trim().replace(/\s+/g, '') && adding.name.trim());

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
  useEffect(() => { setSessPage(0); setPanel(null); }, [selected?.id]);
  const cursorId = useListKeys(filtered.map(p => p.id), selected?.id, setSelectedId, { enabled: view === 'card' && !panel, pageSize: PAGE_SIZE, onPage: setPage });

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
        <PageTitle title="사업 총괄표" breadcrumb={['사업관리', '사업 총괄표']} actions={<>
          {/* 복사·프린터·엑셀저장은 오른쪽에서 고른 프로그램에 한다 */}
          {selected && <CopyThisButton key={selected.id} onCopy={yr => copyThis(selected, yr)} />}
          <ActionButton variant="secondary" disabled={!selected} onClick={() => selected && printSections(['program-bright-print'], `프로그램 - ${selected.name}`)}>프린터</ActionButton>
          <ActionButton variant="secondary" disabled={!selected} onClick={() => selected && exportProgramExcel(selected, students.filter(s => selected.participantStudentIds.includes(s.id)), budgetItems.items)}>엑셀저장</ActionButton>
          <ActionButton variant="primary" onClick={() => setAdding({ name: '', cat: cat || 'cat-program' })}><Plus size={12} style={{ marginRight: 2, verticalAlign: -2 }} />프로그램 추가</ActionButton>
        </>} />
        {adding && (
          <Modal title="프로그램 추가" onClose={() => setAdding(null)} maxWidth={420} sizing="max" withinContent>
            <div style={{ padding: '0 var(--sp-28) var(--sp-24)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-10)' }}>
              <Labeled label="구분"><Select value={adding.cat} onChange={v => setAdding({ ...adding, cat: v })} style={{ ...filterSelect, flex: 1 }} options={CATEGORIES.map(c => ({ value: c.id, label: c.label }))} /></Labeled>
              <Labeled label="이름"><input autoFocus value={adding.name} onChange={e => setAdding({ ...adding, name: e.target.value })} onKeyDown={e => { if (e.key === 'Enter') addProgram(); }}
                placeholder="프로그램 이름" style={{ flex: 1, padding: 'var(--sp-8) var(--sp-10)', border: '1px solid var(--border)', borderRadius: 'var(--r-8)', fontSize: 'var(--fs-11)', fontFamily: 'inherit' }} /></Labeled>
              {dupName && <div style={{ fontSize: 'var(--fs-10)', color: 'var(--warning)' }}>같은 이름의 프로그램이 이미 있어요. 그래도 추가할 수 있어요.</div>}
              <div style={{ fontSize: 'var(--fs-10)', color: 'var(--text-muted)' }}>{year || new Date().getFullYear()}년 프로그램으로 만들어요. 기간·강사 등은 만든 뒤 적어요.</div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--sp-6)' }}>
                <ActionButton variant="secondary" onClick={() => setAdding(null)}>취소</ActionButton>
                <ActionButton variant="primary" onClick={addProgram} disabled={!adding.name.trim()}>추가</ActionButton>
              </div>
            </div>
          </Modal>
        )}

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
          list={panel && selected ? <PanelShell kind={panel} name={selected.name || '(이름 없음)'} onClose={() => setPanel(null)}
            action={panel === 'unit' ? <ActionButton variant="primary" onClick={() => setUnitAdding(true)}><Plus size={12} style={{ marginRight: 2, verticalAlign: -2 }} />추가</ActionButton>
              : (panel === 'council' || panel === 'coop') ? <ActionButton variant="primary" onClick={() => setCouncilModal({ record: newCouncil(selected.id, panel === 'coop'), isNew: true })}><Plus size={12} style={{ marginRight: 2, verticalAlign: -2 }} />추가</ActionButton>
              : undefined}>
            {panel === 'budget' && <BudgetPanel key={selected.id} p={selected} programs={programs} items={budgetItems.items} addItem={budgetItems.add} onPatch={c => patchProgram(selected.id, c)} />}
            {panel === 'unit' && <UnitPanel key={selected.id} p={selected} onPatch={c => patchProgram(selected.id, c)} adding={unitAdding} setAdding={setUnitAdding} />}
            {(panel === 'council' || panel === 'coop') && <CouncilPanel key={selected.id + panel} p={selected} coop={panel === 'coop'} councils={progCouncils} students={students} onChanged={load} modal={councilModal} setModal={setCouncilModal} />}
            {panel === 'people' && <PeoplePanel key={selected.id} p={selected} students={students} onPatch={c => patchProgram(selected.id, c)} onStudentCreated={st => setStudents(prev => prev.some(x => x.id === st.id) ? prev : [...prev, st as Student])} />}
          </PanelShell> : <div data-tour="program-overview-list">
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
                      <Td style={{ whiteSpace: 'nowrap' }}>{p.operationPeriod ? shortPeriod(p.operationPeriod) : '-'}</Td>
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
          detail={selected ? <div id="program-bright-print" style={{ display: 'contents' }}>
            <DetailHero icon={<ClipboardList {...heroIcon} />}
              title={selected.name || '(이름 없음)'}
              date={lastHeld ? `${lastHeld.i + 1}회기 · ${fmtDate(lastHeld.date).slice(5)}` : undefined}
              badges={<>
                {catLabel(selected.categoryId) && <Pill big tint={CAT_TINT[selected.categoryId] ?? { tone: 'neutral' }}>{catLabel(selected.categoryId)}</Pill>}
                <Pill big tint={STATUS_TINT[getComputedStatus(selected.operationPeriod)]}>{getComputedStatus(selected.operationPeriod)}</Pill>
                {selected.participantStudentIds.length > 0 && <Pill big tint={{ tone: 'neutral' }}>{selected.participantStudentIds.length}명</Pill>}
                {avgRate(selected) !== null && <Pill big tint={{ cat: 'council' }}>출석 {avgRate(selected)}%</Pill>}
                {/* 강사는 제목줄에 (예전 '프로그램 정보' 상자는 명단 버튼이 생기며 없앰) */}
                {selected.instructor && <span title={selected.instructorContact || undefined} style={{ alignSelf: 'center', fontSize: 'var(--fs-10)', color: 'var(--text-muted)', marginLeft: 'var(--sp-4)' }}>강사 <b style={{ color: 'var(--text)' }}>{selected.instructor}</b></span>}
              </>}
              action={<ActionButton variant="secondary" onClick={() => openDetail()}>상세 보기<ArrowRight size={12} style={{ marginLeft: 4, verticalAlign: -2 }} /></ActionButton>} />
            {/* 예산·협의회·공동추진·단위사업 요약: 누르면 왼쪽 칸에서 보고 적는다 */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
              <Summary title="예산" icon={<Wallet size={14} />} cat="resource" open={panel === 'budget'} onToggle={() => togglePanel('budget')}>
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
              <Summary title="단위사업" icon={<Flag size={14} />} cat="program" count={selected.unitActivities?.length ?? 0} open={panel === 'unit'} onToggle={() => togglePanel('unit')}>
                <Recent items={(selected.unitActivities ?? []).map(u => ({ date: u.date, text: u.content }))} />
              </Summary>
              <Summary title="협의회" icon={<Users size={14} />} cat="council" count={progCouncils.filter(c => c.minorCategory !== '공동추진').length} open={panel === 'council'} onToggle={() => togglePanel('council')}>
                <Recent items={progCouncils.filter(c => c.minorCategory !== '공동추진').map(c => ({ date: c.date, text: c.topic }))} />
              </Summary>
              <Summary title="공동추진" icon={<Link2 size={14} />} cat="homevisit" count={progCouncils.filter(c => c.minorCategory === '공동추진').length} open={panel === 'coop'} onToggle={() => togglePanel('coop')}>
                <Recent items={progCouncils.filter(c => c.minorCategory === '공동추진').map(c => ({ date: c.date, text: c.topic }))} />
              </Summary>
            </div>
            <Section title="회기별 출석" icon={<CalendarCheck size={14} />} extra={
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-6)' }}>
                <ActionButton variant="secondary" onClick={() => { setDetailTab(undefined); setView('attendance'); }}><CalendarCheck size={12} style={{ marginRight: 4, verticalAlign: -2 }} />출석부</ActionButton>
                <ActionButton variant={panel === 'people' ? 'primary' : 'secondary'} onClick={() => togglePanel('people')}><Users size={12} style={{ marginRight: 4, verticalAlign: -2 }} />참여자 명단</ActionButton>
              </div>}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--sp-12)' }}>
              {rs.length > 0 && (
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--sp-4)' }}>
                  {rs.slice(sessPage * SESSION_PAGE, (sessPage + 1) * SESSION_PAGE).map((s, k) => {
                    const i = sessPage * SESSION_PAGE + k;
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
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-6)', fontSize: 10, color: 'var(--text-muted)', marginTop: 'var(--sp-6)' }}>
                  <span style={{ flex: 1 }}>초록 90% 이상 · 노랑 70~89% · 분홍 70% 미만 · 점선은 아직 안 한 회기</span>
                  {rs.length > SESSION_PAGE && <>
                    <button type="button" title="이전 회기" disabled={sessPage === 0} onClick={() => setSessPage(sessPage - 1)} style={navBtn}><ChevronLeft size={14} /></button>
                    <span style={{ whiteSpace: 'nowrap' }}>{sessPage * SESSION_PAGE + 1}~{Math.min(rs.length, (sessPage + 1) * SESSION_PAGE)} / {rs.length}회</span>
                    <button type="button" title="다음 회기" disabled={(sessPage + 1) * SESSION_PAGE >= rs.length} onClick={() => setSessPage(sessPage + 1)} style={navBtn}><ChevronRight size={14} /></button>
                  </>}
                </div>
              </div>
              )}
              {rs.length === 0 && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>회기 날짜가 없어요. 출석부에서 정해요.</div>}
            </div>
            </Section>
            {/* 계획서·결과보고서: 올리거나 빼면 바로 저장 */}
            <Section title="파일" icon={<Paperclip size={14} />}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 'var(--sp-10)' }}>
                <FileUploadField label="계획서" files={selected.planFiles ?? []} onAdd={f => addFile(selected, 'planFiles', f)} onRemove={id => removeFile(selected, 'planFiles', id)} />
                <FileUploadField label="결과보고서" files={selected.resultFiles ?? []} onAdd={f => addFile(selected, 'resultFiles', f)} onRemove={id => removeFile(selected, 'resultFiles', id)} />
              </div>
            </Section>
            <TextBox grow title="메모">{selected.memo || <span style={{ color: 'var(--text-muted)' }}>메모가 없습니다. 상세 보기에서 적어요.</span>}</TextBox>
          </div> : <EmptyDetail text="프로그램을 고르면 내용이 여기에 보여요." />}
        />
      </div>
    </div>
  );
}
