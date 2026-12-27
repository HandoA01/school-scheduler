import React, { useEffect, useMemo, useRef, useState } from 'react';
import { auth } from '../firebase';
import { readData, writeData } from '../lib/storage';
import { CATEGORIES, EMPTY_FORM, S1, S2 } from '../constants/program';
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
import { ItemPicker } from './programDetail/BudgetTab';
import ProgramManagePage from './ProgramManagePage';

// 예산관리: 모든 프로그램의 예산·지출을 한 화면에서 보고 고친다. 지출 추가는 프로그램 상세에서만 한다(어느 프로그램인지 헷갈리지 않게).
// 고친 것은 [저장]을 눌러야 파일에 들어간다. 프로그램을 누르면 이 자리에서 상세(지출 내역)를 열고, 닫으면 돌아온다.
const MONTHS = [...S1, ...S2];
const toDraft = (p: ProgramRecord) => withExpenses({ ...EMPTY_FORM(), ...p });
const won = (n: number) => n.toLocaleString();
const rate = (spent: number, budget: number) => budget > 0 ? `${Math.round(spent / budget * 100)}%` : '-';
const budgetOf = (p: ProgramRecord) => parseFloat(p.budget || '') || 0;
const schoolYear = () => { const d = new Date(); return String(d.getMonth() >= 2 ? d.getFullYear() : d.getFullYear() - 1); };
const toIso = (v: string) => v.replace(/\./g, '-');

