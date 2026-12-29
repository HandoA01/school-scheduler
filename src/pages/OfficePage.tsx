import React, { useEffect, useMemo, useState } from 'react';
import PageTitle from '../components/ui/PageTitle';
import ActionButton from '../components/ui/ActionButton';
import Select from '../components/ui/Select';
import CalendarPicker from '../components/ui/CalendarPicker';
import RangePicker from '../components/ui/RangePicker';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import Modal from '../components/ui/Modal';
import { YearPicker } from './ReportPage';
import { buildOfficeExcel } from '../lib/officeExcel';
import SchoolNamesInput from '../components/SchoolNamesInput';
import { loadProvinceSchools } from '../lib/schoolFeed';
import { FieldRow, fieldInput } from '../components/ui/FieldRow';
import { Table, Th, Td, Tr, EmptyRow, Pager } from '../components/ui/Table';
import { FilterBar, SearchBox, Labeled, ListCount, Pill, filterSelect, useListKeys, card, DetailHero, Section, CardTitle } from './bright/common';
import { PenLine, FolderPlus, CalendarDays, FileText, School, Users, Network, type LucideIcon } from 'lucide-react';
import type { Cat } from '../components/ui/StatTile';
import { readData } from '../lib/storage';
import {
  OFFICE_TYPES, OFFICE_GROUPS, groupOfType, HAS_ORGS, SUPPORT_ROWS, SUPPORT_COLS, SUPPORT_ROW_TYPE, ACT_FILE, SET_FILE, writeMine, loadOfficeSettings, officialName, defaultSettings, resolvePeriod, supportCount, type PoolSchool, nameKey, splitNames, uniqueNames, summarize,
  type OfficeActivity, type OfficeSettings, type OfficeType, type OfficeGroupKey,
} from '../lib/officeReport';
import type { DateRange, UserProfile } from '../types';
import OfficeMonthlyReport from '../components/report/OfficeMonthlyReport';

// 교육청 계정 전용 화면: 활동 실적 / 집계 결과(월 실적보고서 A4·PDF) / 직접 입력 항목. 사이드바 메뉴(office-*)가 page로 들어온다.
// 세 메뉴가 같은 컴포넌트라 메뉴를 옮겨도 입력 중인 내용이 남는다. 직접 입력 항목은 자동 저장
export const OFFICE_PAGES = { 'office-act': '활동 실적', 'office-sum': '집계 결과', 'office-man': '직접 입력 항목' } as const;
export type OfficePageId = keyof typeof OFFICE_PAGES;
const TYPE_OPTIONS = (Object.keys(OFFICE_TYPES) as OfficeType[]).map(k => ({ value: k, label: OFFICE_TYPES[k] }));
// 대분류 드롭다운 선택지
const GROUP_OPTIONS = OFFICE_GROUPS.map(g => ({ value: g.key, label: g.label }));
// 대분류별 소분류 옵션
const TYPE_OPTIONS_BY_GROUP: Record<OfficeGroupKey, { value: OfficeType; label: string }[]> =
  Object.fromEntries(OFFICE_GROUPS.map(g => [g.key, g.types.map(t => ({ value: t, label: OFFICE_TYPES[t] }))])) as Record<OfficeGroupKey, { value: OfficeType; label: string }[]>;
