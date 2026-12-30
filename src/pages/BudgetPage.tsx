import * as XLSX from 'xlsx';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { auth } from '../firebase';
import { readData, writeData } from '../lib/storage';
import { CATEGORIES, EMPTY_FORM, PROGRAM_CAT_COLOR, S1, S2 } from '../constants/program';
import type { ProgramRecord, ExpenseRow } from '../constants/program';
import PageTitle from '../components/ui/PageTitle';
import SectionCard from '../components/ui/SectionCard';
import Select, { MultiSelect } from '../components/ui/Select';
import ActionButton from '../components/ui/ActionButton';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import RemoveButton from '../components/ui/RemoveButton';
import { thStyle, tdStyle } from '../components/ui/Table';
import { useBudgetItems } from '../hooks/useBudgetItems';
import { withExpenses, monthlyFromExpenses, spentOf, itemTotals, usesExpenseRows, setMonthTotal, ymOf, monthOf, UNCATEGORIZED_LABEL } from '../lib/programExpense';
import { Pill, Bar, GroupTiles, card } from './bright/common';
import { ItemPicker, MonthPicker, MonthTotalInput } from './programDetail/BudgetTab';
import BudgetCodeGuide from '../components/program/BudgetCodeGuide';
import { baseOf, budgetAfter, deltaAt, hasChanges, historyOf, lastRound, lastYearOf, setBase, setRound, valueAt, dropRound } from '../lib/budgetRounds';

// 예산관리: 모든 프로그램의 예산·지출을 한 화면에서 보고 고친다. 지출 추가는 펼친 프로그램 줄 아래 추가 줄에서(어느 프로그램인지 분명하게) 또는 프로그램 상세에서.
// 고친 것은 0.6초 뒤 자동 저장한다. 프로그램 줄을 누르면 바로 아래에 그 프로그램의 지출 줄이 펼쳐지고,
// 날짜는 달까지만 고르고, 월별 집행 칸에 합계를 바로 적으면 차이는 그 달 미분류 지출이 된다.
const MONTHS = [...S1, ...S2];
const CAT_ORDER = CATEGORIES.map(c => c.id);
const toDraft = (p: ProgramRecord) => withExpenses({ ...EMPTY_FORM(), ...p });
const won = (n: number) => n.toLocaleString();
const pctOf = (spent: number, budget: number) => budget > 0 ? Math.round(spent / budget * 100) : null;
const budgetOf = (p: ProgramRecord) => parseFloat(p.budget || '') || 0;
const schoolYear = () => { const d = new Date(); return String(d.getMonth() >= 2 ? d.getFullYear() : d.getFullYear() - 1); };
const signed = (n: number) => n ? `${n > 0 ? '+' : '-'}${Math.abs(n).toLocaleString()}` : '';
const man = (n: number) => n >= 10000 ? `${Math.round(n / 10000).toLocaleString()}만` : n.toLocaleString();
// 집행률 막대 색 = 구분 배지와 같은 색 계열 (컬러 모드 차트 토큰, 기본 모드는 파랑)
const catChart = (id: string) => PROGRAM_CAT_COLOR[id] ? `var(--cat-${PROGRAM_CAT_COLOR[id]}-chart, var(--primary))` : 'var(--primary)';
// 항목별 도넛 색: 컬러 모드 차트색 6개를 돌려 쓰고(기본 모드는 강조색), 미분류는 회색
const ITEM_COLORS = [['counsel', 'accent-blue'], ['program', 'accent-green'], ['resource', 'accent-yellow'], ['homevisit', 'accent-pink'], ['caseconf', 'accent'], ['council', 'primary']]
  .map(([c, d]) => `var(--cat-${c}-chart, var(--${d}))`);
const itemColor = (id: string, i: number) => id ? ITEM_COLORS[i % ITEM_COLORS.length] : 'var(--text-light)';
const donutStops = (rows: { id: string; amount: number }[], total: number) => {
  let at = 0;
  return rows.map((r, i) => { const from = at; at += r.amount / total * 100; return `${itemColor(r.id, i)} ${from}% ${at}%`; }).join(', ');
};
const catLabel =(id: string) => CATEGORIES.find(c => c.id === id)?.label ?? '';
const CatPill: React.FC<{ id: string }> = ({ id }) => catLabel(id) ? <Pill tint={PROGRAM_CAT_COLOR[id] ? { cat: PROGRAM_CAT_COLOR[id] } : { tone: 'neutral' }}>{catLabel(id)}</Pill> : <>-</>;
// 사업 총괄표처럼 같은 구분은 첫 줄에만 구분 칸을 세로로 합친다
const spanAt = (rows: ProgramRecord[], i: number) => {
  if (i > 0 && rows[i - 1].categoryId === rows[i].categoryId) return 0;
  let n = 1;
  while (rows[i + n]?.categoryId === rows[i].categoryId) n++;
  return n;
};