const th = (extra?: React.CSSProperties): React.CSSProperties => ({ ...thStyle, ...extra });
const td = (extra?: React.CSSProperties): React.CSSProperties => ({ ...tdStyle, ...extra });
const num: React.CSSProperties = { textAlign: 'right' };
const cellInput: React.CSSProperties = { width: '100%', border: 'none', outline: 'none', background: 'transparent', fontSize: 'var(--fs-11)', fontFamily: 'inherit', color: 'var(--text)', padding: 'var(--sp-4)', boxSizing: 'border-box' };
const linkBtn: React.CSSProperties = { border: 'none', background: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit', fontSize: 'var(--fs-10)', color: 'var(--text-muted)' };

const BudgetPage: React.FC = () => {
  const [orig, setOrig] = useState<ProgramRecord[]>([]);
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [year, setYear] = useState('');
  const [catId, setCatId] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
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

  const shown = programs.filter(p => p.year === year && (!catId || p.categoryId === catId));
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
  const expenseRows = shown.filter(usesExpenseRows)
    .flatMap(p => (p.expenses ?? []).map(r => ({ ...r, prog: p })))
    .sort((a, b) => a.date.localeCompare(b.date));
  const catOf = (id: string) => CATEGORIES.find(c => c.id === id);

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

  return (
    <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%', boxSizing: 'border-box' }}>
      <PageTitle title="예산관리" breadcrumb={['사업관리', '예산관리']} actions={<>
        <Select variant="sm" value={year} options={years.map(y => ({ value: y, label: `${y}학년도` }))} onChange={setYear} style={{ width: 110 }} />
        <Select variant="sm" value={catId} options={[{ value: '', label: '전체 구분' }, ...CATEGORIES.map(c => ({ value: c.id, label: c.label }))]} onChange={setCatId} style={{ width: 110 }} />
        {savedMsg && <span style={{ fontSize: 'var(--fs-10)', color: 'var(--primary)' }}>저장했어요</span>}
        <ActionButton variant="primary" onClick={save} disabled={!dirty}>저장</ActionButton>
      </>} />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 'var(--sp-12)', marginBottom: 'var(--sp-16)' }}>
        <StatTile cat="program" label="총예산" value={`${won(totalBudget)}원`} />
        <StatTile cat="program" label="집행액" value={`${won(totalSpent)}원`} />
        <StatTile cat="program" label="잔액" value={`${won(totalBudget - totalSpent)}원`} />
        <StatTile cat="program" label="집행률" value={rate(totalSpent, totalBudget)} />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-16)' }}>
        <SectionCard title="프로그램별 집행">
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr>
              <th style={th({ width: 80 })}>구분</th><th style={th({ textAlign: 'left' })}>프로그램</th>
              <th style={th({ width: 130 })}>예산(원)</th><th style={th({ width: 120 })}>집행액</th><th style={th({ width: 120 })}>잔액</th>
              <th style={th({ width: 70 })}>집행률</th><th style={th({ width: 80 })}>지출 내역</th>
            </tr></thead>
            <tbody>
              {shown.length === 0 ? (
                <tr><td colSpan={7} style={td({ padding: 'var(--sp-24)', color: 'var(--text-muted)' })}>{loaded ? '이 학년도에 프로그램이 없습니다' : '불러오는 중...'}</td></tr>
              ) : shown.map(p => {
                const cat = catOf(p.categoryId), b = budgetOf(p), s = spentOf(p);
                return (
                  <tr key={p.id}>
                    <td style={td()}>{cat && <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 'var(--r-8)', fontSize: 'var(--fs-9)', fontWeight: 600, background: cat.bg, color: cat.color }}>{cat.label}</span>}</td>
                    <td style={td({ textAlign: 'left' })}><button onClick={() => openProgram(p.id)} style={{ ...linkBtn, fontSize: 'var(--fs-11)', color: 'var(--text)' }}>{p.name}</button></td>
                    <td style={td({ padding: 0 })}><input value={b ? won(b) : ''} placeholder="0" onChange={e => setBudget(p.id, e.target.value)} style={{ ...cellInput, ...num, padding: 'var(--sp-8) var(--sp-6)' }} /></td>
                    <td style={td(num)}>{won(s)}</td>
                    <td style={td({ ...num, color: b && s > b ? 'var(--danger)' : undefined })}>{b ? won(b - s) : '-'}</td>
                    <td style={td()}>{rate(s, b)}</td>
                    <td style={td()}><button onClick={() => openProgram(p.id)} style={linkBtn}>열기 ›</button></td>
                  </tr>
                );
              })}
              {shown.length > 0 && (
                <tr>
                  <td colSpan={2} style={td({ fontWeight: 700 })}>합계</td>
                  <td style={td({ ...num, fontWeight: 700 })}>{won(totalBudget)}</td>
                  <td style={td({ ...num, fontWeight: 700 })}>{won(totalSpent)}</td>
                  <td style={td({ ...num, fontWeight: 700 })}>{won(totalBudget - totalSpent)}</td>
                  <td style={td({ fontWeight: 700 })}>{rate(totalSpent, totalBudget)}</td>
                  <td style={td()} />
                </tr>
              )}
            </tbody>
          </table>
        </SectionCard>

        <SectionCard title="월별 집행">
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr>
                <th style={th({ textAlign: 'left', minWidth: 140 })}>프로그램</th>
                {MONTHS.map(m => <th key={m} style={th()}>{m}월</th>)}
                <th style={th()}>합계</th>
              </tr></thead>
              <tbody>
                {shown.map(p => (
                  <tr key={p.id}>
                    <td style={td({ textAlign: 'left' })}>{p.name}</td>
                    {MONTHS.map(m => { const v = parseFloat(p.monthlyExpenses?.[m] || '') || 0; return <td key={m} style={td({ ...num, color: v ? undefined : 'var(--text-light)' })}>{won(v)}</td>; })}
                    <td style={td({ ...num, fontWeight: 700 })}>{won(spentOf(p))}</td>
                  </tr>
                ))}
                {shown.length > 0 && (
                  <tr>
                    <td style={td({ fontWeight: 700 })}>합계</td>
                    {MONTHS.map(m => <td key={m} style={td({ ...num, fontWeight: 700 })}>{won(monthSum(m))}</td>)}
                    <td style={td({ ...num, fontWeight: 700 })}>{won(totalSpent)}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 2fr) 3fr', gap: 'var(--sp-16)', alignItems: 'start' }}>
          <SectionCard title="항목별 합계">
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr>
                <th style={th({ textAlign: 'left' })}>항목</th><th style={th({ width: 50 })}>건수</th>
                <th style={th({ width: 100 })}>금액</th><th style={th({ width: 56 })}>비율</th><th style={th({ width: 110 })}>관리</th>
              </tr></thead>
              <tbody>
                {itemRows.length === 0 ? (
                  <tr><td colSpan={5} style={td({ padding: 'var(--sp-24)', color: 'var(--text-muted)' })}>프로그램 상세 예산 탭에서 지출을 적으면 항목별로 모여요</td></tr>
                ) : itemRows.map(r => (
                  <tr key={r.id || 'none'}>
                    <td style={td({ textAlign: 'left', padding: renaming?.id === r.id ? 0 : undefined })}>
                      {renaming?.id === r.id
                        ? <input autoFocus value={renaming.label} onChange={e => setRenaming({ id: r.id, label: e.target.value })} onBlur={commitRename}
                            onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { cancelRename.current = true; setRenaming(null); } }}
                            style={{ ...cellInput, border: '1px solid var(--primary)', borderRadius: 'var(--r-6)', background: 'var(--surface)', padding: 'var(--sp-6)' }} />
                        : <span style={{ color: r.id ? undefined : 'var(--text-muted)' }}>{r.label}</span>}
                    </td>
                    <td style={td()}>{r.count}</td>
                    <td style={td(num)}>{won(r.amount)}</td>
                    <td style={td()}>{rowsTotal ? `${Math.round(r.amount / rowsTotal * 100)}%` : '-'}</td>
                    <td style={td()}>
                      {r.id && renaming?.id !== r.id && (
                        <span style={{ display: 'inline-flex', gap: 'var(--sp-8)' }}>
                          <button onClick={() => setRenaming({ id: r.id, label: r.label })} style={linkBtn}>이름 바꾸기</button>
                          <button onClick={() => removeItem(r.id, r.label)} style={{ ...linkBtn, color: 'var(--danger)' }}>삭제</button>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ fontSize: 'var(--fs-9)', color: 'var(--text-muted)', marginTop: 'var(--sp-8)' }}>
              이름을 바꾸면 지난 기록도 같이 바뀌어요. 네트워크는 월별로만 적어서 여기에 들어가지 않아요.
            </div>
          </SectionCard>

          <SectionCard title="지출 내역">
            {/* 가로 스크롤 상자로 감싸면 날짜 달력이 잘려서 감싸지 않는다 */}
            <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
              <colgroup><col style={{ width: 100 }} /><col style={{ width: '22%' }} /><col style={{ width: '18%' }} /><col /><col style={{ width: 100 }} /></colgroup>
              <thead><tr>
                <th style={th()}>날짜</th><th style={th()}>프로그램</th><th style={th()}>항목</th><th style={th()}>내용</th><th style={th()}>금액(원)</th>
              </tr></thead>
              <tbody>
                {expenseRows.length === 0 ? (
                  <tr><td colSpan={5} style={td({ padding: 'var(--sp-24)', color: 'var(--text-muted)' })}>적은 지출이 없습니다. 지출은 프로그램 상세 예산 탭에서 추가해요.</td></tr>
                ) : expenseRows.map(r => (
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
            <div style={{ fontSize: 'var(--fs-9)', color: 'var(--text-muted)', marginTop: 'var(--sp-8)' }}>
              칸을 눌러 고치고 위의 저장을 눌러주세요. {UNCATEGORIZED_LABEL}은 항목을 고르지 않은 지출이에요.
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
