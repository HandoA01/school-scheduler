import React, { useEffect, useMemo, useRef, useState } from 'react';
import { auth } from '../firebase';
import { readData, writeData } from '../lib/storage';
import { CATEGORIES, EMPTY_FORM, PROGRAM_CAT_COLOR, S1, S2 } from '../constants/program';
import type { ProgramRecord, ExpenseRow } from '../constants/program';
import PageTitle from '../components/ui/PageTitle';
import SectionCard from '../components/ui/SectionCard';
import StatTile from '../components/ui/StatTile';
import Select from '../components/ui/Select';
import ActionButton from '../components/ui/ActionButton';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import CalendarPicker from '../components/ui/CalendarPicker';
import { thStyle, tdStyle } from '../components/ui/Table';
import { useUnsavedGuard } from '../hooks/useUnsavedGuard';
import { useBudgetItems } from '../hooks/useBudgetItems';
import { withExpenses, monthlyFromExpenses, spentOf, itemTotals, usesExpenseRows, UNCATEGORIZED_LABEL } from '../lib/programExpense';
import { Pill, Bar } from './bright/common';
import { ItemPicker } from './programDetail/BudgetTab';
import ProgramManagePage from './ProgramManagePage';

// 예산관리: 모든 프로그램의 예산·지출을 한 화면에서 보고 고친다. 지출 추가는 프로그램 상세에서만 한다(어느 프로그램인지 헷갈리지 않게).
// 고친 것은 [저장]을 눌러야 파일에 들어간다. 프로그램 줄을 누르면 아래 지출 내역이 그 프로그램 것만 보이고,
// '열기'를 누르면 이 자리에서 상세(지출 내역)를 열고 닫으면 돌아온다.
const MONTHS = [...S1, ...S2];
const CAT_ORDER = CATEGORIES.map(c => c.id);
const toDraft = (p: ProgramRecord) => withExpenses({ ...EMPTY_FORM(), ...p });
const won = (n: number) => n.toLocaleString();
const pctOf = (spent: number, budget: number) => budget > 0 ? Math.round(spent / budget * 100) : null;
const budgetOf = (p: ProgramRecord) => parseFloat(p.budget || '') || 0;
const schoolYear = () => { const d = new Date(); return String(d.getMonth() >= 2 ? d.getFullYear() : d.getFullYear() - 1); };
const toIso = (v: string) => v.replace(/\./g, '-');
const catLabel = (id: string) => CATEGORIES.find(c => c.id === id)?.label ?? '';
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
  const [catId, setCatId] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [pickedId, setPickedId] = useState<string | null>(null); // 지출 내역에 보일 프로그램 (없으면 전체)
  const [manageItems, setManageItems] = useState(false);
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
    .filter(p => p.year === year && (!catId || p.categoryId === catId))
    .sort((a, b) => CAT_ORDER.indexOf(a.categoryId) - CAT_ORDER.indexOf(b.categoryId));
  const dirty = loaded && JSON.stringify(programs) !== JSON.stringify(orig);
  useUnsavedGuard(dirty);

  const patch = (id: string, f: (p: ProgramRecord) => ProgramRecord) => setPrograms(prev => prev.map(p => p.id === id ? f(p) : p));
  const setBudget = (id: string, v: string) => patch(id, p => ({ ...p, budget: v.replace(/[^0-9]/g, '') }));
  const setRow = (progId: string, rowId: string, change: Partial<ExpenseRow>) => patch(progId, p => {
    const rows = (p.expenses ?? []).map(r => r.id === rowId ? { ...r, ...change } : r);
    return { ...p, expenses: rows, monthlyExpenses: monthlyFromExpenses(rows) };
  });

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

  const openProgram = (id: string) => {
    if (dirty) setConfirm({ message: '저장하지 않은 변경사항이 있습니다.\n그래도 프로그램을 열까요?', run: () => { setPrograms(orig); setOpenId(id); } });
    else setOpenId(id);
  };

  if (openId) return (
    <ProgramManagePage key={openId} initialView="detail" initialSelectedId={openId} initialSubTab="budget" initialBudgetView="list"
      onExitDetail={() => { setOpenId(null); load(); }} />
  );

  const totalBudget = shown.reduce((s, p) => s + budgetOf(p), 0);
  const totalSpent = shown.reduce((s, p) => s + spentOf(p), 0);
  const monthSum = (m: string) => shown.reduce((s, p) => s + (parseFloat(p.monthlyExpenses?.[m] || '') || 0), 0);
  const itemRows = itemTotals(shown, items.items);
  const rowsTotal = itemRows.reduce((s, r) => s + r.amount, 0);
  const picked = shown.find(p => p.id === pickedId);
  const expenseRows = (picked ? [picked] : shown).filter(usesExpenseRows)
    .flatMap(p => (p.expenses ?? []).map(r => ({ ...r, prog: p })))
    .sort((a, b) => a.date.localeCompare(b.date));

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
      <PageTitle title="예산관리" breadcrumb={['사업관리', '예산관리']} actions={<>
        <Select variant="sm" value={year} options={years.map(y => ({ value: y, label: `${y}학년도` }))} onChange={v => { setYear(v); setPickedId(null); }} style={{ width: 110 }} />
        <Select variant="sm" value={catId} options={[{ value: '', label: '전체 구분' }, ...CATEGORIES.map(c => ({ value: c.id, label: c.label }))]} onChange={v => { setCatId(v); setPickedId(null); }} style={{ width: 110 }} />
        {savedMsg && <span style={{ fontSize: 'var(--fs-10)', color: 'var(--primary)' }}>저장했어요</span>}
        <ActionButton variant="primary" onClick={save} disabled={!dirty}>저장</ActionButton>
      </>} />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 'var(--sp-12)', marginBottom: 'var(--sp-16)' }}>
        <StatTile cat="program" label="총예산" value={`${won(totalBudget)}원`} />
        <StatTile cat="resource" label="집행액" value={`${won(totalSpent)}원`} />
        <StatTile cat="counsel" label="잔액" value={`${won(totalBudget - totalSpent)}원`} />
        <StatTile cat="caseconf" label="집행률" value={pctOf(totalSpent, totalBudget) === null ? '-' : `${pctOf(totalSpent, totalBudget)}%`} />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-16)' }}>
        <SectionCard title="프로그램별 집행">
          {/* 칸 너비는 비율로: 프로그램 이름 칸만 넓어 가운데가 비지 않게 */}
          <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
            <colgroup>
              <col style={{ width: '9%' }} /><col style={{ width: '21%' }} /><col style={{ width: '13%' }} /><col style={{ width: '12%' }} />
              <col style={{ width: '12%' }} /><col style={{ width: '24%' }} /><col style={{ width: '9%' }} />
            </colgroup>
            <thead><tr>
              <th style={th()}>구분</th><th style={th()}>프로그램</th><th style={th()}>예산(원)</th><th style={th()}>집행액</th>
              <th style={th()}>잔액</th><th style={th()}>집행률</th><th style={th()}>상세</th>
            </tr></thead>
            <tbody>
              {shown.length === 0 ? empty(7, loaded ? '이 학년도에 프로그램이 없습니다' : '불러오는 중...') : shown.map((p, i) => {
                const b = budgetOf(p), s = spentOf(p), span = spanAt(shown, i), on = p.id === pickedId;
                return (
                  <tr key={p.id} onClick={() => setPickedId(on ? null : p.id)} style={{ cursor: 'pointer' }}>
                    {span > 0 && <td rowSpan={span} style={td({ background: 'var(--surface)' })} onClick={e => e.stopPropagation()}><CatPill id={p.categoryId} /></td>}
                    <td style={td({ textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: 600, background: on ? 'var(--primary-tint)' : undefined })} title={p.name}>{p.name}</td>
                    <td style={td({ padding: 0, background: on ? 'var(--primary-tint)' : undefined })} onClick={e => e.stopPropagation()}>
                      <input value={b ? won(b) : ''} placeholder="0" onChange={e => setBudget(p.id, e.target.value)} style={{ ...cellInput, ...num, padding: 'var(--sp-8) var(--sp-6)' }} />
                    </td>
                    <td style={td({ ...num, background: on ? 'var(--primary-tint)' : undefined })}>{won(s)}</td>
                    <td style={td({ ...num, color: b && s > b ? 'var(--danger)' : undefined, background: on ? 'var(--primary-tint)' : undefined })}>{b ? won(b - s) : '-'}</td>
                    <td style={td({ background: on ? 'var(--primary-tint)' : undefined })}><Bar pct={pctOf(s, b)} tint="var(--cat-resource-chart, var(--primary))" /></td>
                    <td style={td({ background: on ? 'var(--primary-tint)' : undefined })}><button onClick={e => { e.stopPropagation(); openProgram(p.id); }} style={linkBtn}>열기 ›</button></td>
                  </tr>
                );
              })}
              {shown.length > 0 && (
                <tr>
                  <td colSpan={2} style={td(bold)}>합계</td>
                  <td style={td({ ...num, ...bold })}>{won(totalBudget)}</td>
                  <td style={td({ ...num, ...bold })}>{won(totalSpent)}</td>
                  <td style={td({ ...num, ...bold })}>{won(totalBudget - totalSpent)}</td>
                  <td style={td()}><Bar pct={pctOf(totalSpent, totalBudget)} tint="var(--cat-resource-chart, var(--primary))" /></td>
                  <td style={td()} />
                </tr>
              )}
            </tbody>
          </table>
          <div style={note}>줄을 누르면 아래 지출 내역에 그 프로그램 것만 보여요. 지출 추가는 '열기'로 프로그램 상세에서 해요.</div>
        </SectionCard>

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 7fr) minmax(300px, 3fr)', gap: 'var(--sp-16)', alignItems: 'start' }}>
          <SectionCard title="월별 집행">
            {/* 칸 너비를 고정해 금액이 들어가도 칸이 늘어나지 않게 */}
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', minWidth: 760, borderCollapse: 'collapse', tableLayout: 'fixed' }}>
                <colgroup>
                  <col style={{ width: '8%' }} /><col style={{ width: '14%' }} />
                  {MONTHS.map(m => <col key={m} style={{ width: '5.5%' }} />)}
                  <col style={{ width: '12%' }} />
                </colgroup>
                <thead><tr>
                  <th style={th()}>구분</th><th style={th()}>프로그램</th>
                  {MONTHS.map(m => <th key={m} style={th({ padding: 'var(--sp-8) var(--sp-2)' })}>{m}월</th>)}
                  <th style={th()}>합계</th>
                </tr></thead>
                <tbody>
                  {shown.length === 0 ? empty(15, '프로그램이 없습니다') : shown.map((p, i) => {
                    const span = spanAt(shown, i);
                    return (
                      <tr key={p.id}>
                        {span > 0 && <td rowSpan={span} style={td({ background: 'var(--surface)' })}><CatPill id={p.categoryId} /></td>}
                        <td style={td({ textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis' })} title={p.name}>{p.name}</td>
                        {MONTHS.map(m => {
                          const v = parseFloat(p.monthlyExpenses?.[m] || '') || 0;
                          return <td key={m} style={td({ ...num, padding: 'var(--sp-8) var(--sp-2)', fontSize: 'var(--fs-10)', overflow: 'hidden', color: v ? undefined : 'var(--text-light)' })}>{v ? won(v) : '-'}</td>;
                        })}
                        <td style={td({ ...num, ...bold, fontSize: 'var(--fs-10)' })}>{won(spentOf(p))}</td>
                      </tr>
                    );
                  })}
                  {shown.length > 0 && (
                    <tr>
                      <td colSpan={2} style={td(bold)}>합계</td>
                      {MONTHS.map(m => <td key={m} style={td({ ...num, ...bold, padding: 'var(--sp-8) var(--sp-2)', fontSize: 'var(--fs-10)', overflow: 'hidden' })}>{monthSum(m) ? won(monthSum(m)) : '-'}</td>)}
                      <td style={td({ ...num, ...bold, fontSize: 'var(--fs-10)' })}>{won(totalSpent)}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </SectionCard>

          <SectionCard title="항목별 합계" action={
            <ActionButton variant="secondary" onClick={() => { setManageItems(v => !v); setRenaming(null); }}>{manageItems ? '합계 보기' : '항목 관리'}</ActionButton>
          }>
            {!manageItems ? (
              <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
                <colgroup><col style={{ width: '30%' }} /><col style={{ width: '14%' }} /><col style={{ width: '24%' }} /><col style={{ width: '32%' }} /></colgroup>
                <thead><tr><th style={th()}>항목</th><th style={th()}>건수</th><th style={th()}>금액</th><th style={th()}>비율</th></tr></thead>
                <tbody>
                  {itemRows.length === 0 ? empty(4, '프로그램 상세 예산 탭에서 지출을 적으면 항목별로 모여요') : itemRows.map(r => (
                    <tr key={r.id || 'none'}>
                      <td style={td({ textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', color: r.id ? undefined : 'var(--text-muted)' })} title={r.label}>{r.label}</td>
                      <td style={td()}>{r.count}</td>
                      <td style={td(num)}>{won(r.amount)}</td>
                      <td style={td()}><Bar pct={rowsTotal ? Math.round(r.amount / rowsTotal * 100) : null} tint="var(--cat-program-chart, var(--primary))" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
                  {items.items.length === 0 ? empty(2, '아직 만든 항목이 없어요') : items.items.map(it => (
                    <tr key={it.id}>
                      <td style={td({ textAlign: 'left', padding: renaming?.id === it.id ? 'var(--sp-4)' : undefined, overflow: 'hidden', textOverflow: 'ellipsis' })}>
                        {renaming?.id === it.id
                          ? <input autoFocus value={renaming.label} onChange={e => setRenaming({ id: it.id, label: e.target.value })} onBlur={commitRename}
                              onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { cancelRename.current = true; setRenaming(null); } }}
                              style={boxInput} />
                          : it.label}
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
              {manageItems ? '이름을 바꾸면 지난 기록도 같이 바뀌어요. 지운 항목으로 적은 지출은 미분류가 돼요.' : '네트워크는 월별로만 적어서 여기에 들어가지 않아요.'}
            </div>
          </SectionCard>
        </div>

        <SectionCard title={picked ? `지출 내역 · ${picked.name}` : '지출 내역'} action={
          picked && <ActionButton variant="secondary" onClick={() => setPickedId(null)}>전체 보기</ActionButton>
        }>
          {/* 가로 스크롤 상자로 감싸면 날짜 달력이 잘려서 감싸지 않는다 */}
          <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
            <colgroup><col style={{ width: '12%' }} /><col style={{ width: '18%' }} /><col style={{ width: '16%' }} /><col /><col style={{ width: '13%' }} /></colgroup>
            <thead><tr>
              <th style={th()}>날짜</th><th style={th()}>프로그램</th><th style={th()}>항목</th><th style={th()}>내용</th><th style={th()}>금액(원)</th>
            </tr></thead>
            <tbody>
              {expenseRows.length === 0 ? empty(5, picked && !usesExpenseRows(picked) ? '네트워크는 월별로만 적어서 건별 내역이 없어요.' : '적은 지출이 없습니다. 지출은 프로그램 상세 예산 탭에서 추가해요.') : expenseRows.map(r => (
                <tr key={r.id}>
                  <td style={td({ padding: 0 })}><CalendarPicker singleDate value={r.date} onChange={v => v && setRow(r.prog.id, r.id, { date: toIso(v) })} style={{ ...cellInput, textAlign: 'center' }} /></td>
                  <td style={td({ overflow: 'hidden', textOverflow: 'ellipsis' })} title={r.prog.name}>{r.prog.name}</td>
                  <td style={td({ padding: 0 })}><ItemPicker value={r.itemId} items={items.items} onChange={v => setRow(r.prog.id, r.id, { itemId: v })} addItem={items.add} /></td>
                  <td style={td({ padding: 0 })}><input value={r.memo} onChange={e => setRow(r.prog.id, r.id, { memo: e.target.value })} style={cellInput} /></td>
                  <td style={td({ padding: 0 })}><input value={r.amount ? won(r.amount) : ''} placeholder="0" onChange={e => setRow(r.prog.id, r.id, { amount: Number(e.target.value.replace(/[^0-9]/g, '')) || 0 })} style={{ ...cellInput, ...num }} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={note}>칸을 눌러 고치고 위의 저장을 눌러주세요. {UNCATEGORIZED_LABEL}은 항목을 고르지 않은 지출이에요.</div>
        </SectionCard>
      </div>

      <ConfirmDialog open={!!confirm} title="예산관리" message={confirm?.message ?? ''}
        onConfirm={() => { confirm?.run(); setConfirm(null); }} onCancel={() => setConfirm(null)} />
    </div>
  );
};

export default BudgetPage;
