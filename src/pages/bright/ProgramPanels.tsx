import React, { useEffect, useRef, useState } from 'react';
import { Wallet, Flag, Users, Link2, User, X, Paperclip, CalendarCheck } from 'lucide-react';
import { auth } from '../../firebase';
import { readData, writeData, saveAttachment, openAttachment, filePathOf } from '../../lib/storage';
import { EMPTY_COUNCIL, isWelfare, isWholeSchool, unitChange, openUnitSync, subDefaultAdults, type CouncilSubCategory, type ProgramRecord, type CouncilRecord, type UnitActivity, type ProgramFile, type AdultParticipant, type BudgetItem, type ExpenseRow } from '../../constants/program';
import { withExpenses, monthlyFromExpenses, spentOf } from '../../lib/programExpense';
import { baseOf, hasChanges, lastRound, lastYearOf } from '../../lib/budgetRounds';
import { todayDateInput } from '../../lib/date';
import type { Student } from '../../types';
import type { FullStudent } from '../studentDetail/common';
import ActionButton from '../../components/ui/ActionButton';
import ConfirmDialog, { discardProps } from '../../components/ui/ConfirmDialog';
import CalendarPicker from '../../components/ui/CalendarPicker';
import CouncilFormCard from '../councilPage/CouncilFormCard';
import CouncilCategoryModal from '../councilPage/CouncilCategoryModal';
import StudentSearchAdd from '../../components/student/StudentSearchAdd';
import JoinTypeBar, { sortParticipants, useParticipantSort } from '../../components/program/JoinTypeBar';
import StaffNameInput from '../../components/teacher/StaffNameInput';
import { Table, Th, Td, Tr, EmptyRow } from '../../components/ui/Table';
import BudgetTab from '../programDetail/BudgetTab';
import { CardTitle, Labeled, Pill, fmtDate } from './common';

// 사업 총괄표(컬러) 왼쪽 칸에 여는 입력 화면들. 오른쪽 상자(예산·단위사업·협의회·공동추진)나 [참여자 명단]을 누르면 목록 자리에 뜬다.
// 모두 즉시 저장: onPatch는 바꾼 칸만 programs.json에 쓴다, 협의회는 councils.json에 바로 쓴다.
export type PanelKind = 'budget' | 'unit' | 'council' | 'coop' | 'people' | 'attendance';
type Patch = (change: Partial<ProgramRecord>) => Promise<void>;

