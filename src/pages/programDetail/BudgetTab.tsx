import React, { useRef, useState } from 'react';
import { S1, S2 } from '../../constants/program';
import type { ProgramRecord, ExpenseRow, BudgetItem } from '../../constants/program';
import ActionButton from '../../components/ui/ActionButton';
import Select from '../../components/ui/Select';
import BudgetCodeGuide from '../../components/program/BudgetCodeGuide';
import { usesExpenseRows, UNCATEGORIZED_LABEL, ymOf, monthOf, setMonthTotal } from '../../lib/programExpense';
import { thLight, tdLight } from './common';

// 예산 탭. 처음엔 월별 보기이고 [지출 내역]을 누르면 건별 표로 바뀌어 거기서 추가·수정·삭제한다.
// 월별 칸에 합계를 바로 적어도 된다: 항목을 정한 지출은 그대로, 차이만 그 달 미분류 지출이 된다(lib/programExpense setMonthTotal).
// 날짜는 '일' 없이 달까지만 고른다. 네트워크는 건별 내역 없이 월별 칸에 금액을 바로 적는다. 프로그램을 바꾸면 key로 다시 월별 보기부터 시작한다.
interface Props {
  draft: ProgramRecord;
  setExp: (month: string, val: string) => void;          // 네트워크: 월 칸 직접 입력
  setExpenses: (rows: ExpenseRow[]) => void;              // 그 외: 건별 내역 (월 합계는 위에서 같이 계산)
  items: BudgetItem[];
  addItem: (label: string) => Promise<BudgetItem | null>;
  budgetNum: number;
  execRate: number;
  balance: number;
  curMonth: string;
  initialView?: 'month' | 'list'; // 예산관리에서 프로그램을 누르고 들어오면 지출 내역부터
  instant?: boolean; // 사업 총괄표(컬러) 왼쪽 칸: 바로 저장이라 저장 안내·예산 사용 팁 버튼을 뺀다
}