const HINT: Record<OfficeType, string> = {
  consult: '학교 수(중복 제거)와 지원 횟수(합산)가 반영돼요. 참여 기관은 양식에 칸이 없어 집계되지 않아요.',
  training: '참여학교 수와 운영 횟수가 반영돼요. 참여 기관은 양식에 칸이 없어 집계되지 않아요.',
  case: '참여학교·기관 수와 운영 횟수가 반영돼요.',
  joint: '사업 건수는 활동명이 같으면 1건으로 세요. 같은 사업은 같은 이름으로 적어 주세요.',
  meeting: '참여학교·기관 수와 운영 횟수가 반영돼요.',
  workshop: '참여학교·기관 수와 운영 횟수가 반영돼요.',
  council: '지원체계 테이블의 지역교육복지협의회 운영횟수에 자동 반영돼요.',
  bizTeam: '지원체계 테이블의 사업전담팀 운영횟수에 자동 반영돼요.',
  opsTeam: '지원체계 테이블의 실무지원팀 운영횟수에 자동 반영돼요.',
  researchTeam: '지원체계 테이블의 연구지원팀 운영횟수에 자동 반영돼요.',
};
// 보고서와 같은 색: ② 학교 지원 실적 초록(program) · ③ 지역 네트워크 보라(caseconf) · ① 운영 지원 파랑(counsel)
const GROUP: Record<OfficeType, Cat> = {
  consult: 'program', training: 'program', case: 'program',
  joint: 'caseconf', meeting: 'caseconf', workshop: 'caseconf',
  council: 'counsel', bizTeam: 'counsel', opsTeam: 'counsel', researchTeam: 'counsel',
};
// DetailHero 배지 문구
const BADGE: Record<OfficeGroupKey, string> = { school: '② 학교 지원 실적', network: '③ 지역 네트워크', support: '① 운영 지원체계' };
const ACT_PAGE_SIZE = 15;
// 직접 입력: 상자마다 따로 흰 카드(제목은 Section과 같은 CardTitle)
const WhiteBox: React.FC<{ title: string; icon: React.ReactNode; extra?: React.ReactNode; children: React.ReactNode }> = ({ title, icon, extra, children }) => (
  <div style={{ ...card, padding: 'var(--sp-14)' }}><CardTitle icon={icon} title={title} extra={extra} />{children}</div>
);
// 직접 입력: 운영학교 종류와 보고서 도넛 색(사업 파랑 · 연계 하늘 · 희망교실 분홍)
const SCHOOL_KINDS = [['schoolsBiz', '사업학교', 'var(--cat-counsel-chart)'], ['schoolsLinked', '연계학교', 'var(--cat-council-chart)'], ['schoolsHope', '희망교실', 'var(--cat-homevisit-chart)']] as const;
const mutedNote: React.CSSProperties = { fontSize: 'var(--fs-9)', color: 'var(--text-muted)', fontWeight: 400 };
// 상자 제목 오른쪽: 보고서 어디에 들어가는지
const goesTo = (where: string) => <span style={mutedNote}>보고서 {where}에 들어가요</span>;
// 색 바탕 네모 안 아이콘(보고서 ①파랑·②초록·③보라). 기본은 상자 제목 크기, big은 오른쪽 머리 크기
const boxIcon = (Icon: LucideIcon, cat: Cat, big = false) => (
  <span style={{ display: 'grid', placeItems: 'center', width: big ? 56 : 28, height: big ? 56 : 28, borderRadius: big ? 'var(--r-12)' : 'var(--r-8)', background: `var(--cat-${cat}-bg)` }}>
    <Icon size={big ? 30 : 17} color={`var(--cat-${cat}-fg)`} />
  </span>
);
const digits = (v: string) => v.replace(/\D/g, '').slice(0, 6);
const num = (v: string) => Number(v) || 0;

interface Form { date: string; type: OfficeType; name: string; schools: string; orgs: string; count: string }
const emptyForm = (): Form => ({ date: '', type: 'consult', name: '', schools: '', orgs: '', count: '1' });

