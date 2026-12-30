import React, { useState } from 'react';
import { Wallet, Flag, Users, Link2, User, X, Paperclip, CalendarCheck } from 'lucide-react';
import { auth } from '../../firebase';
import { readData, writeData, saveAttachment, openAttachment } from '../../lib/storage';
import { EMPTY_COUNCIL, isWelfare, unitChange, type ProgramRecord, type CouncilRecord, type UnitActivity, type ProgramFile, type AdultParticipant, type BudgetItem, type ExpenseRow } from '../../constants/program';
import { withExpenses, monthlyFromExpenses, spentOf } from '../../lib/programExpense';
import { baseOf, hasChanges, lastRound, lastYearOf } from '../../lib/budgetRounds';
import { todayDateInput } from '../../lib/date';
import type { Student } from '../../types';
import type { FullStudent } from '../studentDetail/common';
import ActionButton from '../../components/ui/ActionButton';
import Modal from '../../components/ui/Modal';
import CalendarPicker from '../../components/ui/CalendarPicker';
import CouncilModal from '../../components/program/CouncilModal';
import StudentSearchAdd from '../../components/student/StudentSearchAdd';
import { Table, Th, Td, Tr, EmptyRow } from '../../components/ui/Table';
import BudgetTab from '../programDetail/BudgetTab';
import { FileUploadField } from '../programDetail/common';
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