const NEW = '__new__';
const chipS: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 14px', border: '1px solid var(--border)', background: 'var(--surface)', borderRadius: 'var(--r-8)', fontSize: 10.5, color: 'var(--text)' };
const cellInput: React.CSSProperties = { width: '100%', border: 'none', outline: 'none', background: 'transparent', fontSize: 11, fontFamily: 'inherit', color: 'var(--text)', padding: '10px 8px', boxSizing: 'border-box', textAlign: 'center' };
const monthCell: React.CSSProperties = { fontSize: 'var(--fs-11)', textAlign: 'center', color: 'var(--text)', padding: 'var(--sp-8) var(--sp-6)' }; // 목록 표 칸과 같은 크기
const won = (n: number) => n ? n.toLocaleString() : '';
const digits = (s: string) => Number(s.replace(/[^0-9]/g, '')) || 0;
const newId = () => `exp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

// 달 고르기: 학년도 3월~다음 해 2월. 값은 'YYYY-MM' (예전에 일까지 적은 지출도 달로 보인다)
export const MonthPicker: React.FC<{ year: string; value: string; onChange: (ym: string) => void; style?: React.CSSProperties }> = ({ year, value, onChange, style }) => (
  <Select variant="sm" value={value.slice(0, 7)} options={[...S1, ...S2].map(m => ({ value: ymOf(year, m), label: `${m}월` }))} onChange={onChange}
    style={{ width: '100%', border: 'none', background: 'transparent', fontSize: 11, ...style }} />
);

// 월 합계 칸: 치는 동안은 글자만 바꾸고, 칸을 벗어나거나 Enter를 누르면 반영한다
// (치는 중에 반영하면 항목 지출보다 작은 숫자에서 칸 값이 튀어서)
export const MonthTotalInput: React.FC<{ value: number; onCommit: (n: number) => void; style: React.CSSProperties }> = ({ value, onCommit, style }) => {
  const [text, setText] = useState<string | null>(null);
  const commit = () => { if (text !== null) { onCommit(digits(text)); setText(null); } };
  return <input value={text ?? (value ? value.toLocaleString() : '')} placeholder="0" title="그 달 합계를 바로 고쳐요. 늘어난 만큼은 미분류 지출이 돼요."
    onChange={e => setText(digits(e.target.value) ? digits(e.target.value).toLocaleString() : '')} onBlur={commit}
    onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { setText(null); e.currentTarget.blur(); } }} style={style} />;
};

// 항목 고르기. 맨 아래 '+ 새 항목'을 고르면 그 자리에 이름 칸이 생기고, Enter(또는 칸 밖 누르기)로 목록에 넣고 고른다
export const ItemPicker: React.FC<{ value: string; items: BudgetItem[]; onChange: (id: string) => void; addItem: Props['addItem']; style?: React.CSSProperties }> = ({ value, items, onChange, addItem, style }) => {
  const [typing, setTyping] = useState<string | null>(null);
  const done = useRef(false); // Enter 뒤 칸이 사라지며 blur가 한 번 더 와도 두 번 넣지 않게
  const commit = async () => {
    if (done.current) return;
    done.current = true;
    const name = typing?.trim();
    setTyping(null);
    if (!name) return;
    const item = await addItem(name);
    if (item) onChange(item.id);
  };
  if (typing !== null) return (
    <input autoFocus value={typing} onChange={e => setTyping(e.target.value)} placeholder="새 항목 이름 + Enter"
      onKeyDown={e => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') { done.current = true; setTyping(null); } }} onBlur={commit}
      // 칸 안에 파란 테두리 상자로: 칸 전체가 하얘지지 않고 '지금 이름을 적는 중'으로 보이게
      style={{ ...cellInput, width: 'calc(100% - 8px)', margin: 4, padding: '6px 8px', textAlign: 'left', background: 'var(--surface)', border: '1px solid var(--primary)', borderRadius: 'var(--r-6)' }} />
  );
  const options = [{ value: '', label: UNCATEGORIZED_LABEL }, ...items.map(i => ({ value: i.id, label: i.label })), { value: NEW, label: '+ 새 항목' }];
  // 지워진 항목을 가리키면 미분류로 보인다
  const shown = options.some(o => o.value === value) ? value : '';
  return <Select variant="sm" value={shown} options={options} onChange={v => { if (v !== NEW) return onChange(v); done.current = false; setTyping(''); }}
    style={{ width: '100%', border: 'none', background: 'transparent', fontSize: 11, ...style }} />;
};

const BudgetTab: React.FC<Props> = ({ draft, setExp, setExpenses, items, addItem, budgetNum, execRate, balance, curMonth, initialView = 'month', instant }) => {
  const rowsMode = usesExpenseRows(draft);
  const [view, setView] = useState<'month' | 'list'>(initialView);
  const rows = draft.expenses ?? [];
  // 입력줄
  const [date, setDate] = useState(() => ymOf(draft.year, new Date().getMonth() + 1));
  const [itemId, setItemId] = useState('');
  const [memo, setMemo] = useState('');
  const [amount, setAmount] = useState(0);
  // 지우기: 단위사업 탭처럼 삭제를 누르면 고르는 칸이 생기고 선택 삭제로 지운다
  const [selectMode, setSelectMode] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const togglePick = (id: string) => setPicked(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id]);
  const endSelect = () => { setSelectMode(false); setPicked([]); };

  const submit = () => {
    if (!date || !amount) return;
    setExpenses([...rows, { id: newId(), date, itemId, memo: memo.trim(), amount }]);
    setMemo(''); setAmount(0);
  };
  const update = (id: string, patch: Partial<ExpenseRow>) => setExpenses(rows.map(r => r.id === id ? { ...r, ...patch } : r));
  const removePicked = () => { setExpenses(rows.filter(r => !picked.includes(r.id))); endSelect(); };

  const sorted = [...rows].sort((a, b) => a.date.localeCompare(b.date));
  const total = rows.reduce((s, r) => s + (r.amount || 0), 0);
  const listMode = rowsMode && view === 'list';

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
        <span style={chipS}>집행률&nbsp;<strong style={{ fontSize: 12, color: 'var(--accent-green)' }}>{budgetNum > 0 ? `${execRate}%` : '-'}</strong></span>
        <span style={chipS}>잔액&nbsp;<strong style={{ fontSize: 12, color: 'var(--primary)' }}>{budgetNum > 0 ? balance.toLocaleString() : '-'}</strong></span>
        {rowsMode && (
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
            {listMode && (selectMode ? (
              <>
                <ActionButton variant="secondary" onClick={endSelect}>취소</ActionButton>
                <ActionButton variant="danger" onClick={removePicked} disabled={picked.length === 0}>선택 삭제{picked.length > 0 ? ` (${picked.length})` : ''}</ActionButton>
              </>
            ) : (
              <>
                <ActionButton variant="primary" onClick={submit} disabled={!date || !amount}>지출 추가</ActionButton>
                <ActionButton variant="secondary" onClick={() => setSelectMode(true)} disabled={rows.length === 0}>삭제</ActionButton>
              </>
            ))}
            {!selectMode && !instant && <BudgetCodeGuide />}
            {!selectMode && <ActionButton variant="secondary" onClick={() => setView(listMode ? 'month' : 'list')}>{listMode ? '월별 보기' : '지출 내역'}</ActionButton>}
          </div>
        )}
      </div>

      {!listMode && [{ label: '1학기', months: S1 }, { label: '2학기', months: S2 }].map(({ label, months }) => (
        <table key={label} style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 6, tableLayout: 'fixed' }}>
          <tbody>
            <tr>
              <td style={{ ...thLight, width: 60 }}>{label}</td>
              {months.map(m => <td key={m} style={thLight}>{m}월</td>)}
            </tr>
            <tr>
              <td style={{ ...tdLight, background: 'var(--surface-2)' }} />
              {months.map(m => (
                <td key={m} style={{ ...tdLight, background: m === curMonth ? 'var(--primary-tint)' : 'var(--surface)' }}>
                  {rowsMode
                    ? <MonthTotalInput value={Number(draft.monthlyExpenses[m]) || 0} onCommit={n => setExpenses(setMonthTotal(draft, m, n).expenses ?? [])}
                        style={{ ...monthCell, width: '100%', border: 'none', background: 'transparent', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
                    : <input value={draft.monthlyExpenses[m] ? Number(draft.monthlyExpenses[m]).toLocaleString() : ''} onChange={e => setExp(m, e.target.value.replace(/[^0-9]/g, ''))}
                        style={{ ...monthCell, width: '100%', border: 'none', background: 'transparent', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} placeholder="0" />}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      ))}

      {!listMode && rowsMode && (
        <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 6 }}>달 칸에 그 달 합계를 바로 적어도 돼요. 항목을 정한 지출은 그대로 두고, 늘어난 만큼은 미분류 지출이 돼요. 항목까지 적으려면 [지출 내역]에서 적어요.</div>
      )}

      {listMode && (
        <>
          {/* 가로 스크롤 상자로 감싸면 날짜 달력이 표 아래에서 잘려서 감싸지 않는다 */}
          <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
            <colgroup>
              {selectMode && <col style={{ width: 34 }} />}
              <col style={{ width: '16%' }} /><col style={{ width: '20%' }} /><col /><col style={{ width: '18%' }} />
            </colgroup>
            <thead>
              <tr>{selectMode && <th style={thLight} />}{['월', '항목', '내용', '금액(원)'].map(h => <th key={h} style={thLight}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {/* 입력줄: 칸을 채우고 지출 추가를 누르면 아래 목록에 들어간다 */}
              {!selectMode && (
                <tr style={{ background: 'var(--primary-tint)' }}>
                  <td style={tdLight}><MonthPicker year={draft.year} value={date} onChange={setDate} /></td>
                  <td style={tdLight}><ItemPicker value={itemId} items={items} onChange={setItemId} addItem={addItem} /></td>
                  <td style={tdLight}><input value={memo} onChange={e => setMemo(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') submit(); }} placeholder="내용 (예: 1회기 외부강사)" style={{ ...cellInput, textAlign: 'left' }} /></td>
                  <td style={tdLight}><input value={won(amount)} onChange={e => setAmount(digits(e.target.value))} onKeyDown={e => { if (e.key === 'Enter') submit(); }} placeholder="0" style={{ ...cellInput, textAlign: 'right' }} /></td>
                </tr>
              )}
              {sorted.length === 0 ? (
                <tr><td colSpan={selectMode ? 5 : 4} style={{ ...tdLight, padding: '28px 0', color: 'var(--text-muted)' }}>등록된 지출이 없습니다</td></tr>
              ) : sorted.map(r => selectMode ? (
                <tr key={r.id} className="row-in" onClick={() => togglePick(r.id)} style={{ cursor: 'pointer' }}>
                  <td style={tdLight}><input type="checkbox" checked={picked.includes(r.id)} onChange={() => togglePick(r.id)} onClick={e => e.stopPropagation()} style={{ accentColor: 'var(--primary)' }} /></td>
                  <td style={{ ...tdLight, padding: '10px 8px' }}>{monthOf(r.date)}월</td>
                  <td style={{ ...tdLight, padding: '10px 8px' }}>{items.find(i => i.id === r.itemId)?.label ?? UNCATEGORIZED_LABEL}</td>
                  <td style={{ ...tdLight, padding: '10px 8px', textAlign: 'left' }}>{r.memo || '-'}</td>
                  <td style={{ ...tdLight, padding: '10px 8px', textAlign: 'right' }}>{won(r.amount)}</td>
                </tr>
              ) : (
                <tr key={r.id} className="row-in">
                  <td style={tdLight}><MonthPicker year={draft.year} value={r.date} onChange={v => update(r.id, { date: v })} /></td>
                  <td style={tdLight}><ItemPicker value={r.itemId} items={items} onChange={v => update(r.id, { itemId: v })} addItem={addItem} /></td>
                  <td style={tdLight}><input value={r.memo} onChange={e => update(r.id, { memo: e.target.value })} style={{ ...cellInput, textAlign: 'left' }} /></td>
                  <td style={tdLight}><input value={won(r.amount)} onChange={e => update(r.id, { amount: digits(e.target.value) })} placeholder="0" style={{ ...cellInput, textAlign: 'right' }} /></td>
                </tr>
              ))}
              {sorted.length > 0 && (
                <tr>
                  <td colSpan={selectMode ? 4 : 3} style={{ ...thLight, fontWeight: 700 }}>합계</td>
                  <td style={{ ...tdLight, padding: '10px 8px', textAlign: 'right', fontWeight: 700 }}>{total.toLocaleString()}</td>
                </tr>
              )}
            </tbody>
          </table>
          <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 10 }}>
            맨 윗줄을 채우고 지출 추가를 누르면 아래에 들어가요. 날짜는 달까지만 골라요. 이미 적은 줄도 칸을 눌러 바로 고칠 수 있어요.{instant ? ' 적으면 바로 저장돼요.' : ' 다 쓰면 오른쪽 저장을 눌러주세요.'}
          </div>
        </>
      )}
    </div>
  );
};

export default BudgetTab;
