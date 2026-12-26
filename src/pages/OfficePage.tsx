import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import PageTitle from '../components/ui/PageTitle';
import SectionCard from '../components/ui/SectionCard';
import ActionButton from '../components/ui/ActionButton';
import Select from '../components/ui/Select';
import CalendarPicker from '../components/ui/CalendarPicker';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import MonthDaySelect from '../components/MonthDaySelect';
import SchoolNamesInput from '../components/SchoolNamesInput';
import { loadProvinceSchools } from '../lib/schoolFeed';
import { FieldRow, fieldInput } from '../components/ui/FieldRow';
import { Table, Th, Td, Tr, EmptyRow } from '../components/ui/Table';
import { readData } from '../lib/storage';
import {
  OFFICE_TYPES, HAS_ORGS, SUPPORT_ROWS, SUPPORT_COLS, ACT_FILE, SET_FILE, writeMine, loadOfficeSettings, resolvePeriod, officialName, defaultSettings, type PoolSchool, nameKey, splitNames, uniqueNames, summarize,
  type OfficeActivity, type OfficeSettings, type OfficeType,
} from '../lib/officeReport';
import type { UserProfile } from '../types';
import OfficeMonthlyReport from '../components/report/OfficeMonthlyReport';

// 교육청 계정 전용 화면: 활동 실적 / 집계 결과 / 직접 입력 항목 / 월 실적보고서(인쇄·PDF). 사이드바 메뉴(office-*)가 page로 들어온다.
// 세 메뉴가 같은 컴포넌트라 메뉴를 옮겨도 입력 중인 내용이 남는다. 직접 입력 항목은 자동 저장
export const OFFICE_PAGES = { 'office-act': '활동 실적', 'office-sum': '집계 결과', 'office-man': '직접 입력 항목', 'office-mon': '월 실적보고서' } as const;
export type OfficePageId = keyof typeof OFFICE_PAGES;
const TYPE_OPTIONS = (Object.keys(OFFICE_TYPES) as OfficeType[]).map(k => ({ value: k, label: OFFICE_TYPES[k] }));
const HINT: Record<OfficeType, string> = {
  consult: '학교 수(중복 제거)와 지원 횟수(합산)가 반영돼요. 참여 기관은 양식에 칸이 없어 집계되지 않아요.',
  training: '참여학교 수와 운영 횟수가 반영돼요. 참여 기관은 양식에 칸이 없어 집계되지 않아요.',
  case: '참여학교·기관 수와 운영 횟수가 반영돼요.',
  joint: '사업 건수는 활동명이 같으면 1건으로 세요. 같은 사업은 같은 이름으로 적어 주세요.',
  meeting: '참여학교·기관 수와 운영 횟수가 반영돼요.',
  workshop: '참여학교·기관 수와 운영 횟수가 반영돼요.',
};
const digits = (v: string) => v.replace(/\D/g, '').slice(0, 6);
const num = (v: string) => Number(v) || 0;
const lines = (v: string) => v.split('\n').map(l => l.trim().replace(/^[-·○]\s*/, '')).filter(Boolean);

interface Form { date: string; type: OfficeType; name: string; schools: string; orgs: string; count: string }
const emptyForm = (): Form => ({ date: '', type: 'consult', name: '', schools: '', orgs: '', count: '1' });