// 단위사업: 학생현황 최근 활동 내역 같은 표 + 오른쪽 위 [추가] (창에서 적는다). 추가하면 출석부 빈 회차에 날짜가 들어간다
export const UnitPanel: React.FC<{ p: ProgramRecord; onPatch: Patch; adding: boolean; setAdding: (v: boolean) => void }> = ({ p, onPatch, adding, setAdding }) => {
  const [form, setForm] = useState({ date: todayDateInput(), content: '', participants: '', location: '' });
  const [files, setFiles] = useState<ProgramFile[]>([]);
  const [note, setNote] = useState('');
  const rows = [...(p.unitActivities ?? [])].sort((a, b) => b.date.localeCompare(a.date));
  const submit = async () => {
    if (!form.content.trim() || !form.date) return;
    const item: UnitActivity = { id: newId('unit'), date: form.date, content: form.content.trim(), participants: form.participants.trim(), location: form.location.trim(), files };
    const { change, slot, max } = unitChange(p, item);
    await onPatch(change);
    setNote(slot === -1 ? `출석부 ${max}회차가 다 차서 출석부에는 날짜를 넣지 못했어요. 운영회기를 늘리면 넣을 수 있어요.` : `출석부 ${slot + 1}회차에 날짜를 넣었어요.`);
    setForm({ date: todayDateInput(), content: '', participants: '', location: '' }); setFiles([]); setAdding(false);
  };
  const remove = (u: UnitActivity) => { if (window.confirm(`'${u.content}' 단위사업을 지울까요?`)) onPatch({ unitActivities: (p.unitActivities ?? []).filter(x => x.id !== u.id) }); };
  return (
    <>
      <Table fixed>
        <thead><tr><Th style={{ width: 90 }}>날짜</Th><Th>활동내용</Th><Th style={{ width: '22%' }}>참여자</Th><Th style={{ width: '16%' }}>장소</Th><Th style={{ width: 56 }}>파일</Th><Th style={{ width: 36 }} /></tr></thead>
        <tbody>
          {rows.map(u => (
            <Tr key={u.id}>
              <Td>{fmtDate(u.date)}</Td>
              <Td style={{ textAlign: 'left', ...ellipsis }} title={u.content}>{u.content}</Td>
              <Td style={ellipsis} title={u.participants}>{u.participants || '-'}</Td>
              <Td style={ellipsis}>{u.location || '-'}</Td>
              <Td><FileCell files={u.files} /></Td>
              <Td><button type="button" title="지우기" onClick={() => remove(u)} style={xBtn}><X size={12} /></button></Td>
            </Tr>
          ))}
          {rows.length === 0 && <EmptyRow colSpan={6}>등록된 단위사업이 없어요. 오른쪽 위 [추가]로 적어요.</EmptyRow>}
        </tbody>
      </Table>
      {note && <div style={{ fontSize: 'var(--fs-10)', color: 'var(--text-muted)', marginTop: 'var(--sp-8)' }}>{note}</div>}
      {adding && (
        <Modal title="단위사업 추가" onClose={() => setAdding(false)} maxWidth={480} sizing="max" withinContent>
          <div style={{ padding: '0 var(--sp-28) var(--sp-24)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-10)' }}>
            <Labeled label="날짜"><CalendarPicker singleDate value={form.date} onChange={v => setForm({ ...form, date: v })} style={inputS} /></Labeled>
            <Labeled label="내용"><input autoFocus value={form.content} onChange={e => setForm({ ...form, content: e.target.value })} placeholder="활동내용 (예: 과학관 체험)" style={inputS} /></Labeled>
            <Labeled label="참여"><input value={form.participants} onChange={e => setForm({ ...form, participants: e.target.value })} placeholder="참여자" style={inputS} /></Labeled>
            <Labeled label="장소"><input value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} placeholder="장소" style={inputS} /></Labeled>
            <FileUploadField label="첨부파일" files={files}
              onAdd={async f => { const s = await saveAttachment(f.path); if (s) setFiles(prev => [...prev, { id: newId('file'), name: s.name, storedPath: s.storedPath }]); }}
              onRemove={id => setFiles(prev => prev.filter(f => f.id !== id))} />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--sp-6)' }}>
              <ActionButton variant="secondary" onClick={() => setAdding(false)}>취소</ActionButton>
              <ActionButton variant="primary" onClick={submit} disabled={!form.content.trim() || !form.date}>추가</ActionButton>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
};
const xBtn: React.CSSProperties = { border: 'none', background: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 0, display: 'inline-flex' };

// 협의회·공동추진: 같은 표, 줄을 누르면 고치고 [추가]는 새로 쓴다 (창은 상세와 같은 CouncilModal). 공동추진은 중분류 '공동추진'
export const CouncilPanel: React.FC<{ p: ProgramRecord; coop: boolean; councils: CouncilRecord[]; students: Student[]; onChanged: () => void; modal: { record: CouncilRecord; isNew: boolean } | null; setModal: (m: { record: CouncilRecord; isNew: boolean } | null) => void }> = ({ p, coop, councils, students, onChanged, modal, setModal }) => {
  const list = councils.filter(c => (c.minorCategory === '공동추진') === coop).sort((a, b) => b.date.localeCompare(a.date));
  const nameOf = (id: string) => students.find(s => s.id === id)?.name;
  const write = async (fn: (all: (CouncilRecord & { userId: string })[]) => (CouncilRecord & { userId: string })[]) => {
    const all = await readData<CouncilRecord & { userId: string }>('councils.json');
    await writeData('councils.json', fn(all));
    setModal(null); onChanged();
  };
  return (
    <>
      <Table fixed>
        <thead><tr><Th style={{ width: 90 }}>날짜</Th><Th>{coop ? '추진내용' : '회의명'}</Th><Th style={{ width: '26%' }}>참여자</Th><Th style={{ width: '16%' }}>장소</Th><Th style={{ width: 56 }}>파일</Th></tr></thead>
        <tbody>
          {list.map(c => {
            const names = [...c.adultParticipants.map(a => a.name), ...c.participantStudentIds.map(nameOf).filter(Boolean)];
            const who = names.length ? names.join(', ') : c.participants;
            return (
              <Tr key={c.id} onClick={() => setModal({ record: c, isNew: false })} style={{ cursor: 'pointer' }}>
                <Td>{fmtDate(c.date)}</Td>
                <Td style={{ textAlign: 'left', ...ellipsis }} title={c.topic}>{c.topic}</Td>
                <Td style={ellipsis} title={who}>{who || '-'}</Td>
                <Td style={ellipsis}>{c.location || '-'}</Td>
                <Td><FileCell files={c.files} /></Td>
              </Tr>
            );
          })}
          {list.length === 0 && <EmptyRow colSpan={5}>등록된 {coop ? '공동추진' : '협의회'}가 없어요. 오른쪽 위 [추가]로 적어요.</EmptyRow>}
        </tbody>
      </Table>
      {modal && (
        <CouncilModal record={modal.record} isNew={modal.isNew} hideCategoryPicker={!!modal.record.majorCategory}
          onSave={r => { const uid = auth.currentUser?.uid; if (uid) write(all => [...all.filter(c => c.id !== r.id), { ...r, userId: uid }]); }}
          onDelete={() => write(all => all.filter(c => c.id !== modal.record.id))}
          onClose={() => setModal(null)} />
      )}
    </>
  );
};
export const newCouncil = (programId: string, coop: boolean): CouncilRecord =>
  ({ id: `council-${Date.now()}`, ...EMPTY_COUNCIL(), ...(coop ? { majorCategory: '공동', minorCategory: '공동추진' } : {}), programId });

// 학생 연락처: 최신 값은 지금 학년 gradeData에 있고, 예전 데이터는 위쪽 칸에만 있다 (상세 참여자 목록과 같은 셈)
const telOf = (s: Student) => { const gd = (s as any).gradeData?.[(s as any).currentGrade]; return { student: gd?.studentPhone || s.studentPhone || '', guardian: gd?.guardianPhone || s.contact || '' }; };

// 참여자 명단: 왼쪽 칸 전체를 카드 격자로 (학생 많은 프로그램도 한눈에). 위에서 학생 찾기·성인 이름 넣기
export const PeoplePanel: React.FC<{ p: ProgramRecord; students: Student[]; onPatch: Patch; onStudentCreated: (s: FullStudent) => void }> = ({ p, students, onPatch, onStudentCreated }) => {
  const [adult, setAdult] = useState('');
  const people = students.filter(s => p.participantStudentIds.includes(s.id));
  const held = (p.sessionDates ?? []).filter(Boolean).length;
  const came = (id: string) => (p.attendance?.[id] ?? []).filter(Boolean).length;
  const addAdult = () => {
    const name = adult.trim();
    if (!name) return;
    const a: AdultParticipant = { id: newId('adult'), name };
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
      <div style={{ display: 'flex', gap: 'var(--sp-10)', alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 220px', minWidth: 200 }}>
          <StudentSearchAdd students={students} excludeIds={p.participantStudentIds} onPick={s => onPatch({ participantStudentIds: [...p.participantStudentIds, s.id] })}
            onCreated={s => { onStudentCreated(s); onPatch({ participantStudentIds: [...p.participantStudentIds, s.id] }); }} placeholder="학생 이름으로 찾아 넣기" />
        </div>
        <div style={{ flex: '1 1 220px', display: 'flex', gap: 'var(--sp-6)' }}>
          <input value={adult} onChange={e => setAdult(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') addAdult(); }} placeholder="성인 이름 (보호자·교직원 등)" style={inputS} />
          <ActionButton variant="secondary" onClick={addAdult} disabled={!adult.trim()}>성인 추가</ActionButton>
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
      {people.length === 0 && !(p.adultParticipants?.length) && <div style={{ fontSize: 'var(--fs-11)', color: 'var(--text-muted)', textAlign: 'center', padding: 'var(--sp-24) 0' }}>아직 참여자가 없어요. 위에서 학생을 찾아 넣어요.</div>}
    </div>
  );
};