const OfficePage: React.FC<{ profile: UserProfile; page: OfficePageId }> = ({ profile, page }) => {
  const uid = profile.uid;
  const tab = page.slice(7) as 'act' | 'sum' | 'man';
  const [list, setList] = useState<OfficeActivity[]>([]);
  const [saved, setSaved] = useState<OfficeSettings>(() => defaultSettings(uid, profile.school));
  const [draft, setDraft] = useState<OfficeSettings>(saved);
  const [form, setForm] = useState<Form>(emptyForm);
  const [editing, setEditing] = useState<string | null>(null);
  const [delId, setDelId] = useState<string | null>(null);
  const [base, setBase] = useState<Form | null>(null);
  const [pending, setPending] = useState<OfficeActivity | 'new' | null>(null);
  const [filter, setFilter] = useState({ type: '' as OfficeType | '', start: '', end: '', q: '' });
  // 집계 결과(월 실적보고서) 기간: 학교 월 실적표처럼 기본은 이번 달
  const [range, setRange] = useState<DateRange>(() => {
    const d = new Date(), y = d.getFullYear(), m = d.getMonth() + 1;
    return { startYear: y, startMonth: m, startDay: 1, endYear: y, endMonth: m, endDay: new Date(y, m, 0).getDate() };
  });
  const [pickerOpen, setPickerOpen] = useState(false);
  const [namesOpen, setNamesOpen] = useState(false);
  const [sumTab, setSumTab] = useState<'month' | 'year'>('month');
  const [year, setYear] = useState(() => new Date().getFullYear());
  const repRange: DateRange = sumTab === 'year' ? { startYear: year, startMonth: 1, startDay: 1, endYear: year, endMonth: 12, endDay: 31 } : range;
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  // 관할 학교 목록(나이스). 못 받으면 직접 적는다
  const [pool, setPool] = useState<PoolSchool[] | 'loading' | 'error'>('loading');
  useEffect(() => {
    if (!profile.province) { setPool('error'); return; }
    loadProvinceSchools(profile.province).then(setPool, () => setPool('error'));
  }, [profile.province]);
  const schoolPool = Array.isArray(pool) ? pool : [];
  const city = profile.region ?? '';
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  // ponytail: 마지막 입력 후 0.6초 안에 로그아웃하면 그 입력만 빠진다. 문제되면 언마운트 때 한 번 더 저장
  useEffect(() => {
    if (!dirty) return;
    const t = window.setTimeout(() => { writeMine(SET_FILE, uid, [draft]).then(() => setSaved(draft)); }, 600);
    return () => window.clearTimeout(t);
  }, [draft]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    (async () => {
      setList((await readData<OfficeActivity>(ACT_FILE)).filter(a => a.userId === uid));
      const s = await loadOfficeSettings(uid, profile.school);
      setSaved(s); setDraft(s);
    })();
  }, [uid]);

  const say = (text: string, bad = false) => { setMsg({ text, bad }); window.setTimeout(() => setMsg(null), 3500); };
  const sorted = useMemo(() => [...list].sort((a, b) => b.date.localeCompare(a.date)), [list]);
  const shown = sorted.filter(a => (!filter.type || a.type === filter.type) && (!filter.start || a.date >= filter.start)
    && (!filter.end || a.date <= filter.end) && (!filter.q || nameKey([a.name, ...a.schools, ...a.orgs].join('')).includes(nameKey(filter.q))));

  const [actPage, setActPage] = useState(1);
  useEffect(() => { setActPage(1); }, [filter]);
  const actPages = Math.max(1, Math.ceil(shown.length / ACT_PAGE_SIZE));
  const pageRows = shown.slice((actPage - 1) * ACT_PAGE_SIZE, actPage * ACT_PAGE_SIZE);
  // 목록에서 ↑↓·휠로 줄을 옮기고 Enter(또는 클릭)로 오른쪽 수정 칸에 띄운다
  const cursorId = useListKeys(shown.map(a => a.id), editing ?? undefined, id => { const a = shown.find(x => x.id === id); if (a) pick(a); },
    { enabled: tab === 'act' && delId === null && pending === null, pageSize: ACT_PAGE_SIZE, onPage: setActPage });

  const saveList = async (next: OfficeActivity[]) => { setList(next); await writeMine(ACT_FILE, uid, next); };

  const submit = async () => {
    const name = form.name.trim();
    if (!form.date) return say('활동일을 골라 주세요.', true);
    if (!name) return say('활동명을 적어 주세요.', true);
    if (num(form.count) < 1) return say('횟수는 1 이상으로 적어 주세요.', true);
    // 줄여 적은 학교 이름은 관할 학교 정식 이름으로 바꿔 저장
    const rec: OfficeActivity = {
      id: editing ?? crypto.randomUUID(), userId: uid, date: form.date, type: form.type, name,
      schools: uniqueNames(splitNames(form.schools).map(n => officialName(n, schoolPool, profile.school, city)), true), orgs: HAS_ORGS[form.type] ? uniqueNames(splitNames(form.orgs), false) : [],
      count: num(form.count),
    };
    await saveList(editing ? list.map(a => a.id === editing ? rec : a) : [...list, rec]);
    say(editing ? '수정했어요.' : '저장했어요.');
    resetForm();
  };
  const startEdit = (a: OfficeActivity) => {
    const f = { date: a.date, type: a.type, name: a.name, schools: a.schools.join(', '), orgs: a.orgs.join(', '), count: String(a.count) };
    setEditing(a.id); setForm(f); setBase(f);
  };
  const resetForm = () => { setForm(emptyForm()); setEditing(null); };
  // 저장 안 한 내용: 수정 중이면 불러온 값과 다를 때, 추가 중이면 활동명·학교·기관을 적었을 때(날짜는 오늘로 자동이라 빼고)
  const formDirty = editing ? JSON.stringify(form) !== JSON.stringify(base) : !!(form.name.trim() || form.schools.trim() || form.orgs.trim());
  // 다른 줄로 넘어가거나 새로 입력할 때 저장 안 한 내용이 있으면 먼저 묻는다
  const pick = (a: OfficeActivity) => { if (a.id === editing) return; if (formDirty) setPending(a); else startEdit(a); };

  // 공식 엑셀 양식(선생님 프로그램과 같음)에 보고 기간 집계·직접 입력 항목을 채워 내려받는다
  const exportExcel = async () => {
    try {
      const { blob, fileName } = await buildOfficeExcel(list, draft, sumTab === 'year' ? `${year}년` : `${range.startYear}년 ${range.startMonth}월`,
        sumTab === 'year' ? new Date(year, 11, 31) : new Date(range.startYear, range.startMonth, 0));
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = fileName; a.click();
      window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch { say('엑셀 파일을 만들지 못했어요. 다시 시도해 주세요.', true); }
  };

  const input = (value: string, onChange: (v: string) => void, extra?: React.InputHTMLAttributes<HTMLInputElement>) =>
    <input value={value} onChange={e => onChange(e.target.value)} style={fieldInput} {...extra} />;
  const setD = (patch: Partial<OfficeSettings>) => setDraft(d => ({ ...d, ...patch }));
  const pad2 = (v: number) => String(v).padStart(2, '0');
  const rt = summarize(list, `${repRange.startYear}.${pad2(repRange.startMonth)}.${pad2(repRange.startDay)}`, `${repRange.endYear}.${pad2(repRange.endMonth)}.${pad2(repRange.endDay)}`).byType; // 이름 확인표: 보고서와 같은 기간
  const box: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 'var(--sp-12)' };
  const row: React.CSSProperties = { display: 'flex', gap: 'var(--sp-12)', alignItems: 'center', flexWrap: 'wrap' };

  return (
    <div className="print-bare" style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%', boxSizing: 'border-box' }}>
          <div className="no-print"><PageTitle title={OFFICE_PAGES[page]} breadcrumb={['교육복지 실적관리', OFFICE_PAGES[page]]} actions={
            msg && <span style={{ fontSize: 'var(--fs-10)', fontWeight: 600, color: msg.bad ? 'var(--danger)' : 'var(--primary)' }}>{msg.text}</span>} /></div>

          {/* 위 조건 검색 / 아래 왼쪽 목록(넓게) · 오른쪽 추가·수정. 좁으면 오른쪽이 목록 아래로 내려간다 */}
          {tab === 'act' && <div style={box}>
            <FilterBar>
              <SearchBox value={filter.q} onChange={v => setFilter(f => ({ ...f, q: v }))} placeholder="활동명·학교·기관 검색" />
              <Labeled label="유형"><Select value={filter.type} options={[{ value: '' as OfficeType | '', label: '전체' }, ...TYPE_OPTIONS]} onChange={v => setFilter(f => ({ ...f, type: v }))} style={filterSelect} /></Labeled>
              <Labeled label="기간">
                <div style={{ width: 130 }}><CalendarPicker singleDate placeholder="시작일" value={filter.start} onChange={v => setFilter(f => ({ ...f, start: v }))} style={fieldInput} /></div>
                ~<div style={{ width: 130 }}><CalendarPicker singleDate placeholder="종료일" value={filter.end} onChange={v => setFilter(f => ({ ...f, end: v }))} style={fieldInput} /></div>
              </Labeled>
              <ActionButton onClick={() => setFilter({ type: '', start: '', end: '', q: '' })}>필터 해제</ActionButton>
            </FilterBar>
            <div style={{ display: 'flex', gap: 'var(--sp-12)', alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <div data-tour="office-list" style={{ ...card, padding: 12, flex: '1.8 1 560px', minWidth: 0 }}>
                <ListCount n={shown.length} />
                <Table>
                  <thead><tr><Th>활동일</Th><Th>유형</Th><Th>활동명</Th><Th>참여 학교 · 기관</Th><Th>횟수</Th></tr></thead>
                  <tbody>
                    {pageRows.map(a => (
                      <Tr key={a.id} selected={a.id === editing} active={a.id === cursorId} onClick={() => pick(a)}>
                        <Td>{a.date.slice(2)}</Td>
                        <Td><Pill tint={{ cat: GROUP[a.type] }}>{OFFICE_TYPES[a.type]}</Pill></Td>
                        <Td style={{ whiteSpace: 'normal', textAlign: 'left' }}>{a.name}</Td>
                        <Td style={{ whiteSpace: 'normal', textAlign: 'left' }}>{a.schools.join(', ')}{a.orgs.length ? <span style={{ color: 'var(--text-muted)' }}>{a.schools.length ? ' · ' : ''}{a.orgs.join(', ')}</span> : null}</Td>
                        <Td>{a.count}</Td>
                      </Tr>
                    ))}
                    {shown.length === 0 && <EmptyRow colSpan={5}>표시할 활동이 없어요.</EmptyRow>}
                  </tbody>
                </Table>
                <Pager page={actPage} pageCount={actPages} onChange={setActPage} />
              </div>
              <div data-tour="office-form" style={{ ...card, padding: 'var(--sp-14)', flex: '1 1 340px', minWidth: 340, display: 'flex', flexDirection: 'column', gap: 'var(--sp-12)' }}>
                <DetailHero icon={boxIcon(editing ? PenLine : FolderPlus, GROUP[form.type], true)} title={editing ? (form.name || '활동 수정') : '활동 추가'}
                  date={editing ? form.date.slice(2) : undefined} badges={<Pill big tint={{ cat: GROUP[form.type] }}>{BADGE[groupOfType(form.type)]}</Pill>} />
                <Section title="언제 · 어떤 활동" icon={<CalendarDays size={14} />}><div style={box}>
                  <FieldRow label="활동일" labelWidth={84}><CalendarPicker singleDate defaultToday value={form.date} onChange={v => setForm(f => ({ ...f, date: v }))} style={fieldInput} /></FieldRow>
                  <FieldRow label="실적 유형" labelWidth={84} hint={HINT[form.type]}>
                    <div style={{ display: 'flex', gap: 'var(--sp-6)', width: '100%' }}>
                      <Select value={groupOfType(form.type)} options={GROUP_OPTIONS}
                        onChange={g => setForm(f => ({ ...f, type: TYPE_OPTIONS_BY_GROUP[g][0].value }))} style={{ flex: '0 0 110px' }} />
                      <Select value={form.type} options={TYPE_OPTIONS_BY_GROUP[groupOfType(form.type)]}
                        onChange={v => setForm(f => ({ ...f, type: v }))} style={{ flex: 1 }} />
                    </div>
                  </FieldRow>
                </div></Section>
                <Section title="활동 내용" icon={<FileText size={14} />}><div style={box}>
                  <FieldRow label="활동명" labelWidth={84}>{input(form.name, v => setForm(f => ({ ...f, name: v })))}</FieldRow>
                  <FieldRow label="참여 학교" labelWidth={84} hint={pool === 'loading' ? '나이스에서 관할 학교 목록을 불러오는 중이에요. 그동안은 쉼표로 나눠 직접 적어요.'
                    : pool === 'error' ? '나이스에서 학교 목록을 못 불러왔어요. 쉼표로 나눠 직접 적어 주세요. 예: 가나초, 다라중'
                    : '학교 이름을 치면 관할 학교가 먼저 나와요. 쉼표로 여러 곳을 적고, 줄여 적어도(가나초) 저장할 때 정식 이름으로 바뀌어요.'}>
                    <SchoolNamesInput value={form.schools} onChange={v => setForm(f => ({ ...f, schools: v }))} pool={schoolPool} officeName={profile.school} city={city} placeholder="예: 가나초, 다라중" />
                  </FieldRow>
                  {HAS_ORGS[form.type] && <FieldRow label="참여 기관" labelWidth={84} hint="쉼표로 나눠 적어요. 예: 가나복지관, 다라센터">{input(form.orgs, v => setForm(f => ({ ...f, orgs: v })))}</FieldRow>}
                  <FieldRow label={form.type === 'consult' ? '지원 횟수' : '운영 횟수'} labelWidth={84}><div style={{ width: 120 }}>{input(form.count, v => setForm(f => ({ ...f, count: digits(v) })), { inputMode: 'numeric' })}</div></FieldRow>
                </div></Section>
                <div style={{ ...row, justifyContent: 'flex-end' }}>
                  {editing && <ActionButton variant="danger" onClick={() => setDelId(editing)}>삭제</ActionButton>}
                  <ActionButton onClick={() => { if (editing && formDirty) setPending('new'); else resetForm(); }}>{editing ? '새로 입력' : '입력 초기화'}</ActionButton>
                  <ActionButton variant="primary" onClick={submit}>저장</ActionButton>
                </div>
              </div>
            </div>
          </div>}

          {namesOpen && <Modal title="이름 확인" onClose={() => setNamesOpen(false)} maxWidth={900} sizing="max" withinContent
            headerActions={<ActionButton variant="secondary" onClick={() => setNamesOpen(false)}>닫기</ActionButton>}>
            <div style={{ padding: '0 var(--sp-28) var(--sp-24)' }}>{/* Modal은 몸통 여백이 없어 여기서 준다 */}
            <div style={{ fontSize: 'var(--fs-9)', color: 'var(--text-muted)', marginBottom: 'var(--sp-8)' }}>보고서 기간에 집계된 이름이에요. 같은 이름은 한 번만 세요. 같은 곳이 다른 이름(약칭 등)으로 두 번 보이면 활동 실적에서 이름을 통일해 주세요.</div>
            <Table>
              <thead><tr><Th>유형</Th><Th>학교</Th><Th>기관</Th><Th>공동사업명</Th></tr></thead>
              <tbody>{(Object.keys(OFFICE_TYPES) as OfficeType[]).map(k => (
                <tr key={k}><Td>{OFFICE_TYPES[k]}</Td>{[rt[k].schools, rt[k].orgs, rt[k].projects].map((x, i) => <Td key={i} style={{ whiteSpace: 'normal' }}>{x.join(', ') || '-'}</Td>)}</tr>
              ))}</tbody>
            </Table>
            </div>
          </Modal>}
          {/* 복지사 통계·조회 > 실적표(ReportPage)와 같은 틀: 밑줄 탭 + 오른쪽 날짜 선택, 흰 상자 안에 보고서 */}
          {tab === 'sum' && <>
            <div className="no-print" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border)', paddingBottom: 4, marginBottom: 'var(--sp-16)' }}>
              <div className="home-tabs">
                {([['month', '월 실적표'], ['year', '연말 실적표']] as const).map(([k, label]) => (
                  <button key={k} className={`home-tab-btn ${sumTab === k ? 'active' : ''}`} onClick={() => { setSumTab(k); setPickerOpen(false); }}>
                    <span className="tab-label">{label}</span>
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-8)' }}>
                <span data-tour="office-names"><ActionButton onClick={() => setNamesOpen(true)}>이름 확인</ActionButton></span>
                {sumTab === 'month'
                  ? <RangePicker dateRange={range} onChange={setRange} open={pickerOpen} onToggle={() => setPickerOpen(p => !p)} />
                  : <YearPicker selectedYear={year} onChange={setYear} open={pickerOpen} onToggle={() => setPickerOpen(p => !p)} unit="년" latest={new Date().getFullYear()} />}
              </div>
            </div>
            <div data-tour="office-report" className="calendar-card" style={{ padding: '28px 32px' }}>
              <OfficeMonthlyReport key={sumTab} uid={uid} author={profile.name} list={list} settings={draft} dateRange={repRange} yearly={sumTab === 'year'} onSettings={setD}
                excelButton={<span data-tour="office-export"><ActionButton onClick={exportExcel}>📊 엑셀 실적보고서</ActionButton></span>} />
            </div>
          </>}

          {tab === 'man' && <div data-tour="office-manual" style={box}>
            <WhiteBox title="기관명 · 사업 운영학교" icon={boxIcon(School, 'counsel')} extra={<>{goesTo('① 사업 운영 현황')}<span style={mutedNote}>· {dirty ? '저장하는 중…' : '입력하면 자동으로 저장돼요'}</span></>}>
              <div style={{ display: 'flex', gap: 'var(--sp-24)', alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ flex: '1 1 280px', minWidth: 0 }}><FieldRow label="기관명" labelWidth={84}>{input(draft.orgName, v => setD({ orgName: v }))}</FieldRow></div>
                <div style={{ display: 'flex', gap: 'var(--sp-16)', alignItems: 'center', flexWrap: 'wrap' }}>
                  {SCHOOL_KINDS.map(([k, label, color]) => (
                    <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-6)', fontSize: 'var(--fs-11)', fontWeight: 600 }}>
                      <span style={{ width: 8, height: 8, borderRadius: 'var(--r-8)', background: color }} />{label}
                      <input value={draft[k]} onChange={e => setD({ [k]: digits(e.target.value) })} inputMode="numeric" style={{ ...fieldInput, width: 64, textAlign: 'center' }} />교
                    </label>
                  ))}
                  <span style={{ fontSize: 'var(--fs-11)', color: 'var(--text-muted)' }}>운영학교 합계 <b style={{ color: 'var(--text)', fontSize: 'var(--fs-13)' }}>{SCHOOL_KINDS.reduce((t, [k]) => t + num(draft[k]), 0)}</b>교</span>
                </div>
              </div>
            </WhiteBox>
            <WhiteBox title="교육지원청 운영 지원체계" icon={boxIcon(Users, 'counsel')} extra={<>{goesTo('① 사업 운영 현황')}<span style={mutedNote}>· 운영횟수는 활동 실적의 ‘운영지원’ 활동 수로 자동 집계돼요</span></>}>
              {(() => { const period = resolvePeriod(draft.start, draft.end); const autoCounts = supportCount(list, period.start, period.end); return (
              <Table>
                <thead>
                  <tr><Th rowSpan={2}>구분</Th><Th rowSpan={2}>구성</Th><Th rowSpan={2}>{SUPPORT_COLS[0]}</Th><Th colSpan={SUPPORT_COLS.length - 1}>구성원(명)</Th><Th rowSpan={2}>구성원 합계</Th><Th rowSpan={2}>비고</Th></tr>
                  <tr>{SUPPORT_COLS.slice(1).map(c => <Th key={c} style={{ whiteSpace: 'normal', wordBreak: 'keep-all' }}>{c}</Th>)}</tr>
                </thead>
                <tbody>{SUPPORT_ROWS.map((label, i) => {
                  const r = draft.support[i];
                  const setR = (patch: Partial<typeof r>) => setD({ support: draft.support.map((x, j) => j === i ? { ...x, ...patch } : x) });
                  const numBox = (j: number) => <input value={r.counts[j]} inputMode="numeric" onChange={e => setR({ counts: r.counts.map((x, n) => n === j ? digits(e.target.value) : x) })} style={{ ...fieldInput, width: 56, textAlign: 'center' }} />;
                  return (
                    <tr key={label}>
                      <Td style={{ fontWeight: 600 }}>{label}</Td>
                      <Td><div style={{ display: 'inline-flex', gap: 'var(--sp-4)' }}>
                        {(['O', 'X'] as const).map(v => (
                          <button key={v} type="button" onClick={() => setR({ formed: r.formed === v ? '' : v })} style={{
                            width: 30, height: 28, borderRadius: 'var(--r-6)', cursor: 'pointer', fontWeight: 700, fontSize: 'var(--fs-11)',
                            border: r.formed === v ? '2px solid var(--primary)' : '1px solid var(--border)', background: 'var(--surface)', color: r.formed === v ? 'var(--primary)' : 'var(--text-muted)',
                          }}>{v}</button>
                        ))}
                      </div></Td>
                      <Td title={`${OFFICE_TYPES[SUPPORT_ROW_TYPE[i]]} 활동 수 (${period.start.slice(2)}~${period.end.slice(2)})`}>
                        <span style={{ fontWeight: 600 }}>{autoCounts[i]}</span>
                      </Td>
                      {SUPPORT_COLS.slice(1).map((_, j) => <Td key={j}>{numBox(j + 1)}</Td>)}
                      <Td style={{ fontWeight: 700 }}>{r.counts.slice(1).reduce((t, v) => t + num(v), 0)}명</Td>
                      <Td><Select variant="sm" value={r.note} options={(['', '통합', '단독', '미운영'] as const).map(v => ({ value: v, label: v || '-' }))} onChange={v => setR({ note: v })} style={{ width: 90 }} /></Td>
                    </tr>
                  );
                })}</tbody>
              </Table>
              ); })()}
            </WhiteBox>
            <WhiteBox title="지역 네트워크 운영 비고" icon={boxIcon(Network, 'caseconf')} extra={goesTo('③ 지역 네트워크')}>
              <div style={box}>
                {([['joint', '공동사업'], ['meeting', '각종 회의'], ['workshop', '연수·워크숍']] as const).map(([k, label]) => (
                  <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-10)' }}>
                    <span style={{ width: 96, flexShrink: 0 }}><Pill tint={{ cat: 'caseconf' }}>{label}</Pill></span>
                    {input(draft.notes[k], v => setD({ notes: { ...draft.notes, [k]: v } }), { placeholder: '보고서와 엑셀 비고 칸에 들어가요' })}
                  </div>
                ))}
              </div>
            </WhiteBox>
          </div>}
      <ConfirmDialog open={pending !== null} title="저장하지 않은 내용" message={editing ? '고치던 내용을 저장하지 않고 넘어갈까요?' : '적던 내용을 저장하지 않고 넘어갈까요?'} confirmLabel="넘어가기"
        onConfirm={() => { if (pending === 'new') resetForm(); else if (pending) startEdit(pending); setPending(null); }} onCancel={() => setPending(null)} />
      <ConfirmDialog open={delId !== null} title="삭제" message="이 활동을 삭제할까요?"
        onConfirm={async () => { await saveList(list.filter(a => a.id !== delId)); if (editing === delId) { setEditing(null); setForm(emptyForm()); } setDelId(null); say('삭제했어요.'); }}
        onCancel={() => setDelId(null)} />
    </div>
  );
};

export default OfficePage;