const OfficePage: React.FC<{ profile: UserProfile; page: OfficePageId }> = ({ profile, page }) => {
  const uid = profile.uid;
  const tab = page.slice(7) as 'act' | 'sum' | 'man' | 'mon';
  const [list, setList] = useState<OfficeActivity[]>([]);
  const [saved, setSaved] = useState<OfficeSettings>(() => defaultSettings(uid, profile.school));
  const [draft, setDraft] = useState<OfficeSettings>(saved);
  const [form, setForm] = useState<Form>(emptyForm);
  const [editing, setEditing] = useState<string | null>(null);
  const [delId, setDelId] = useState<string | null>(null);
  const [filter, setFilter] = useState({ type: '' as OfficeType | '', start: '', end: '', q: '' });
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
  const period = resolvePeriod(draft.start, draft.end); // 올해(또는 오늘이 든) 보고 기간
  const sum = useMemo(() => summarize(list, period.start, period.end), [list, period.start, period.end]);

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
    setForm(emptyForm()); setEditing(null);
  };
  const startEdit = (a: OfficeActivity) => {
    setEditing(a.id);
    setForm({ date: a.date, type: a.type, name: a.name, schools: a.schools.join(', '), orgs: a.orgs.join(', '), count: String(a.count) });
  };
  const setPeriod = (k: 'start' | 'end', v: string) => setDraft(d => ({ ...d, [k]: v }));

  const exportExcel = () => {
    const t = sum.byType, s = draft;
    const runSchools = num(s.schoolsBiz) + num(s.schoolsLinked) + num(s.schoolsHope);
    const summary: (string | number)[][] = [
      ['기관명', s.orgName], ['보고 기간', `${period.start} ~ ${period.end}`], [],
      ['운영학교(교)', '사업학교', num(s.schoolsBiz), '연계학교', num(s.schoolsLinked), '희망교실', num(s.schoolsHope), '계', runSchools], [],
      ['유형', '참여학교', '참여기관', '횟수·건수', '비고'],
      ...(Object.keys(OFFICE_TYPES) as OfficeType[]).map(k => [OFFICE_TYPES[k], t[k].schools.length, HAS_ORGS[k] ? t[k].orgs.length : '-', t[k].count,
        k === 'joint' ? s.notes.joint : k === 'meeting' ? s.notes.meeting : k === 'workshop' ? s.notes.workshop : '']),
      ['지원 실적 계(컨설팅+연수+사례회의)', '', '', t.consult.count + t.training.count + t.case.count], [],
      ['운영 지원체계', '구성여부', ...SUPPORT_COLS, '비고'],
      ...SUPPORT_ROWS.map((label, i) => [label, s.support[i].formed, ...s.support[i].counts.map(v => v === '' ? '' : num(v)), s.support[i].note]), [],
      ['주요 성과'], ...lines(s.achievements).map(l => ['- ' + l]),
      ['건의사항'], ...lines(s.suggestions).map(l => ['- ' + l]),
    ];
    const acts = [['활동일', '유형', '활동명', '참여 학교', '참여 기관', '횟수'],
      ...sorted.map(a => [a.date, OFFICE_TYPES[a.type], a.name, a.schools.join(', '), a.orgs.join(', '), a.count])];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summary), '실적 집계');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(acts), '활동 내역');
    XLSX.writeFile(wb, `교육복지우선지원사업 실적보고서(${(s.orgName || '교육지원청').replace(/[\\/:*?"<>|]/g, '_')}).xlsx`);
  };

  const input = (value: string, onChange: (v: string) => void, extra?: React.InputHTMLAttributes<HTMLInputElement>) =>
    <input value={value} onChange={e => onChange(e.target.value)} style={fieldInput} {...extra} />;
  const setD = (patch: Partial<OfficeSettings>) => setDraft(d => ({ ...d, ...patch }));
  const t = sum.byType;
  const box: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 'var(--sp-12)' };
  const row: React.CSSProperties = { display: 'flex', gap: 'var(--sp-12)', alignItems: 'center', flexWrap: 'wrap' };

  return (
    <div className="print-bare" style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%', boxSizing: 'border-box' }}>
          <div className="no-print"><PageTitle title={OFFICE_PAGES[page]} breadcrumb={['교육복지 실적관리', OFFICE_PAGES[page]]} actions={<>
            {msg && <span style={{ fontSize: 'var(--fs-10)', fontWeight: 600, color: msg.bad ? 'var(--danger)' : 'var(--primary)' }}>{msg.text}</span>}
            <span data-tour="office-export"><ActionButton variant="primary" onClick={exportExcel}>엑셀 보고서 내려받기</ActionButton></span>
          </>} /></div>

          {tab === 'act' && <div style={box}>
            <div data-tour="office-form"><SectionCard title={editing ? '활동 수정' : '활동 추가'} action={<div style={row}>
              <ActionButton variant="primary" onClick={submit}>저장</ActionButton>
              <ActionButton onClick={() => { setForm(emptyForm()); setEditing(null); }}>입력 초기화</ActionButton>
            </div>}>
              <div style={box}>
                <FieldRow label="활동일"><div style={{ width: 200 }}><CalendarPicker singleDate defaultToday value={form.date} onChange={v => setForm(f => ({ ...f, date: v }))} style={fieldInput} /></div></FieldRow>
                <FieldRow label="실적 유형" hint={HINT[form.type]}><Select value={form.type} options={TYPE_OPTIONS} onChange={v => setForm(f => ({ ...f, type: v }))} style={{ width: 280 }} /></FieldRow>
                <FieldRow label="활동명">{input(form.name, v => setForm(f => ({ ...f, name: v })))}</FieldRow>
                <FieldRow label="참여 학교" hint={pool === 'loading' ? '나이스에서 관할 학교 목록을 불러오는 중이에요. 그동안은 쉼표로 나눠 직접 적어요.'
                  : pool === 'error' ? '나이스에서 학교 목록을 못 불러왔어요. 쉼표로 나눠 직접 적어 주세요. 예: 가나초, 다라중'
                  : '학교 이름을 치면 관할 학교가 먼저 나와요. 쉼표로 여러 곳을 적고, 줄여 적어도(가나초) 저장할 때 정식 이름으로 바뀌어요.'}>
                  <SchoolNamesInput value={form.schools} onChange={v => setForm(f => ({ ...f, schools: v }))} pool={schoolPool} officeName={profile.school} city={city} placeholder="예: 가나초, 다라중" />
                </FieldRow>
                {HAS_ORGS[form.type] && <FieldRow label="참여 기관" hint="쉼표로 나눠 적어요. 예: 가나복지관, 다라센터">{input(form.orgs, v => setForm(f => ({ ...f, orgs: v })))}</FieldRow>}
                <FieldRow label={form.type === 'consult' ? '지원 횟수' : '운영 횟수'}><div style={{ width: 120 }}>{input(form.count, v => setForm(f => ({ ...f, count: digits(v) })), { inputMode: 'numeric' })}</div></FieldRow>
              </div>
            </SectionCard></div>
            <div data-tour="office-list"><SectionCard title={`활동 내역 (${shown.length}건)`}>
              <div style={{ ...row, marginBottom: 'var(--sp-12)' }}>
                <Select value={filter.type} options={[{ value: '' as OfficeType | '', label: '전체 유형' }, ...TYPE_OPTIONS]} onChange={v => setFilter(f => ({ ...f, type: v }))} style={{ width: 240 }} />
                <div style={{ width: 160 }}><CalendarPicker singleDate placeholder="시작일" value={filter.start} onChange={v => setFilter(f => ({ ...f, start: v }))} style={fieldInput} /></div>
                <div style={{ width: 160 }}><CalendarPicker singleDate placeholder="종료일" value={filter.end} onChange={v => setFilter(f => ({ ...f, end: v }))} style={fieldInput} /></div>
                <div style={{ width: 240 }}>{input(filter.q, v => setFilter(f => ({ ...f, q: v })), { placeholder: '활동명·학교·기관' })}</div>
                <ActionButton onClick={() => setFilter({ type: '', start: '', end: '', q: '' })}>필터 해제</ActionButton>
              </div>
              <Table>
                <thead><tr><Th>활동일</Th><Th>유형</Th><Th>활동명</Th><Th>참여 학교</Th><Th>참여 기관</Th><Th>횟수</Th><Th>관리</Th></tr></thead>
                <tbody>
                  {shown.map(a => (
                    <Tr key={a.id} selected={a.id === editing}>
                      <Td>{a.date}</Td><Td>{OFFICE_TYPES[a.type]}</Td><Td>{a.name}</Td>
                      <Td style={{ whiteSpace: 'normal' }}>{a.schools.join(', ')}</Td><Td style={{ whiteSpace: 'normal' }}>{a.orgs.join(', ')}</Td><Td>{a.count}</Td>
                      <Td><div style={{ ...row, justifyContent: 'center', gap: 'var(--sp-6)' }}>
                        <ActionButton onClick={() => startEdit(a)}>수정</ActionButton>
                        <ActionButton variant="danger" onClick={() => setDelId(a.id)}>삭제</ActionButton>
                      </div></Td>
                    </Tr>
                  ))}
                  {shown.length === 0 && <EmptyRow colSpan={7}>표시할 활동이 없어요.</EmptyRow>}
                </tbody>
              </Table>
            </SectionCard></div>
          </div>}

          {tab === 'sum' && <div style={box}>
            <div data-tour="office-period"><SectionCard title="보고 기간">
              <div style={row}>
                <MonthDaySelect value={draft.start} onChange={v => setPeriod('start', v)} />~
                <MonthDaySelect value={draft.end} onChange={v => setPeriod('end', v)} />
                <span style={{ fontSize: 'var(--fs-10)', fontWeight: 600, color: 'var(--text)' }}>지금 적용: {period.start} ~ {period.end}</span>
                <span style={{ fontSize: 'var(--fs-9)', color: 'var(--text-muted)' }}>해마다 같은 월·일로 바뀌어요 · 기간 안 활동 {sum.included}건 반영 · 기간 밖 {sum.excluded}건 제외 (활동 내역 검색 필터는 보고서에 영향을 주지 않아요)</span>
              </div>
            </SectionCard></div>
            <div data-tour="office-report" style={box}><SectionCard title="학교 현황 및 지원 실적">
              <Table>
                <thead>
                  <tr><Th colSpan={4}>운영학교</Th><Th colSpan={2}>❶ 컨설팅</Th><Th colSpan={2}>❷ 담당자 연수</Th><Th colSpan={3}>❸ 사례회의</Th><Th>계</Th></tr>
                  <tr>{['사업학교', '연계학교', '희망교실', '계', '학교 수', '지원 횟수', '참여학교', '운영 횟수', '참여학교', '참여기관', '운영 횟수', '지원 횟수'].map((h, i) => <Th key={i}>{h}</Th>)}</tr>
                </thead>
                <tbody><tr>{[num(saved.schoolsBiz), num(saved.schoolsLinked), num(saved.schoolsHope), num(saved.schoolsBiz) + num(saved.schoolsLinked) + num(saved.schoolsHope),
                  t.consult.schools.length, t.consult.count, t.training.schools.length, t.training.count, t.case.schools.length, t.case.orgs.length, t.case.count,
                  t.consult.count + t.training.count + t.case.count].map((v, i) => <Td key={i}>{v}</Td>)}</tr></tbody>
              </Table>
            </SectionCard>
            <SectionCard title="지역 네트워크 운영 실적">
              <Table>
                <thead>
                  <tr><Th colSpan={3}>❹ 공동사업</Th><Th colSpan={3}>❺ 각종 회의</Th><Th colSpan={3}>❻ 연수·워크숍</Th></tr>
                  <tr>{['참여학교', '참여기관', '운영 건수', '참여학교', '참여기관', '운영 횟수', '참여학교', '참여기관', '운영 횟수'].map((h, i) => <Th key={i}>{h}</Th>)}</tr>
                </thead>
                <tbody><tr>{(['joint', 'meeting', 'workshop'] as const).flatMap(k => [t[k].schools.length, t[k].orgs.length, t[k].count]).map((v, i) => <Td key={i}>{v}</Td>)}</tr></tbody>
              </Table>
            </SectionCard></div>
            <div data-tour="office-names"><SectionCard title="중복 제거 후 집계에 들어간 이름">
              <Table>
                <thead><tr><Th>유형</Th><Th>학교</Th><Th>기관</Th><Th>공동사업명</Th></tr></thead>
                <tbody>{(Object.keys(OFFICE_TYPES) as OfficeType[]).map(k => (
                  <tr key={k}><Td>{OFFICE_TYPES[k]}</Td>{[t[k].schools, t[k].orgs, t[k].projects].map((x, i) => <Td key={i} style={{ whiteSpace: 'normal' }}>{x.join(', ') || '-'}</Td>)}</tr>
                ))}</tbody>
              </Table>
              <div style={{ fontSize: 'var(--fs-9)', color: 'var(--text-muted)', marginTop: 'var(--sp-8)' }}>같은 곳이 다른 이름(약칭 등)으로 두 번 보이면 활동 내역에서 이름을 통일해 주세요.</div>
            </SectionCard></div>
          </div>}

          {tab === 'mon' && <OfficeMonthlyReport uid={uid} list={list} settings={draft} />}

          {tab === 'man' && <div style={box}>
            <div data-tour="office-manual"><SectionCard title="기관명 · 사업 운영학교(단위: 교)" action={
              <span style={{ fontSize: 'var(--fs-9)', color: 'var(--text-muted)' }}>{dirty ? '저장하는 중…' : '입력하면 자동으로 저장돼요'}</span>}>
              <div style={box}>
                <FieldRow label="기관명">{input(draft.orgName, v => setD({ orgName: v }))}</FieldRow>
                <div style={row}>
                  {([['schoolsBiz', '사업학교'], ['schoolsLinked', '연계학교'], ['schoolsHope', '희망교실']] as const).map(([k, label]) => (
                    <div key={k} style={{ width: 220 }}><FieldRow label={label} labelWidth={60}>{input(draft[k], v => setD({ [k]: digits(v) }), { inputMode: 'numeric' })}</FieldRow></div>
                  ))}
                </div>
              </div>
            </SectionCard></div>
            <SectionCard title="교육지원청 운영 지원체계">
              <Table>
                <thead><tr><Th>구분</Th><Th>구성여부</Th>{SUPPORT_COLS.map(c => <Th key={c}>{c}</Th>)}<Th>비고</Th></tr></thead>
                <tbody>{SUPPORT_ROWS.map((label, i) => {
                  const r = draft.support[i];
                  const setR = (patch: Partial<typeof r>) => setD({ support: draft.support.map((x, j) => j === i ? { ...x, ...patch } : x) });
                  return (
                    <tr key={label}>
                      <Td>{label}</Td>
                      <Td><Select variant="sm" value={r.formed} options={[{ value: '' as typeof r.formed, label: '-' }, { value: 'O', label: 'O' }, { value: 'X', label: 'X' }]} onChange={v => setR({ formed: v })} style={{ width: 70 }} /></Td>
                      {r.counts.map((v, j) => <Td key={j}><input value={v} inputMode="numeric" onChange={e => setR({ counts: r.counts.map((x, n) => n === j ? digits(e.target.value) : x) })} style={{ ...fieldInput, width: 70, textAlign: 'center' }} /></Td>)}
                      <Td><Select variant="sm" value={r.note} options={(['', '통합', '단독', '미운영'] as const).map(v => ({ value: v, label: v || '-' }))} onChange={v => setR({ note: v })} style={{ width: 90 }} /></Td>
                    </tr>
                  );
                })}</tbody>
              </Table>
            </SectionCard>
            <SectionCard title="지역 네트워크 운영 비고">
              <div style={row}>
                {([['joint', '공동사업'], ['meeting', '각종 회의'], ['workshop', '연수·워크숍']] as const).map(([k, label]) => (
                  <div key={k} style={{ flex: 1, minWidth: 220 }}><FieldRow label={label} labelWidth={70}>{input(draft.notes[k], v => setD({ notes: { ...draft.notes, [k]: v } }))}</FieldRow></div>
                ))}
              </div>
            </SectionCard>
            <SectionCard title="주요 성과 · 건의사항 (개조식, 한 줄에 한 항목)">
              <div style={box}>
                <FieldRow label="주요 성과"><textarea rows={3} value={draft.achievements} onChange={e => setD({ achievements: e.target.value })} style={{ ...fieldInput, resize: 'vertical' }} /></FieldRow>
                <FieldRow label="건의사항"><textarea rows={3} value={draft.suggestions} onChange={e => setD({ suggestions: e.target.value })} style={{ ...fieldInput, resize: 'vertical' }} /></FieldRow>
              </div>
            </SectionCard>
          </div>}
      <ConfirmDialog open={delId !== null} title="삭제" message="이 활동을 삭제할까요?"
        onConfirm={async () => { await saveList(list.filter(a => a.id !== delId)); if (editing === delId) { setEditing(null); setForm(emptyForm()); } setDelId(null); say('삭제했어요.'); }}
        onCancel={() => setDelId(null)} />
    </div>
  );
};

export default OfficePage;