const th = (extra?: React.CSSProperties): React.CSSProperties => ({ ...thStyle, ...extra });
const td = (extra?: React.CSSProperties): React.CSSProperties => ({ ...tdStyle, ...extra });
const num: React.CSSProperties = { textAlign: 'right' };
const bold: React.CSSProperties = { fontWeight: 700 };
const cellInput: React.CSSProperties = { width: '100%', border: 'none', outline: 'none', background: 'transparent', fontSize: 'var(--fs-11)', fontFamily: 'inherit', color: 'var(--text)', padding: 'var(--sp-4)', boxSizing: 'border-box' };
const boxInput: React.CSSProperties = { ...cellInput, border: '1px solid var(--primary)', borderRadius: 'var(--r-6)', background: 'var(--surface)', padding: 'var(--sp-6)' };
const linkBtn: React.CSSProperties = { border: 'none', background: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit', fontSize: 'var(--fs-10)', color: 'var(--text-muted)' };
const note: React.CSSProperties = { fontSize: 'var(--fs-9)', color: 'var(--text-muted)', marginTop: 'var(--sp-8)' };
const empty = (colSpan: number, text: string) => <tr><td colSpan={colSpan} style={td({ padding: 'var(--sp-24)', color: 'var(--text-muted)', whiteSpace: 'normal' })}>{text}</td></tr>;

const BudgetPage: React.FC = () => {
  const [orig, setOrig] = useState<ProgramRecord[]>([]);
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [year, setYear] = useState('');
  const [catIds, setCatIds] = useState<string[]>([]); // 비면 전체 구분
  // 프로그램별 집행 카드 안에서 바꿔 보는 표: 집행 / 월별(표·그래프) / 추경. 버튼은 지금 안 보는 두 개만
  const [tableView, setTableView] = useState<'exec' | 'month' | 'round'>('exec');
  const [addedRound, setAddedRound] = useState(0); // [+]로 만든, 아직 아무것도 안 적은 회차
  const [pickedId, setPickedId] = useState<string | null>(null); // 지출 내역에 보일 프로그램 (없으면 전체)
  const [manageItems, setManageItems] = useState(false);
  const blankRow = (y = year) => ({ memo: '', itemId: '', amount: 0, date: ymOf(y, new Date().getMonth() + 1) });
  const [newRow, setNewRow] = useState(blankRow); // 펼친 프로그램 아래 추가 줄 (한 번에 하나만 펼쳐서 하나면 된다)
  const [monthView, setMonthView] = useState<'heat' | 'bar'>('heat'); // 표(칸 색 농도) / 그래프(막대)
  const [hoverMonth, setHoverMonth] = useState<string | null>(null);
  const [newItem, setNewItem] = useState('');
  const [confirm, setConfirm] = useState<{ message: string; run: () => void } | null>(null);
  const [renaming, setRenaming] = useState<{ id: string; label: string } | null>(null);
  const cancelRename = useRef(false); // Esc로 닫을 때 뒤따라오는 blur가 저장하지 않게
  const [savedMsg, setSavedMsg] = useState(false);
  const items = useBudgetItems();

  const load = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const all = await readData<ProgramRecord>('programs.json');
    const mine = all.filter(p => p.userId === uid || p.userId === '').map(toDraft);
    setOrig(mine); setPrograms(mine); setLoaded(true);
  };
  useEffect(() => { load(); }, []);

  // 학년도: 데이터에 있는 연도. 처음엔 이번 학년도(없으면 가장 최근)
  const years = useMemo(() => [...new Set(programs.map(p => p.year).filter(Boolean))].sort().reverse(), [programs]);
  useEffect(() => {
    if (!year && years.length) setYear(years.includes(schoolYear()) ? schoolYear() : years[0]);
  }, [years, year]);

  const shown = programs
    .filter(p => p.year === year && (!catIds.length || catIds.includes(p.categoryId)))
    .sort((a, b) => CAT_ORDER.indexOf(a.categoryId) - CAT_ORDER.indexOf(b.categoryId));
  const dirty = loaded && JSON.stringify(programs) !== JSON.stringify(orig);

  const patch = (id: string, f: (p: ProgramRecord) => ProgramRecord) => setPrograms(prev => prev.map(p => p.id === id ? f(p) : p));
  const setBudget = (id: string, v: string) => patch(id, p => setBase(p, v));
  const setRow = (progId: string, rowId: string, change: Partial<ExpenseRow>) => patch(progId, p => {
    const rows = (p.expenses ?? []).map(r => r.id === rowId ? { ...r, ...change } : r);
    return { ...p, expenses: rows, monthlyExpenses: monthlyFromExpenses(rows) };
  });
  const addRow = (progId: string) => {
    if (!newRow.amount || !newRow.date) return;
    const row: ExpenseRow = { id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, ...newRow, memo: newRow.memo.trim() };
    patch(progId, p => { const rows = [...(p.expenses ?? []), row]; return { ...p, expenses: rows, monthlyExpenses: monthlyFromExpenses(rows) }; });
    setNewRow(r => ({ ...blankRow(), date: r.date, itemId: r.itemId })); // 영수증 여러 장을 이어 적기 쉽게 달·항목은 남긴다
  };

  // 바뀐 프로그램만 파일에 쓴다 (열어 보기만 한 예전 프로그램까지 건별 내역으로 바꿔 쓰지 않게)
  const save = async () => {
    const changed = new Map(programs.filter(p => JSON.stringify(p) !== JSON.stringify(orig.find(o => o.id === p.id))).map(p => [p.id, p]));
    if (changed.size) {
      const all = await readData<ProgramRecord>('programs.json');
      await writeData('programs.json', all.map(p => changed.get(p.id) ?? p));
    }
    setOrig(programs);
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 1600);
  };
  // 고치면 0.6초 뒤 자동 저장 (오른쪽 위 저장 버튼은 못 보고 지나치기 쉬워서 없앴다).
  // 그 사이에 다른 메뉴로 가면 화면이 닫힐 때 바로 저장한다
  useEffect(() => {
    if (!dirty) return;
    const t = setTimeout(save, 600);
    return () => clearTimeout(t);
  }, [programs]);
  const flush = useRef<() => void>(() => {});
  flush.current = () => { if (dirty) save(); };
  useEffect(() => () => flush.current(), []);

  const removeRow = (progId: string, rowId: string) => patch(progId, p => {
    const rows = (p.expenses ?? []).filter(r => r.id !== rowId);
    return { ...p, expenses: rows, monthlyExpenses: monthlyFromExpenses(rows) };
  });
  // 월별 집행 칸에 합계를 바로 적는다. 네트워크는 건별 내역이 없어 월 합계를 그대로 고친다
  const setMonth = (progId: string, m: string, n: number) => patch(progId, p => usesExpenseRows(p) ? setMonthTotal(p, m, n)
    : { ...p, monthlyExpenses: Object.fromEntries(Object.entries({ ...p.monthlyExpenses, [m]: String(n) }).filter(([, v]) => Number(v))) });

  const totalBudget = shown.reduce((s, p) => s + budgetOf(p), 0);
  const totalSpent = shown.reduce((s, p) => s + spentOf(p), 0);
  const monthSum = (m: string) => shown.reduce((s, p) => s + (parseFloat(p.monthlyExpenses?.[m] || '') || 0), 0);
  // 프로그램 줄을 눌러 펼쳤으면 오른쪽 도넛은 그 프로그램 것만
  const picked = shown.find(p => p.id === pickedId);
  const itemRows = picked ? itemTotals([picked], items.items).filter(r => r.count) : itemTotals(shown, items.items); // 한 프로그램만 볼 땐 안 쓴 항목은 뺀다
  // 추경: 회차는 학년도 전체에서 센다 (구분을 골라도 회차 번호는 같게)
  // 처음엔 1차 추경 칸 하나, [+]를 누르면 2차·3차 칸이 생긴다
  const yearProgs = programs.filter(p => p.year === year);
  const rounds = Math.max(1, lastRound(yearProgs), addedRound);
  const roundList = Array.from({ length: rounds }, (_, i) => i + 1);
  const totalBase = shown.reduce((s, p) => s + baseOf(p), 0);
  // 추경은 프로그램끼리 돈을 옮기는 것이라 회차마다 증감 합이 0이어야 한다 (구분을 골라도 학년도 전체로 센다)
  const netOf = (ps: ProgramRecord[], r: number) => ps.reduce((n, p) => n + deltaAt(p, r), 0);
  const offRounds = roundList.filter(r => netOf(yearProgs, r) !== 0);
  const rowsTotal = itemRows.reduce((s, r) => s + r.amount, 0);
  // 프로그램 줄을 누르면 바로 아래 펼치는 지출 줄. 칸은 위 표에 맞춘다: 프로그램 칸=내용, 예산 칸=항목, 집행액 칸=금액, 잔액 칸=월, 집행률 칸=추가·지우기
  // (컴포넌트로 만들면 칠 때마다 입력칸이 새로 그려져 커서가 빠져서 함수로 그린다)
  const sortedRows = (p: ProgramRecord) => [...(p.expenses ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  const subCount = (p: ProgramRecord) => 1 + Math.max(1, usesExpenseRows(p) ? sortedRows(p).length : 1) + (usesExpenseRows(p) ? 1 : 0);
  // 머리줄만 회색, 지출 줄은 흰 바탕 (둘 다 회색이면 머리와 내용이 구분이 안 된다)
  // 펼친 지출 줄은 옅은 회청색 바탕(아래 흰 프로그램 줄과 구분), 머리줄은 흰 바탕에 작은 흐린 글씨(지출 줄과 구분)
  const sub = (extra?: React.CSSProperties) => td({ background: 'var(--surface-th)', fontSize: 'var(--fs-10)', color: 'var(--text-muted)', ...extra });
  // spans: 지출 줄 5칸(내용·항목·금액·월·×)이 바깥 표에서 몇 칸씩 차지하는지 (월별 표는 칸이 많다)
  const expenseSubRows = (p: ProgramRecord, spans = [1, 1, 1, 1, 1]) => {
    const all = spans.reduce((x, y) => x + y, 0);
    const rows = sortedRows(p);
    const head = (
      <tr key="head" className="row-in">
        {['내용', '항목', '금액(원)', '월', ''].map((h, i) => <td key={i} colSpan={spans[i]} style={sub({ background: 'var(--surface)', fontSize: 'var(--fs-9)', fontWeight: 600, textAlign: 'center', padding: 'var(--sp-4) var(--sp-6)' })}>{h}</td>)}
      </tr>
    );
    if (!usesExpenseRows(p)) return [head, <tr key="none" className="row-in"><td colSpan={all} style={sub()}>네트워크는 월별로만 적어서 건별 내역이 없어요.</td></tr>];
    const onEnter = (e: React.KeyboardEvent) => { if (e.key === 'Enter') addRow(p.id); };
    const add = (extra?: React.CSSProperties) => sub({ background: 'var(--primary-tint)', padding: 0, ...extra });
    // 맨 아래 추가 줄: 칸은 지출 줄과 같고, 금액을 적어야 [추가]가 눌린다. Enter로도 추가
    const addLine = (
      <tr key="add" className="row-in">
        <td colSpan={spans[0]} style={add()}><input value={newRow.memo} placeholder="+ 새 지출 내용" onChange={e => setNewRow(r => ({ ...r, memo: e.target.value }))} onKeyDown={onEnter} style={{ ...cellInput, fontSize: 'var(--fs-10)', textAlign: 'center' }} /></td>
        <td colSpan={spans[1]} style={add()}><ItemPicker value={newRow.itemId} items={items.items} onChange={v => setNewRow(r => ({ ...r, itemId: v }))} addItem={items.add} style={{ textAlign: 'center' }} /></td>
        <td colSpan={spans[2]} style={add()}><input value={newRow.amount ? won(newRow.amount) : ''} placeholder="금액" onChange={e => setNewRow(r => ({ ...r, amount: Number(e.target.value.replace(/[^0-9]/g, '')) || 0 }))} onKeyDown={onEnter} style={{ ...cellInput, ...num, textAlign: 'center', fontSize: 'var(--fs-10)', padding: 'var(--sp-6)' }} /></td>
        <td colSpan={spans[3]} style={add()}><MonthPicker year={p.year} value={newRow.date} onChange={v => setNewRow(r => ({ ...r, date: v }))} style={{ fontSize: 'var(--fs-10)', textAlign: 'center' }} /></td>
        <td colSpan={spans[4]} style={add({ padding: 'var(--sp-4)' })}><ActionButton variant="primary" onClick={() => addRow(p.id)} disabled={!newRow.amount || !newRow.date}>추가</ActionButton></td>
      </tr>
    );
    if (rows.length === 0) return [head, <tr key="none" className="row-in"><td colSpan={all} style={sub()}>적은 지출이 없어요. 아래 줄에 적고 [추가]를 눌러요.</td></tr>, addLine];
    return [head, ...rows.map(r => (
      <tr key={r.id} className="row-in">
        <td colSpan={spans[0]} style={sub({ padding: 0 })}><input value={r.memo} placeholder="내용" onChange={e => setRow(p.id, r.id, { memo: e.target.value })} style={{ ...cellInput, fontSize: 'var(--fs-10)', textAlign: 'center' }} /></td>
        <td colSpan={spans[1]} style={sub({ padding: 0 })}><ItemPicker value={r.itemId} items={items.items} onChange={v => setRow(p.id, r.id, { itemId: v })} addItem={items.add} style={{ textAlign: 'center' }} /></td>
        <td colSpan={spans[2]} style={sub({ padding: 0 })}><input value={r.amount ? won(r.amount) : ''} placeholder="0" onChange={e => setRow(p.id, r.id, { amount: Number(e.target.value.replace(/[^0-9]/g, '')) || 0 })} style={{ ...cellInput, ...num, textAlign: 'center', fontSize: 'var(--fs-10)', padding: 'var(--sp-6)' }} /></td>
        <td colSpan={spans[3]} style={sub({ padding: 0 })}><MonthPicker year={p.year} value={r.date} onChange={v => setRow(p.id, r.id, { date: v })} style={{ fontSize: 'var(--fs-10)', textAlign: 'center' }} /></td>
        <td colSpan={spans[4]} style={sub()}><RemoveButton title="이 지출 지우기" onClick={() => removeRow(p.id, r.id)} style={{ margin: '0 auto' }} /></td>
      </tr>
    )), addLine];
  };

  // A: 칸 배경을 금액에 비례해 구분 색으로 칠한다 (가장 큰 칸 = 45% 농도, 글씨가 묻히지 않게 상한)
  const maxCell = Math.max(1, ...shown.flatMap(p => MONTHS.map(m => parseFloat(p.monthlyExpenses?.[m] || '') || 0)));
  const heat = (catId: string, v: number) => `color-mix(in srgb, ${catChart(catId)} ${Math.round(8 + v / maxCell * 37)}%, transparent)`;
  // B: 달마다 막대 하나, 안은 프로그램별로 쌓는다. 색은 구분 색, 같은 구분 안의 프로그램은 농도를 달리하고 흰 줄로 나눈다.
  // 막대에 마우스를 올리면 그 달에 쓴 프로그램과 금액을 띄운다
  const progShade = (p: ProgramRecord) => {
    const k = shown.filter(q => q.categoryId === p.categoryId).findIndex(q => q.id === p.id) % 4;
    return k ? `color-mix(in srgb, ${catChart(p.categoryId)}, var(--surface) ${k * 20}%)` : catChart(p.categoryId);
  };
  const monthBars = () => {
    const cats = CAT_ORDER.filter(c => shown.some(p => p.categoryId === c));
    const maxMonth = Math.max(1, ...MONTHS.map(monthSum));
    const used = (m: string) => shown.map(p => ({ p, v: parseFloat(p.monthlyExpenses?.[m] || '') || 0 })).filter(x => x.v);
    return (
      <div style={{ paddingTop: 'var(--sp-8)' }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 'var(--sp-8)', height: 220, padding: '0 var(--sp-8)', borderBottom: '1px solid var(--border)' }}>
          {MONTHS.map((m, mi) => (
            <div key={m} style={{ flex: 1, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center', position: 'relative' }}
              onMouseEnter={() => setHoverMonth(m)} onMouseLeave={() => setHoverMonth(null)}>
              <span style={{ fontSize: 'var(--fs-9)', color: 'var(--text-muted)', marginBottom: 'var(--sp-2)' }}>{monthSum(m) ? man(monthSum(m)) : ''}</span>
              <div style={{ width: '60%', maxWidth: 36, height: `${monthSum(m) / maxMonth * 100}%`, display: 'flex', flexDirection: 'column-reverse', borderRadius: 'var(--r-3) var(--r-3) 0 0', overflow: 'hidden', opacity: hoverMonth && hoverMonth !== m ? 0.5 : 1 }}>
                {used(m).map(({ p, v }) => <div key={p.id} style={{ height: `${v / monthSum(m) * 100}%`, background: progShade(p), borderTop: '1px solid var(--surface)', boxSizing: 'border-box' }} />)}
              </div>
              {hoverMonth === m && used(m).length > 0 && (
                <div style={{ position: 'absolute', bottom: '100%', zIndex: 5, ...(mi < 6 ? { left: 0 } : { right: 0 }), minWidth: 200, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--r-8)', boxShadow: 'var(--shadow)', padding: 'var(--sp-8) var(--sp-10)', fontSize: 'var(--fs-10)', pointerEvents: 'none' }}>
                  <div style={{ fontWeight: 700, marginBottom: 'var(--sp-4)', color: 'var(--text)' }}>{m}월 · {won(monthSum(m))}원</div>
                  {[...used(m)].reverse().map(({ p, v }) => (
                    <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-6)', whiteSpace: 'nowrap', lineHeight: 1.7 }}>
                      <span style={{ width: 8, height: 8, borderRadius: 'var(--r-2)', flexShrink: 0, background: progShade(p) }} />
                      <span style={{ color: 'var(--text)' }}>{p.name}</span>
                      <span style={{ marginLeft: 'auto', paddingLeft: 'var(--sp-12)', color: 'var(--text-muted)' }}>{won(v)}원</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 'var(--sp-8)', padding: '0 var(--sp-8)' }}>
          {MONTHS.map(m => <span key={m} style={{ flex: 1, textAlign: 'center', fontSize: 'var(--fs-10)', color: m === nowMonth ? 'var(--primary)' : 'var(--text-muted)', fontWeight: m === nowMonth ? 700 : undefined, paddingTop: 'var(--sp-4)' }}>{m === nowMonth ? '이번 달' : `${m}월`}</span>)}
        </div>
        <div style={{ display: 'flex', gap: 'var(--sp-12)', justifyContent: 'flex-end', fontSize: 'var(--fs-10)', color: 'var(--text-muted)', marginTop: 'var(--sp-6)' }}>
          {cats.map(c => <span key={c} style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-4)' }}><span style={{ width: 8, height: 8, borderRadius: 'var(--r-2)', background: catChart(c) }} />{catLabel(c)}</span>)}
        </div>
      </div>
    );
  };

  // 다음 해 예산 잡을 때 보라고: 작년 같은 프로그램의 최종 예산·사용액 (예산 칸 아래 작은 글씨)
  const lastYearHint = (p: ProgramRecord) => {
    const ly = lastYearOf(p, programs);
    if (!ly) return null;
    return <div style={{ ...num, fontSize: 'var(--fs-8-5)', color: 'var(--text-muted)', padding: '0 var(--sp-6) var(--sp-4)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
      title={`작년: 본예산 ${won(baseOf(ly))} → 최종 ${won(budgetOf(ly))} · 사용 ${won(spentOf(ly))}`}>작년 {man(budgetOf(ly))} · 사용 {man(spentOf(ly))}</div>;
  };

  // 추경 표: 구분 / 프로그램 / 본예산 / 1차 추경 / 2차 추경 … [+]. 회차 칸에는 바뀐 프로그램만 바뀐 뒤 예산을 적는다(비우면 '-' = 그대로)
  const roundTable = () => (
    <>
      <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', minWidth: 420 + rounds * 110, borderCollapse: 'collapse', tableLayout: 'fixed' }}>
        <colgroup>
          <col style={{ width: 90 }} /><col style={{ width: 190 }} /><col style={{ width: 110 }} />
          {roundList.map(r => <col key={r} style={{ width: 110 }} />)}<col style={{ width: 44 }} />
        </colgroup>
        <thead><tr>
          <th style={th()}>구분</th><th style={th()}>프로그램</th><th style={th()}>본예산</th>
          {roundList.map(r => <th key={r} style={th({ color: offRounds.includes(r) ? 'var(--danger)' : undefined })}>
            {r}차 추경
            {/* 아무것도 안 적은 회차는 지울 수 있다 (1차 하나만 남았으면 그대로) */}
            {rounds > 1 && yearProgs.every(p => valueAt(p, r) === undefined) && (
              <button onClick={() => { setPrograms(prev => prev.map(p => p.year === year ? dropRound(p, r) : p)); setAddedRound(rounds - 1); }}
                title={`${r}차 추경 칸 지우기`} style={{ ...linkBtn, marginLeft: 'var(--sp-4)', color: 'var(--text-muted)' }}>×</button>
            )}
          </th>)}
          <th style={th({ padding: 0 })}><button onClick={() => setAddedRound(rounds + 1)} title={`${rounds + 1}차 추경 칸 만들기`} style={{ ...linkBtn, fontSize: 'var(--fs-14)', color: 'var(--primary)', width: '100%', padding: 'var(--sp-6) 0' }}>+</button></th>
        </tr></thead>
        <tbody>
          {shown.length === 0 ? empty(4 + rounds, loaded ? '이 학년도에 프로그램이 없습니다' : '불러오는 중...') : shown.map((p, i) => {
            const span = spanAt(shown, i);
            return (
              <tr key={p.id}>
                {span > 0 && <td rowSpan={span} style={td({ background: 'var(--surface)' })}><CatPill id={p.categoryId} /></td>}
                <td style={td({ textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: 600 })} title={`${p.name}\n${historyOf(p)}`}>{p.name}</td>
                <td style={td({ padding: 0 })}><input value={baseOf(p) ? won(baseOf(p)) : ''} placeholder="0" onChange={e => setBudget(p.id, e.target.value)} style={{ ...cellInput, ...num, padding: 'var(--sp-8) var(--sp-6)' }} /></td>
                {roundList.map(r => {
                  const v = valueAt(p, r), d = deltaAt(p, r);
                  // 늘면 빨강, 줄면 파랑 (바뀐 칸만)
                  return (
                    <td key={r} style={td({ padding: 0, background: 'var(--primary-tint)' })} title={v === undefined ? '바뀌면 바뀐 뒤 예산을 적어요' : `${won(budgetAfter(p, r - 1))} → ${won(v)} (${signed(d) || '0'})`}>
                      <input value={v === undefined ? '' : won(v)} placeholder="-"
                        onChange={e => { const t = e.target.value.replace(/[^0-9]/g, ''); patch(p.id, q => setRound(q, r, t === '' ? null : Number(t))); }}
                        style={{ ...cellInput, ...num, padding: 'var(--sp-8) var(--sp-6)', paddingBottom: d ? 0 : undefined, fontWeight: v === undefined ? undefined : 700, color: d > 0 ? 'var(--danger)' : d < 0 ? 'var(--primary)' : undefined }} />
                      {d !== 0 && <div style={{ ...num, fontSize: 'var(--fs-8-5)', padding: '0 var(--sp-6) var(--sp-4)', color: d > 0 ? 'var(--danger)' : 'var(--primary)' }}>{signed(d)}</div>}
                    </td>
                  );
                })}
                <td style={td()} />
              </tr>
            );
          })}
          {shown.length > 0 && (
            <tr>
              <td colSpan={2} style={td(bold)}>합계</td>
              <td style={td({ ...num, ...bold })}>{won(totalBase)}</td>
              {roundList.map(r => {
                const n = netOf(shown, r);
                return <td key={r} style={td({ ...num, ...bold, color: n ? 'var(--danger)' : undefined })} title="회차마다 늘린 금액과 줄인 금액의 합 (0이어야 해요)">{signed(n) || '0'}</td>;
              })}
              <td style={td()} />
            </tr>
          )}
        </tbody>
      </table>
      </div>
      {offRounds.length > 0 && (
        <div style={{ ...note, color: 'var(--danger)', fontWeight: 600 }}>
          {offRounds.map(r => `${r}차 추경 합계가 ${signed(netOf(yearProgs, r))}원`).join(', ')}이에요. 늘린 만큼 다른 프로그램에서 줄여 합계를 0으로 맞춰 주세요.
        </div>
      )}
      <div style={note}>추경에서 예산이 바뀐 프로그램만 그 회차 칸에 바뀐 뒤 예산을 적어요(비우면 '-' = 그대로). 늘면 빨강, 줄면 파랑이고, 회차마다 합계는 0이어야 해요. [+]를 누르면 다음 회차 칸이 생겨요. 프로그램 이름에 마우스를 올리면 예산이 바뀐 흐름이 보여요.</div>
    </>
  );

  // 월별 보기: 표(칸 색 농도, 칸에 합계 바로 적기) / 그래프(막대)
  const monthContent = () => (
    <>
          {/* 막대그래프 보기에서는 그래프만 (금액은 막대에 마우스를 올리면 보인다) */}
          {monthView === 'bar' ? monthBars() : (
          // 칸 너비를 고정해 금액이 들어가도 칸이 늘어나지 않게
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', minWidth: 760, borderCollapse: 'collapse', tableLayout: 'fixed' }}>
              <colgroup>
                <col style={{ width: '8%' }} /><col style={{ width: '14%' }} />
                {MONTHS.map(m => <col key={m} style={{ width: '5.5%' }} />)}
                <col style={{ width: '12%' }} />
              </colgroup>
              <thead><tr>
                <th style={th()}>구분</th><th style={th()}>프로그램</th>
                {MONTHS.map(m => <th key={m} style={th({ padding: 'var(--sp-8) var(--sp-2)', ...(m === nowMonth ? { color: 'var(--primary)' } : {}) })}>{m}월</th>)}
                <th style={th()}>합계</th>
              </tr></thead>
              <tbody>
                {shown.length === 0 ? empty(15, '프로그램이 없습니다') : shown.map((p, i) => {
                  const on = p.id === pickedId, bg = on ? 'var(--primary-tint)' : undefined;
                  const span = spanAt(shown, i) && shown.slice(i, i + spanAt(shown, i)).reduce((n, q) => n + 1 + (q.id === pickedId ? subCount(q) : 0), 0);
                  return (
                    <React.Fragment key={p.id}>
                    {/* 집행 표처럼 프로그램 이름을 누르면 바로 아래에 지출 목록이 펼쳐진다 */}
                    <tr onClick={() => { setPickedId(on ? null : p.id); setNewRow(blankRow()); }} style={{ cursor: 'pointer' }}>
                      {span > 0 && <td rowSpan={span} style={td({ background: 'var(--surface)' })} onClick={e => e.stopPropagation()}><CatPill id={p.categoryId} /></td>}
                      <td style={td({ textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: 600, background: bg })} title={p.name}>{p.name}</td>
                      {MONTHS.map(m => {
                        const v = parseFloat(p.monthlyExpenses?.[m] || '') || 0;
                        return (
                          <td key={m} onClick={e => e.stopPropagation()} style={td({ padding: 0, background: monthView === 'heat' && v ? heat(p.categoryId, v) : bg })}>
                            <MonthTotalInput value={v} onCommit={n => setMonth(p.id, m, n)}
                              style={{ ...cellInput, textAlign: 'center', padding: 'var(--sp-8) var(--sp-2)', fontSize: 'var(--fs-10)', color: v ? undefined : 'var(--text-light)' }} />
                          </td>
                        );
                      })}
                      <td style={td({ ...bold, fontSize: 'var(--fs-10)', background: bg })}>{won(spentOf(p))}</td>
                    </tr>
                    {on && expenseSubRows(p, [1, 4, 4, 3, 2])}
                    </React.Fragment>
                  );
                })}
                {shown.length > 0 && (
                  <tr>
                    <td colSpan={2} style={td(bold)}>합계</td>
                    {MONTHS.map(m => <td key={m} style={td({ ...bold, padding: 'var(--sp-8) var(--sp-2)', fontSize: 'var(--fs-10)', overflow: 'hidden' })}>{monthSum(m) ? won(monthSum(m)) : '-'}</td>)}
                    <td style={td({ ...bold, fontSize: 'var(--fs-10)' })}>{won(totalSpent)}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          )}
          {monthView === 'heat' && <div style={note}>달 칸에 그 달 합계를 바로 적어도 돼요(늘어난 만큼은 미분류 지출). 프로그램 이름을 누르면 바로 아래에 지출 목록이 펼쳐져요.</div>}
    </>
  );

  // 이번 학년도를 볼 때만 이번 달을 표시한다
  const nowMonth = year === schoolYear() ? String(new Date().getMonth() + 1) : '';

  // 엑셀: 화면의 세 표 + 전체 지출 내역을 시트 하나씩 (지금 고른 학년도·구분 그대로)
  const exportExcel = () => {
    const label = (id: string) => items.items.find(i => i.id === id)?.label ?? UNCATEGORIZED_LABEL;
    const n = (v?: string) => parseFloat(v || '') || 0;
    const wb = XLSX.utils.book_new();
    const add = (rows: (string | number)[][], name: string) => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), name);
    add([
      ['구분', '프로그램', '예산', '집행액', '잔액', '집행률(%)'],
      ...shown.map(p => { const b = budgetOf(p), sp = spentOf(p); return [catLabel(p.categoryId), p.name, b, sp, b - sp, pctOf(sp, b) ?? '']; }),
      ['합계', '', totalBudget, totalSpent, totalBudget - totalSpent, pctOf(totalSpent, totalBudget) ?? ''],
    ], '프로그램별 집행');
    add([
      ['구분', '프로그램', ...MONTHS.map(m => `${m}월`), '합계'],
      ...shown.map(p => [catLabel(p.categoryId), p.name, ...MONTHS.map(m => n(p.monthlyExpenses?.[m])), spentOf(p)]),
      ['합계', '', ...MONTHS.map(monthSum), totalSpent],
    ], '월별 집행');
    add([
      ['항목', '건수', '금액', '비율(%)'],
      ...itemRows.map(r => [r.label, r.count, r.amount, rowsTotal ? Math.round(r.amount / rowsTotal * 100) : '']),
    ], '항목별 합계');
    const allRounds = Array.from({ length: lastRound(shown) }, (_, i) => i + 1);
    if (allRounds.length) add([
      ['구분', '프로그램', '본예산', ...allRounds.map(r => `${r}차 추경`), '최종 예산'],
      ...shown.map(p => [catLabel(p.categoryId), p.name, baseOf(p), ...allRounds.map(r => valueAt(p, r) ?? ''), budgetOf(p)]),
      ['합계(증감)', '', totalBase, ...allRounds.map(r => netOf(shown, r)), totalBudget],
    ], '추경');
    const all = shown.flatMap(p => (p.expenses ?? []).map(r => ({ p, r }))).sort((a, b) => a.r.date.localeCompare(b.r.date));
    add([
      ['월', '구분', '프로그램', '항목', '내용', '금액'],
      ...all.map(({ p, r }) => [`${monthOf(r.date)}월`, catLabel(p.categoryId), p.name, label(r.itemId), r.memo, r.amount]),
      ['합계', '', '', '', '', all.reduce((s, x) => s + (x.r.amount || 0), 0)],
    ], '지출 내역');
    XLSX.writeFile(wb, `${year}학년도_예산관리${catIds.length ? `_${catIds.map(catLabel).join('·')}` : ''}.xlsx`);
  };

  const removeItem = (id: string, label: string) => {
    const count = programs.reduce((s, p) => s + (p.expenses ?? []).filter(r => r.itemId === id).length, 0);
    setConfirm({ message: `'${label}' 항목을 지울까요?${count ? `\n이 항목으로 적은 ${count}건은 미분류가 됩니다.` : ''}`, run: () => items.remove(id) });
  };
  const commitRename = async () => {
    if (!renaming) return;
    if (cancelRename.current) { cancelRename.current = false; return; }
    const r = renaming;
    setRenaming(null);
    await items.rename(r.id, r.label);
  };
  const addItem = async () => { if (newItem.trim()) { await items.add(newItem); setNewItem(''); } };

  return (
    <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%', boxSizing: 'border-box' }}>
      <PageTitle title="예산관리" breadcrumb={['사업관리', '예산관리']} titleAction={<BudgetCodeGuide />} actions={<>
        <Select variant="sm" value={year} options={years.map(y => ({ value: y, label: `${y}학년도` }))} onChange={v => { setYear(v); setPickedId(null); setAddedRound(0); }} style={{ width: 110, alignSelf: 'stretch', fontWeight: 600 }} />
        <MultiSelect variant="sm" values={catIds} allLabel="전체 구분" options={CATEGORIES.map(c => ({ value: c.id, label: c.label }))} onChange={v => { setCatIds(v); setPickedId(null); }} style={{ width: 140, alignSelf: 'stretch', fontWeight: 600 }} />
        <ActionButton variant="primary" onClick={exportExcel} disabled={shown.length === 0}>엑셀저장</ActionButton>
        <span style={{ fontSize: 'var(--fs-10)', color: savedMsg ? 'var(--primary)' : 'var(--text-muted)' }}>{savedMsg ? '저장했어요 ✓' : '고치면 자동으로 저장돼요'}</span>
      </>} />

      {/* 요약 4칸: 협의회 통계(GroupTiles) 모양 — 색 테두리 네모, 위 띠에 이름, 아래 숫자. 칸 하나짜리 묶음이라 칸 이름은 비운다 */}
      <div data-tour="budget-summary" style={{ ...card, padding: 'var(--sp-12) var(--sp-14)', marginBottom: 'var(--sp-16)' }}>
        <GroupTiles groups={([
          ['총예산(원)', 'program', won(totalBudget), lastRound(shown) ? `본예산 ${won(totalBase)} · ${lastRound(shown)}차 추경까지 증감 ${signed(totalBudget - totalBase) || '0'}` : ''],
          ['집행액(원)', 'resource', won(totalSpent), ''],
          ['잔액(원)', 'counsel', won(totalBudget - totalSpent), ''],
          ['집행률', 'caseconf', pctOf(totalSpent, totalBudget) === null ? '-' : `${pctOf(totalSpent, totalBudget)}%`, ''],
        ] as const).map(([title, cat, v, label]) => ({
          title, bg: `var(--cat-${cat}-bg, var(--surface-2))`, fg: `var(--cat-${cat}-fg, var(--text-muted))`, cells: [{ label, value: v }],
        }))} />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-16)' }}>
        {/* 왼쪽: 프로그램별 집행(집행·월별·추경을 바꿔 봄) + 오른쪽 항목별 도넛. 프로그램이 많아도 목록이 한 번만 나오게 */}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 7fr) minmax(300px, 3fr)', gap: 'var(--sp-16)', alignItems: 'start' }}>
          {/* 제목 옆: 월별일 때 [표][그래프], 오른쪽: [월별⇄집행][추경⇄집행] */}
          <SectionCard title="프로그램별 집행" titleAction={tableView === 'month' && (
            <span style={{ display: 'inline-flex', gap: 'var(--sp-4)' }}>
              {([['heat', '표'], ['bar', '그래프']] as const).map(([v, l]) => (
                <ActionButton key={v} variant={monthView === v ? 'primary' : 'secondary'} onClick={() => setMonthView(v)}>{l}</ActionButton>
              ))}
            </span>
          )} action={
            <span style={{ display: 'inline-flex', gap: 'var(--sp-4)' }}>
              <ActionButton variant="secondary" onClick={() => setTableView(tableView === 'month' ? 'exec' : 'month')}>{tableView === 'month' ? '집행' : '월별'}</ActionButton>
              <ActionButton variant="secondary" onClick={() => setTableView(tableView === 'round' ? 'exec' : 'round')}>{tableView === 'round' ? '집행' : '추경'}</ActionButton>
            </span>
          }>
            {tableView === 'round' ? roundTable() : tableView === 'month' ? monthContent() : <>
            {/* 칸 너비는 비율로: 프로그램 이름 칸만 넓어 가운데가 비지 않게 */}
            <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
              <colgroup>
                <col style={{ width: '10%' }} /><col style={{ width: '24%' }} /><col style={{ width: '15%' }} /><col style={{ width: '14%' }} />
                <col style={{ width: '14%' }} /><col style={{ width: '23%' }} />
              </colgroup>
              <thead><tr>
                <th style={th()}>구분</th><th style={th()}>프로그램</th><th style={th()}>예산(원)</th><th style={th()}>집행액</th>
                <th style={th()}>잔액</th><th style={th()}>집행률</th>
              </tr></thead>
              <tbody>
                {shown.length === 0 ? empty(6, loaded ? '이 학년도에 프로그램이 없습니다' : '불러오는 중...') : shown.map((p, i) => {
                  const b = budgetOf(p), s = spentOf(p), on = p.id === pickedId;
                  // 구분 칸은 같은 구분 프로그램 줄 + 펼친 지출 줄까지 세로로 합친다
                  const span = spanAt(shown, i) && shown.slice(i, i + spanAt(shown, i)).reduce((n, q) => n + 1 + (q.id === pickedId ? subCount(q) : 0), 0);
                  const bg = on ? 'var(--primary-tint)' : undefined;
                  return (
                    <React.Fragment key={p.id}>
                      <tr onClick={() => { setPickedId(on ? null : p.id); setNewRow(blankRow()); }} style={{ cursor: 'pointer' }}>
                        {span > 0 && <td rowSpan={span} style={td({ background: 'var(--surface)' })} onClick={e => e.stopPropagation()}><CatPill id={p.categoryId} /></td>}
                        <td style={td({ textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: 600, background: bg })} title={p.name}>{p.name}</td>
                        <td style={td({ padding: 0, background: bg })} onClick={e => e.stopPropagation()}>
                          {hasChanges(p)
                            ? <div style={{ ...num, padding: 'var(--sp-8) var(--sp-6)', fontSize: 'var(--fs-11)' }} title={`${historyOf(p)} (고치기는 [추경]에서)`}>{won(b)}</div>
                            : <input value={b ? won(b) : ''} placeholder="0" onChange={e => setBudget(p.id, e.target.value)} style={{ ...cellInput, ...num, padding: 'var(--sp-8) var(--sp-6)' }} />}
                          {lastYearHint(p)}
                        </td>
                        <td style={td({ ...num, background: bg })}>{won(s)}</td>
                        <td style={td({ ...num, color: b && s > b ? 'var(--danger)' : undefined, fontWeight: b && s > b ? 700 : undefined, background: bg })}>{!b ? '-' : s > b ? `초과 ${won(s - b)}` : won(b - s)}</td>
                        <td style={td({ background: bg })}><Bar pct={pctOf(s, b)} tint={catChart(p.categoryId)} /></td>
                      </tr>
                      {on && expenseSubRows(p)}
                    </React.Fragment>
                  );
                })}
                {shown.length > 0 && (
                  <tr>
                    <td colSpan={2} style={td(bold)}>합계</td>
                    <td style={td({ ...num, ...bold })}>{won(totalBudget)}</td>
                    <td style={td({ ...num, ...bold })}>{won(totalSpent)}</td>
                    <td style={td({ ...num, ...bold })}>{won(totalBudget - totalSpent)}</td>
                    <td style={td()}><Bar pct={pctOf(totalSpent, totalBudget)} tint="var(--text-muted)" /></td>
                  </tr>
                )}
              </tbody>
            </table>
            <div style={note}>줄을 누르면 바로 아래에 그 프로그램의 지출이 펼쳐지고, 오른쪽 항목별 합계도 그 프로그램 것만 보여요. 칸을 눌러 고치거나 맨 아래 줄에 적고 [추가]를 누르면 바로 저장돼요. 줄 끝 ×로 지워요. 날짜는 달까지만 골라요. 추경이 있는 프로그램 예산은 [추경]에서 고쳐요.</div>
            </>}
          </SectionCard>
          <SectionCard title="항목별 합계" action={
            <span style={{ display: 'inline-flex', gap: 'var(--sp-4)' }}>
              <ActionButton variant="secondary" onClick={() => { setManageItems(v => !v); setRenaming(null); }}>{manageItems ? '합계 보기' : '항목 관리'}</ActionButton>
            </span>
          }>
            {!manageItems ? (
              // 학생 상세 '지원이력 통계'처럼 도넛 + 오른쪽 범례. 항목이 많아져도 범례 줄만 늘어난다
              itemRows.length === 0 ? <div style={{ ...note, padding: 'var(--sp-16) 0', textAlign: 'center' }}>프로그램 상세 예산 탭에서 지출을 적으면 항목별로 모여요</div> : (
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--sp-14)' }}>
                  <div style={{ width: 96, height: 96, clipPath: 'circle(50%)', flexShrink: 0, background: rowsTotal ? `conic-gradient(${donutStops(itemRows, rowsTotal)})` : 'var(--surface-2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <div style={{ width: 64, height: 64, clipPath: 'circle(50%)', background: 'var(--surface)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                      <span style={{ fontSize: 'var(--fs-9)', color: 'var(--text-muted)' }}>총 지출</span>
                      <span style={{ fontSize: 'var(--fs-11)', fontWeight: 800, color: 'var(--text)' }}>{rowsTotal >= 10000 ? `${Math.round(rowsTotal / 10000).toLocaleString()}만` : won(rowsTotal)}</span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-6)', fontSize: 'var(--fs-11)', flex: 1, minWidth: 0 }}>
                    {itemRows.map((r, i) => (
                      <div key={r.id || 'none'} style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-6)' }}>
                        <span style={{ width: 8, height: 8, borderRadius: 'var(--r-2)', flexShrink: 0, background: itemColor(r.id, i) }} />
                        <span style={{ color: r.id ? 'var(--text)' : 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.label}>{r.label}</span>
                        <span style={{ marginLeft: 'auto', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                          {r.count}건 · {won(r.amount)}원{rowsTotal ? ` (${Math.round(r.amount / rowsTotal * 100)}%)` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
                <colgroup><col /><col style={{ width: 130 }} /></colgroup>
                <thead><tr><th style={th()}>항목</th><th style={th()}>관리</th></tr></thead>
                <tbody>
                  <tr style={{ background: 'var(--primary-tint)' }}>
                    <td style={td({ padding: 'var(--sp-4)' })}>
                      <input value={newItem} onChange={e => setNewItem(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') addItem(); }} placeholder="새 항목 이름 (예: 강사비)" style={{ ...boxInput, borderColor: 'var(--border)' }} />
                    </td>
                    <td style={td()}><ActionButton variant="primary" onClick={addItem} disabled={!newItem.trim()}>추가</ActionButton></td>
                  </tr>
                  {items.items.length === 0 ? empty(2, '아직 만든 항목이 없어요') : items.items.map((it, idx) => (
                    <tr key={it.id} className="row-in">
                      <td style={td({ textAlign: 'left', padding: renaming?.id === it.id ? 'var(--sp-4)' : undefined, overflow: 'hidden', textOverflow: 'ellipsis' })}>
                        {renaming?.id === it.id
                          ? <input autoFocus value={renaming.label} onChange={e => setRenaming({ id: it.id, label: e.target.value })} onBlur={commitRename}
                              onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { cancelRename.current = true; setRenaming(null); } }}
                              style={boxInput} />
                          : <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-6)' }}><span style={{ width: 8, height: 8, borderRadius: 'var(--r-2)', flexShrink: 0, background: itemColor(it.id, idx) }} />{it.label}</span>}
                      </td>
                      <td style={td()}>
                        {renaming?.id !== it.id && (
                          <span style={{ display: 'inline-flex', gap: 'var(--sp-8)' }}>
                            <button onClick={() => setRenaming({ id: it.id, label: it.label })} style={linkBtn}>이름 바꾸기</button>
                            <button onClick={() => removeItem(it.id, it.label)} style={{ ...linkBtn, color: 'var(--danger)' }}>삭제</button>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <div style={note}>
              {manageItems ? '이름을 바꾸면 지난 기록도 같이 바뀌어요. 지운 항목으로 적은 지출은 미분류가 돼요.' : picked ? <><b style={{ color: 'var(--primary)' }}>{picked.name}</b>만 보는 중이에요. 왼쪽 줄을 한 번 더 누르면 전체가 보여요.</> : '네트워크는 월별로만 적어서 여기에 들어가지 않아요. 왼쪽 프로그램 줄을 누르면 그 프로그램 것만 보여요.'}
            </div>
          </SectionCard>
        </div>

      </div>

      <ConfirmDialog open={!!confirm} title="예산관리" message={confirm?.message ?? ''}
        onConfirm={() => { confirm?.run(); setConfirm(null); }} onCancel={() => setConfirm(null)} />
    </div>
  );
};

export default BudgetPage;