const PANEL_META: Record<PanelKind, { title: string; icon: React.ReactNode }> = {
  budget: { title: '예산', icon: <Wallet size={14} /> },
  unit: { title: '단위사업', icon: <Flag size={14} /> },
  council: { title: '협의회', icon: <Users size={14} /> },
  coop: { title: '공동추진', icon: <Link2 size={14} /> },
  people: { title: '참여자 명단', icon: <User size={14} /> },
  attendance: { title: '출석부', icon: <CalendarCheck size={14} /> },
};
const inputS: React.CSSProperties = { flex: 1, minWidth: 0, padding: 'var(--sp-8) var(--sp-10)', border: '1px solid var(--border)', borderRadius: 'var(--r-8)', fontSize: 'var(--fs-11)', fontFamily: 'inherit', background: 'var(--surface)', color: 'var(--text)' };
const ellipsis: React.CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
// 앱 알림창(ConfirmDialog)으로 묻기: ask({ message, run })를 부르고 돌려받은 dialog를 화면에 둔다. alert면 확인 버튼만, discard면 '저장 안 하고 닫기'
type Ask = { message: string; run?: () => void; title?: string; confirmLabel?: string; alert?: boolean; discard?: boolean };
export function useAsk() {
  const [q, setQ] = useState<Ask | null>(null);
  const done = (ok: boolean) => { const run = q?.run; setQ(null); if (ok) run?.(); };
  const dialog = q && (q.discard
    ? <ConfirmDialog open title={q.title ?? '알림'} {...discardProps('닫기')} onConfirm={() => done(true)} onCancel={() => done(false)} />
    : <ConfirmDialog open title={q.title ?? '알림'} message={q.message} confirmLabel={q.confirmLabel ?? '확인'} confirmVariant={q.alert ? 'primary' : 'danger'} hideCancel={q.alert}
        onConfirm={() => done(true)} onCancel={() => done(false)} />);
  return [setQ, dialog] as const;
}
const newId = (p: string) => `${p}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export const PanelShell: React.FC<{ kind: PanelKind; name: string; onClose: () => void; action?: React.ReactNode; children: React.ReactNode }> = ({ kind, name, onClose, action, children }) => (
  <div data-panel={kind}>
    <CardTitle icon={PANEL_META[kind].icon} title={`${name} · ${PANEL_META[kind].title}`} extra={<>{action}<ActionButton variant="secondary" onClick={onClose}>닫기</ActionButton></>} />
    {children}
  </div>
);

// 예산: 위에 예산 칸(추경이 있으면 예산관리 [추경]에서 고친다), 아래는 상세의 예산 탭 그대로
export const BudgetPanel: React.FC<{ p: ProgramRecord; programs: ProgramRecord[]; items: BudgetItem[]; addItem: (label: string) => Promise<BudgetItem | null>; onPatch: Patch }> = ({ p, programs, items, addItem, onPatch }) => {
  const draft = withExpenses(p);
  const budgetNum = parseFloat(p.budget || '0') || 0;
  const total = Object.values(draft.monthlyExpenses ?? {}).reduce((s, v) => s + (parseFloat(v) || 0), 0);
  const [budget, setBudget] = useState(p.budget || '');
  const commit = () => { if ((budget || '') !== (p.budget || '')) onPatch({ budget }); };
  const won = (n: number) => n.toLocaleString();
  const last = lastYearOf(p, programs);
  const notes = [
    hasChanges(p) ? `본예산 ${won(baseOf(p))} · ${lastRound([p])}차 추경까지 ${budgetNum - baseOf(p) >= 0 ? '+' : ''}${won(budgetNum - baseOf(p))}` : '',
    last ? `작년: 본예산 ${won(baseOf(last))} → 최종 ${won(parseFloat(last.budget || '') || 0)} · 사용 ${won(spentOf(last))}` : '',
  ].filter(Boolean);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-10)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-10)', flexWrap: 'wrap' }}>
        <Labeled label="예산">
          {hasChanges(p)
            ? <b title="추경이 있어 예산관리 [추경]에서 고쳐요">{won(budgetNum)}원</b>
            : <input aria-label="예산" value={budget ? Number(budget).toLocaleString() : ''} placeholder="0" onChange={e => setBudget(e.target.value.replace(/[^0-9]/g, ''))}
                onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') commit(); }} style={{ ...inputS, width: 140, flex: 'none', textAlign: 'right' }} />}
        </Labeled>
        {notes.map(n => <span key={n} style={{ fontSize: 'var(--fs-10)', color: 'var(--text-muted)' }}>{n}</span>)}
      </div>
      <BudgetTab key={p.id} instant draft={draft} items={items} addItem={addItem}
        setExp={(m, v) => onPatch({ monthlyExpenses: { ...(p.monthlyExpenses ?? {}), [m]: v } })}
        setExpenses={(rows: ExpenseRow[]) => onPatch({ expenses: rows, monthlyExpenses: monthlyFromExpenses(rows) })}
        budgetNum={budgetNum} execRate={budgetNum > 0 ? Math.round(total / budgetNum * 100) : 0} balance={budgetNum - total} curMonth={String(new Date().getMonth() + 1)} />
    </div>
  );
};

const FileCell: React.FC<{ files: ProgramFile[] }> = ({ files }) => files.length
  ? <span title={files.map(f => f.name).join('\n')} onClick={e => { e.stopPropagation(); openAttachment(files[0].storedPath); }} style={{ display: 'inline-flex', alignItems: 'center', gap: 3, cursor: 'pointer', color: 'var(--primary)' }}><Paperclip size={11} />{files.length}</span>
  : <>-</>;

// 단위사업: 학생현황 최근 활동 내역 같은 표. 맨 윗줄에서 바로 적고 [추가](또는 Enter)로 넣는다. 추가하면 출석부 빈 회차에 날짜가 들어간다
const cellIn: React.CSSProperties = { width: '100%', border: 'none', outline: 'none', background: 'transparent', fontSize: 'var(--fs-11)', fontFamily: 'inherit', color: 'var(--text)', padding: 'var(--sp-4) 0', textAlign: 'center' };
// 매번 다른 학생 프로그램: 이 회차에 온 학생·선생님을 골라 이름표로 쌓는다.
// 학생은 이름으로 찾고(동명이인은 학년-반으로 구분, 목록에 없으면 옆 버튼으로 바로 추가), 선생님 등 성인은 교직원 명단에서 찾거나 그냥 적는다
type Picks = { ids: string[]; adults: AdultParticipant[] };
const PeoplePicks: React.FC<{ value: Picks; students: Student[]; known: AdultParticipant[]; onChange: (v: Picks) => void; onStudentCreated: (s: FullStudent) => void }> = ({ value, students, known, onChange, onStudentCreated }) => {
  const { ids, adults } = value;
  const byId = new Map(students.map(s => [s.id, s]));
  const [adult, setAdult] = useState('');
  const addAdult = (picked?: { name: string; detail: string }) => {
    const name = (picked?.name ?? adult).trim();
    setAdult('');
    if (!name || adults.some(a => a.name === name)) return;
    // 이 프로그램에 이미 있는 같은 이름 성인은 새로 만들지 않고 그 사람을 쓴다(다른 회차와 같은 줄로 출석)
    const same = known.find(a => a.name === name && (!picked?.detail || a.role === picked.detail)) ?? known.find(a => a.name === name && !a.role);
    onChange({ ids, adults: [...adults, same ?? { id: newId('adult'), name, ...(picked?.detail ? { role: picked.detail } : {}) }] });
  };
  const tag = (key: string, label: React.ReactNode, sub: string, onRemove: () => void) => (
    <span key={key} style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-4)', padding: 'var(--sp-2) var(--sp-8)', borderRadius: 'var(--r-8)', background: 'var(--surface)', border: '1px solid var(--border)', fontSize: 'var(--fs-10)' }}>
      {label}{sub && <span style={{ color: 'var(--text-muted)' }}>{sub}</span>}
      <button type="button" title="빼기" onClick={onRemove} style={xBtn}><X size={11} /></button>
    </span>
  );
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-6)' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--sp-6)' }}>
        <span style={{ fontSize: 'var(--fs-10)', fontWeight: 700, color: 'var(--text)' }}>이 회차 학생 {ids.length}명 · 성인 {adults.length}명</span>
        {ids.map(id => { const s = byId.get(id); return s && tag(id, s.name, `${s.grade}-${s.cls}`, () => onChange({ ids: ids.filter(x => x !== id), adults })); })}
        {adults.map(a => tag(a.id, a.name, a.role ?? '', () => onChange({ ids, adults: adults.filter(x => x.id !== a.id) })))}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--sp-8)' }}>
        <div style={{ flex: '1 1 220px', minWidth: 180 }}>
          <StudentSearchAdd students={students} excludeIds={ids} onPick={s => onChange({ ids: [...ids, s.id], adults })}
            onCreated={s => { onStudentCreated(s); onChange({ ids: [...ids, s.id], adults }); }} placeholder="학생 이름으로 찾아 넣기" />
        </div>
        <div style={{ flex: '1 1 220px', display: 'flex', gap: 'var(--sp-6)' }}>
          <StaffNameInput value={adult} onChange={setAdult} onPick={(_, o) => addAdult(o)} onEnter={() => addAdult()}
            exclude={adults.map(a => `${a.role ?? ''} ${a.name}`)} placeholder="선생님 등 성인 이름·직책" style={inputS} />
          <ActionButton variant="secondary" onClick={() => addAdult()} disabled={!adult.trim()}>성인 추가</ActionButton>
        </div>
      </div>
    </div>
  );
};

export const UnitPanel: React.FC<{ p: ProgramRecord; onPatch: Patch; students: Student[]; onStudentCreated: (s: FullStudent) => void }> = ({ p, onPatch, students, onStudentCreated }) => {
  const open = p.joinType === 'open';
  const [picks, setPicks] = useState<Picks>({ ids: [], adults: [] }); // 입력줄에서 고른 학생·성인
  const [editId, setEditId] = useState<string | null>(null); // 학생을 고치는 중인 줄
  const byId = new Map(students.map(s => [s.id, s]));
  const adultById = new Map((p.adultParticipants ?? []).map(a => [a.id, a]));
  const picksOf = (u: UnitActivity): Picks => ({ ids: u.studentIds ?? [], adults: (u.adultIds ?? []).map(id => adultById.get(id)).filter((a): a is AdultParticipant => !!a) });
  const pickNames = (v: Picks) => [...v.ids.map(id => byId.get(id)?.name), ...v.adults.map(a => a.name)].filter(Boolean).join(', ');
  const namesOf = (u: UnitActivity) => [pickNames(picksOf(u)), u.participants].filter(Boolean).join(', ');
  const newAdultsOf = (v: Picks) => v.adults.filter(a => !adultById.has(a.id));
  const setUnitPeople = (u: UnitActivity, v: Picks) =>
    onPatch(openUnitSync(p, (p.unitActivities ?? []).map(x => x.id === u.id ? { ...x, studentIds: v.ids, adultIds: v.adults.map(a => a.id) } : x), newAdultsOf(v)));
  const [form, setForm] = useState({ date: todayDateInput(), content: '', participants: '', location: '' });
  const [files, setFiles] = useState<ProgramFile[]>([]);
  const [note, setNote] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const rows = [...(p.unitActivities ?? [])].sort((a, b) => b.date.localeCompare(a.date));
  const addFiles = async (list: FileList | null) => {
    for (const f of Array.from(list ?? [])) {
      const path = filePathOf(f);
      const sv = path ? await saveAttachment(path) : null;
      if (sv) setFiles(prev => [...prev, { id: newId('file'), name: sv.name, storedPath: sv.storedPath }]);
    }
  };
  const submit = async () => {
    if (!form.content.trim() || !form.date) return;
    const item: UnitActivity = { id: newId('unit'), date: form.date, content: form.content.trim(), participants: form.participants.trim(), location: form.location.trim(), files, ...(open ? { studentIds: picks.ids, adultIds: picks.adults.map(a => a.id) } : {}) };
    const { change, slot, max } = unitChange(p, item, open ? newAdultsOf(picks) : []);
    await onPatch(change);
    setNote(slot === -1 ? `출석부 ${max}회차가 다 차서 출석부에는 날짜를 넣지 못했어요. 운영회기를 늘리면 넣을 수 있어요.` : `출석부 ${slot + 1}회차에 날짜를 넣었어요.${open && picks.ids.length + picks.adults.length ? ` 고른 ${picks.ids.length + picks.adults.length}명은 그 회차에 출석으로 들어가요.` : ''}`);
    setForm(f => ({ ...f, content: '' })); setFiles([]); setPicks({ ids: [], adults: [] });
  };
  const [ask, dialog] = useAsk();
  const remove = (u: UnitActivity) => ask({ message: `'${u.content}' 단위사업을 지울까요?`, confirmLabel: '삭제', run: () => { const rest = (p.unitActivities ?? []).filter(x => x.id !== u.id); onPatch(open ? openUnitSync(p, rest) : { unitActivities: rest }); } });
  const enter = (e: React.KeyboardEvent) => { if (e.key === 'Enter') submit(); };
  const editing = open ? rows.find(u => u.id === editId) : undefined;
  // 학생 고르기 칸은 표 밖에 둔다 (표 안이면 찾기 목록이 표 끝에서 잘린다)
  // 위(머리줄·입력줄)와 아래(적은 줄) 두 표의 칸 너비를 같게
  const cols = <colgroup><col style={{ width: 100 }} /><col /><col style={{ width: '20%' }} /><col style={{ width: '15%' }} /><col style={{ width: 48 }} /><col style={{ width: 84 }} /></colgroup>;
  const pickBox: React.CSSProperties = { padding: 'var(--sp-10) var(--sp-12)', borderRadius: 'var(--r-8)', background: 'var(--primary-tint)', marginBottom: 'var(--sp-8)' };
  return (
    <>
      <Table fixed>
        {cols}
        <thead><tr><Th style={{ width: 100 }}>날짜</Th><Th>활동내용</Th><Th style={{ width: '20%' }}>참여자</Th><Th style={{ width: '15%' }}>장소</Th><Th style={{ width: 48 }}>파일</Th><Th style={{ width: 84 }} /></tr></thead>
        <tbody>
          {/* 입력줄: 날짜·참여자·장소는 넣은 뒤에도 남겨 둬서 이어 적기 쉽게 */}
          <tr style={{ background: 'var(--primary-tint)' }}>
            <Td><CalendarPicker singleDate value={form.date} onChange={v => setForm({ ...form, date: v })} style={cellIn} /></Td>
            <Td><input aria-label="활동내용" value={form.content} onChange={e => setForm({ ...form, content: e.target.value })} onKeyDown={enter} placeholder="활동내용 (예: 과학관 체험)" style={{ ...cellIn, textAlign: 'left' }} /></Td>
            {/* 매번 다른 학생: 참여자는 아래 칸에서 고른 학생 이름만 보여 준다 (적는 곳은 한 군데) */}
            {open
              ? <Td style={{ ...ellipsis, color: pickNames(picks) ? 'var(--text)' : 'var(--text-light)' }} title={pickNames(picks)}>{pickNames(picks) || '아래에서 학생·선생님 고르기'}</Td>
              : <Td><input aria-label="참여자" value={form.participants} onChange={e => setForm({ ...form, participants: e.target.value })} onKeyDown={enter} placeholder="참여자" style={cellIn} /></Td>}
            <Td><input aria-label="장소" value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} onKeyDown={enter} placeholder="장소" style={cellIn} /></Td>
            <Td onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); addFiles(e.dataTransfer.files); }}>
              <input ref={fileRef} type="file" multiple style={{ display: 'none' }} onChange={e => { addFiles(e.target.files); e.target.value = ''; }} />
              <button type="button" onClick={() => fileRef.current?.click()} title={files.map(f => f.name).join('\n') || '파일 끌어놓기 / 고르기'} style={{ ...xBtn, gap: 3, fontSize: 'var(--fs-10)', color: files.length ? 'var(--primary)' : 'var(--text-muted)' }}><Paperclip size={12} />{files.length || ''}</button>
            </Td>
            <Td><ActionButton variant="primary" onClick={submit} disabled={!form.content.trim() || !form.date}>추가</ActionButton></Td>
          </tr>
        </tbody>
      </Table>
      {/* 매번 다른 학생: 입력줄 바로 아래에서 이 회차 학생을 고른다. 표를 둘로 나눠 그 사이에 둔다 (표 안이면 찾기 목록이 표 끝에서 잘린다) */}
      {open && <div style={{ padding: pickBox.padding, background: pickBox.background }}><PeoplePicks value={picks} students={students} known={p.adultParticipants ?? []} onChange={setPicks} onStudentCreated={onStudentCreated} /></div>}
      <Table fixed>
        {cols}
        <tbody>
          {rows.map(u => (
            <React.Fragment key={u.id}>
            <Tr selected={editId === u.id} onClick={open ? () => setEditId(editId === u.id ? null : u.id) : undefined} title={open ? '누르면 이 회차 학생·선생님을 고쳐요' : undefined} style={open ? { cursor: 'pointer' } : undefined}>
              <Td>{fmtDate(u.date)}</Td>
              <Td style={{ textAlign: 'left', ...ellipsis }} title={u.content}>{u.content}</Td>
              <Td style={ellipsis} title={namesOf(u)}>{namesOf(u) || '-'}</Td>
              <Td style={ellipsis}>{u.location || '-'}</Td>
              <Td><FileCell files={u.files} /></Td>
              <Td><button type="button" title="지우기" onClick={e => { e.stopPropagation(); remove(u); }} style={xBtn}><X size={12} /></button></Td>
            </Tr>
            </React.Fragment>
          ))}
          {rows.length === 0 && <EmptyRow colSpan={6}>등록된 단위사업이 없어요. 맨 윗줄에 적고 [추가]를 눌러요.</EmptyRow>}
        </tbody>
      </Table>
      {editing && <div style={{ ...pickBox, marginTop: 'var(--sp-8)', marginBottom: 0 }}>
        <div style={{ fontSize: 'var(--fs-10)', color: 'var(--text-muted)', marginBottom: 'var(--sp-6)' }}>{fmtDate(editing.date)} {editing.content} · 학생·선생님 고치기 (고르면 바로 저장)</div>
        <PeoplePicks value={picksOf(editing)} students={students} known={p.adultParticipants ?? []} onChange={v => setUnitPeople(editing, v)} onStudentCreated={onStudentCreated} />
        {editing.slot === undefined && <div style={{ fontSize: 'var(--fs-10)', color: 'var(--text-muted)', marginTop: 'var(--sp-4)' }}>이 줄은 출석부 회차에 들어가지 않아서 출석부에는 표시되지 않아요. 참여자 명단에는 들어가요.</div>}
      </div>}
      {note && <div style={{ fontSize: 'var(--fs-10)', color: 'var(--text-muted)', marginTop: 'var(--sp-8)' }}>{note}</div>}
      {dialog}
    </>
  );
};
const xBtn: React.CSSProperties = { border: 'none', background: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 0, display: 'inline-flex', alignItems: 'center' };

// 협의회·공동추진: 단위사업처럼 표 맨 윗줄에 날짜·회의명·참여자·장소만 적어 [추가]. 자세한 회의록 칸(협의회 페이지와 같은 CouncilFormCard)은
// 줄을 더블클릭하면 표 자리에 뜨고, 저장하면 표로 돌아온다. 지우기는 표 줄 끝 X.
// 저장 안 하고 나가면(위 [닫기]·상자 누르기) 취소: 고친 게 있으면 ProgramBright가 한 번 묻는다. 공동추진은 중분류 '공동추진'
export const CouncilPanel: React.FC<{ p: ProgramRecord; coop: boolean; councils: CouncilRecord[]; students: Student[]; onChanged: () => void; draft: CouncilRecord | null; setDraft: (d: CouncilRecord | null) => void }> = ({ p, coop, councils, students, onChanged, draft, setDraft }) => {
  const list = councils.filter(c => (c.minorCategory === '공동추진') === coop).sort((a, b) => b.date.localeCompare(a.date));
  const nameOf = (id: string) => students.find(s => s.id === id)?.name;
  const [subs, setSubs] = useState<CouncilSubCategory[]>([]);
  const [pickCat, setPickCat] = useState(false);
  const [ask, dialog] = useAsk();
  // 입력줄: newCouncil이 미리 채우는 값(지난번 장소·참여자, 없으면 강사)을 그대로 깔아 두고, 회의명은 비우면 '프로그램명 협의회'
  const base = () => newCouncil(p, coop, councils);
  const [quick, setQuick] = useState(() => { const b = base(); return { date: b.date, topic: '', who: b.adultParticipants.map(a => a.name).join(', '), location: b.location }; });
  const [quickFiles, setQuickFiles] = useState<ProgramFile[]>([]);
  const quickFileRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (uid) readData<CouncilSubCategory>('councilSubCategories.json').then(all => setSubs(all.filter(x => x.userId === uid)));
  }, []);
  const write = async (fn: (all: (CouncilRecord & { userId: string })[]) => (CouncilRecord & { userId: string })[]) => {
    const all = await readData<CouncilRecord & { userId: string }>('councils.json');
    await writeData('councils.json', fn(all));
    setDraft(null); onChanged();
  };
  if (draft) {
    const set = <K extends keyof CouncilRecord>(k: K, v: CouncilRecord[K]) => setDraft({ ...draft, [k]: v });
    const save = () => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      if (!draft.date || !draft.topic.trim()) { ask({ message: '회의일자와 회의명을 적어 주세요.', alert: true }); return; }
      write(all => [...all.filter(c => c.id !== draft.id), { ...draft, userId: uid }]);
    };
    const addFiles = async (fl: FileList | null) => {
      const files = [...(draft.files ?? [])];
      for (const f of Array.from(fl ?? [])) {
        const path = filePathOf(f);
        const sv = path ? await saveAttachment(path) : null;
        if (sv) files.push({ id: newId('file'), name: sv.name, storedPath: sv.storedPath });
      }
      setDraft({ ...draft, files });
    };
    return (
      <div data-council-form style={{ border: '1px solid var(--border)', borderRadius: 'var(--r-8)' }}>
        <CouncilFormCard selected={draft} subCategories={subs} set={set} onFilesAdded={addFiles}
          removeFile={id => setDraft({ ...draft, files: draft.files.filter(f => f.id !== id) })} onOpenFile={openAttachment}
          onOpenCategoryModal={() => setPickCat(true)}
          actions={<div style={{ display: 'flex', gap: 'var(--sp-6)' }}>
            <ActionButton variant="primary" onClick={save}>저장</ActionButton>
          </div>} />
        {pickCat && <CouncilCategoryModal subCategories={subs} onClose={() => setPickCat(false)}
          onSelect={sub => { setDraft({ ...draft, majorCategory: sub.majorCategory, minorCategory: sub.middleCategory, subCategory: sub.label, adultParticipants: draft.adultParticipants.length ? draft.adultParticipants : subDefaultAdults(sub) }); setPickCat(false); }}
          onSubCategoryAdded={async entry => {
            const uid = auth.currentUser?.uid;
            if (!uid) return;
            const all = await readData<CouncilSubCategory>('councilSubCategories.json');
            await writeData('councilSubCategories.json', [...all, { ...entry, userId: uid }]);
            setSubs(prev => [...prev, entry]);
          }} />}
        {dialog}
      </div>
    );
  }
  const addQuickFiles = async (fl: FileList | null) => {
    for (const f of Array.from(fl ?? [])) {
      const path = filePathOf(f);
      const sv = path ? await saveAttachment(path) : null;
      if (sv) setQuickFiles(prev => [...prev, { id: newId('file'), name: sv.name, storedPath: sv.storedPath }]);
    }
  };
  const addQuick = () => {
    const uid = auth.currentUser?.uid;
    if (!uid || !quick.date) return;
    const b = base();
    // 참여자는 쉼표로: 미리 채운 사람은 직책을 그대로 두고, 새로 적은 이름은 이름만
    const adults: AdultParticipant[] = quick.who.split(/[,，、]/).map(s => s.trim()).filter(Boolean)
      .map((name, i) => b.adultParticipants.find(a => a.name === name) ?? { id: `adult-${Date.now()}-${i}`, name });
    const rec = { ...b, date: quick.date, topic: quick.topic.trim() || b.topic, location: quick.location.trim(), adultParticipants: adults, files: quickFiles, userId: uid };
    write(all => [...all, rec]);
    setQuick(q => ({ ...q, topic: '' })); setQuickFiles([]);
  };
  const quickEnter = (e: React.KeyboardEvent) => { if (e.key === 'Enter') addQuick(); };
  // 지우기는 단위사업처럼 줄 끝 X (회의록 칸에는 저장만)
  const remove = (c: CouncilRecord) => ask({ message: `'${c.topic || '이 회의록'}'을 지울까요?`, confirmLabel: '삭제', run: () => write(all => all.filter(x => x.id !== c.id)) });
  return (
    <>
    <Table fixed>
      <thead><tr><Th style={{ width: 90 }}>날짜</Th><Th>{coop ? '추진내용' : '회의명'}</Th><Th style={{ width: '26%' }}>참여자</Th><Th style={{ width: '16%' }}>장소</Th><Th style={{ width: 48 }}>파일</Th><Th style={{ width: 84 }} /></tr></thead>
      <tbody>
        <tr style={{ background: 'var(--primary-tint)' }}>
          <Td><CalendarPicker singleDate value={quick.date} onChange={v => setQuick({ ...quick, date: v })} style={cellIn} /></Td>
          <Td><input aria-label={coop ? '추진내용' : '회의명'} value={quick.topic} onChange={e => setQuick({ ...quick, topic: e.target.value })} onKeyDown={quickEnter} placeholder={`${p.name} ${coop ? '공동추진' : '협의회'}`} style={{ ...cellIn, textAlign: 'left' }} /></Td>
          <Td><input aria-label="참여자" value={quick.who} onChange={e => setQuick({ ...quick, who: e.target.value })} onKeyDown={quickEnter} placeholder="참여자 (쉼표로)" style={cellIn} /></Td>
          <Td><input aria-label="장소" value={quick.location} onChange={e => setQuick({ ...quick, location: e.target.value })} onKeyDown={quickEnter} placeholder="장소" style={cellIn} /></Td>
          <Td onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); addQuickFiles(e.dataTransfer.files); }}>
            <input ref={quickFileRef} type="file" multiple style={{ display: 'none' }} onChange={e => { addQuickFiles(e.target.files); e.target.value = ''; }} />
            <button type="button" onClick={() => quickFileRef.current?.click()} title={quickFiles.map(f => f.name).join('\n') || '파일 끌어놓기 / 고르기'} style={{ ...xBtn, gap: 3, fontSize: 'var(--fs-10)', color: quickFiles.length ? 'var(--primary)' : 'var(--text-muted)' }}><Paperclip size={12} />{quickFiles.length || ''}</button>
          </Td>
          <Td><ActionButton variant="primary" onClick={addQuick} disabled={!quick.date}>추가</ActionButton></Td>
        </tr>
        {list.map(c => {
          const names = [...c.adultParticipants.map(a => a.name), ...c.participantStudentIds.map(nameOf).filter(Boolean)];
          const who = names.length ? names.join(', ') : c.participants;
          return (
            <Tr key={c.id} onDoubleClick={() => setDraft({ ...c })} title="더블클릭하면 회의록을 자세히 적어요" style={{ cursor: 'pointer' }}>
              <Td>{fmtDate(c.date)}</Td>
              <Td style={{ textAlign: 'left', ...ellipsis }} title={c.topic}>{c.topic}</Td>
              <Td style={ellipsis} title={who}>{who || '-'}</Td>
              <Td style={ellipsis}>{c.location || '-'}</Td>
              <Td><FileCell files={c.files} /></Td>
              <Td><button type="button" title="지우기" onClick={e => { e.stopPropagation(); remove(c); }} style={xBtn}><X size={12} /></button></Td>
            </Tr>
          );
        })}
        {list.length === 0 && <EmptyRow colSpan={6}>등록된 {coop ? '공동추진' : '협의회'}가 없어요. 맨 윗줄에 적고 [추가]를 눌러요. 줄을 더블클릭하면 회의록을 자세히 적어요.</EmptyRow>}
      </tbody>
    </Table>
    {dialog}
    </>
  );
};

// 새 협의회·공동추진에 미리 채우는 값: 오늘 날짜, '프로그램명 협의회/공동추진', 공동추진이면 구분(공동·공동추진).
// 이 프로그램에 같은 종류 기록이 있으면 가장 최근 것의 구분·장소·성인 참여자를 이어받고, 없으면 강사를 참여자로 넣는다
export const newCouncil = (p: ProgramRecord, coop: boolean, councils: CouncilRecord[]): CouncilRecord => {
  const last = councils.filter(c => (c.minorCategory === '공동추진') === coop).sort((a, b) => b.date.localeCompare(a.date))[0];
  return {
    id: `council-${Date.now()}`, ...EMPTY_COUNCIL(), programId: p.id,
    date: todayDateInput(), topic: `${p.name} ${coop ? '공동추진' : '협의회'}`,
    ...(coop ? { majorCategory: '공동', minorCategory: '공동추진' } : {}),
    ...(last ? { majorCategory: last.majorCategory, minorCategory: last.minorCategory, subCategory: last.subCategory, location: last.location, method: last.method,
      adultParticipants: last.adultParticipants.map((a, i) => ({ ...a, id: `adult-${Date.now()}-${i}` })) }
      : p.instructor ? { adultParticipants: [{ id: `adult-${Date.now()}`, name: p.instructor, role: '강사' }] } : {}),
  };
};

// 학생 연락처: 최신 값은 지금 학년 gradeData에 있고, 예전 데이터는 위쪽 칸에만 있다 (상세 참여자 목록과 같은 셈)
const telOf = (s: Student) => { const gd = (s as any).gradeData?.[(s as any).currentGrade]; return { student: gd?.studentPhone || s.studentPhone || '', guardian: gd?.guardianPhone || s.contact || '' }; };

// 참여자 명단: 왼쪽 칸 전체를 카드 격자로 (학생 많은 프로그램도 한눈에). 위에서 학생 찾기·성인 이름 넣기
export const PeoplePanel: React.FC<{ p: ProgramRecord; students: Student[]; onPatch: Patch; onStudentCreated: (s: FullStudent) => void }> = ({ p, students, onPatch, onStudentCreated }) => {
  const [adult, setAdult] = useState('');
  const [sort, setSort] = useParticipantSort();
  const people = sortParticipants(students, p.participantStudentIds, sort);
  const held = (p.sessionDates ?? []).filter(Boolean).length;
  const came = (id: string) => (p.attendance?.[id] ?? []).filter(Boolean).length;
  // 교직원 명단에서 고르면 이름 + 직책(2학년 3반 담임 등), 명단에 없는 사람은 적은 이름 그대로
  const addAdult = (picked?: { name: string; detail: string }) => {
    const name = (picked?.name ?? adult).trim();
    if (!name) return;
    const a: AdultParticipant = { id: newId('adult'), name, ...(picked?.detail ? { role: picked.detail } : {}) };
    onPatch({ adultParticipants: [...(p.adultParticipants ?? []), a] });
    setAdult('');
  };
  const welfare = people.filter(isWelfare).length;
  const card = (key: string, name: string, sub: string, tag: React.ReactNode, extra: React.ReactNode, onRemove: () => void) => (
    <div key={key} className="press-pop" style={{ border: '1px solid var(--border)', borderRadius: 'var(--r-8)', padding: 'var(--sp-10)', background: 'var(--surface)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)', minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-6)' }}>
        <b style={{ fontSize: 'var(--fs-12)', color: 'var(--text)', ...ellipsis }}>{name}</b>{tag}
        <button type="button" title="명단에서 빼기" onClick={onRemove} style={{ ...xBtn, marginLeft: 'auto' }}><X size={12} /></button>
      </div>
      <div style={{ fontSize: 'var(--fs-10)', color: 'var(--text-muted)', ...ellipsis }}>{sub}</div>
      {extra}
    </div>
  );
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-10)' }}>
      <JoinTypeBar p={p} students={students} onPatch={onPatch} sort={sort} onSort={setSort} />
      <div style={{ display: 'flex', gap: 'var(--sp-10)', alignItems: 'center', flexWrap: 'wrap' }}>
        {!isWholeSchool(p) && <div style={{ flex: '1 1 220px', minWidth: 200 }}>
          <StudentSearchAdd students={students} excludeIds={p.participantStudentIds} onPick={s => onPatch({ participantStudentIds: [...p.participantStudentIds, s.id] })}
            onCreated={s => { onStudentCreated(s); onPatch({ participantStudentIds: [...p.participantStudentIds, s.id] }); }} placeholder="학생 이름으로 찾아 넣기" />
        </div>}
        <div style={{ flex: '1 1 220px', display: 'flex', gap: 'var(--sp-6)' }}>
          <StaffNameInput value={adult} onChange={setAdult} onPick={(_, o) => addAdult(o)} onEnter={() => addAdult()}
            exclude={(p.adultParticipants ?? []).map(a => `${a.role ?? ''} ${a.name}`)} placeholder="성인 이름·직책 (담임, 교감, 보호자 등)" style={inputS} />
          <ActionButton variant="secondary" onClick={() => addAdult()} disabled={!adult.trim()}>성인 추가</ActionButton>
        </div>
      </div>
      <div style={{ fontSize: 'var(--fs-11)', color: 'var(--text-muted)' }}>
        학생 <b style={{ color: 'var(--primary)' }}>{people.length}</b>명 (대상 {welfare} · 일반 {people.length - welfare}) · 성인 <b style={{ color: 'var(--text)' }}>{p.adultParticipants?.length ?? 0}</b>명
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 'var(--sp-8)' }}>
        {people.map(s => {
          const t = telOf(s);
          return card(s.id, s.name, [`${s.grade}-${s.cls}${s.num ? `-${s.num}` : ''}`, t.student && `학생 ${t.student}`, t.guardian && `보호자 ${t.guardian}`].filter(Boolean).join(' · '),
            <Pill tint={isWelfare(s) ? { cat: 'program' } : { tone: 'neutral' }}>{isWelfare(s) ? '대상' : '일반'}</Pill>,
            held > 0 && <div style={{ fontSize: 'var(--fs-10)', color: 'var(--text)' }}>출석 {came(s.id)} / {held}회</div>,
            () => onPatch({ participantStudentIds: p.participantStudentIds.filter(id => id !== s.id) }));
        })}
        {(p.adultParticipants ?? []).map(a => card(a.id, a.name, a.role || '성인', <Pill tint={{ cat: 'council' }}>성인</Pill>,
          held > 0 && <div style={{ fontSize: 'var(--fs-10)', color: 'var(--text)' }}>출석 {came(a.id)} / {held}회</div>,
          () => onPatch({ adultParticipants: (p.adultParticipants ?? []).filter(x => x.id !== a.id) })))}
      </div>
      {people.length === 0 && !(p.adultParticipants?.length) && <div style={{ fontSize: 'var(--fs-11)', color: 'var(--text-muted)', textAlign: 'center', padding: 'var(--sp-24) 0' }}>{isWholeSchool(p) ? '전교생 대상이라 학생은 따로 넣지 않아요.' : '아직 참여자가 없어요. 위에서 학생을 찾아 넣어요.'}</div>}
    </div>
  );
};
