import { useEffect, useState } from 'react';
import { auth } from '../firebase';
import { readData, writeData } from '../lib/storage';
import type { BudgetItem } from '../constants/program';

// 이 훅을 쓰는 화면(예산관리, 프로그램 상세)이 동시에 떠 있을 수 있어서, 하나가 파일을 바꾸면 모두 다시 읽는다.
// 중복 검사도 화면에 들고 있던 목록이 아니라 파일 기준으로 한다 (다른 화면에서 만든 항목을 또 만들지 않게)
const listeners = new Set<() => void>();
const key = (s: string) => s.replace(/\s+/g, '');
const mine = (all: BudgetItem[]) => all.filter(i => i.userId === auth.currentUser?.uid);
const save = async (all: BudgetItem[]) => { await writeData('budgetItems.json', all); listeners.forEach(f => f()); };

// 로그인한 사용자의 지출 항목. add는 같은 이름(띄어쓰기 무시)이 있으면 그걸 돌려준다
export function useBudgetItems() {
  const [items, setItems] = useState<BudgetItem[]>([]);
  useEffect(() => {
    const reload = () => { if (auth.currentUser) readData<BudgetItem>('budgetItems.json').then(all => setItems(mine(all))); };
    reload();
    listeners.add(reload);
    return () => { listeners.delete(reload); };
  }, []);
  const add = async (label: string): Promise<BudgetItem | null> => {
    const uid = auth.currentUser?.uid;
    const name = label.trim();
    if (!uid || !name) return null;
    const all = await readData<BudgetItem>('budgetItems.json');
    const dup = mine(all).find(i => key(i.label) === key(name));
    if (dup) return dup;
    const item: BudgetItem = { id: `bitem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, userId: uid, label: name };
    await save([...all, item]);
    setItems(prev => prev.some(i => i.id === item.id) ? prev : [...prev, item]); // 다시 읽기 전에도 고른 칸에 바로 보이게
    return item;
  };
  // 이름 바꾸기: 기록은 id로 이어져 있어 지난 기록도 같이 바뀐다. 다른 항목과 이름이 같으면 바꾸지 않고 false
  const rename = async (id: string, label: string): Promise<boolean> => {
    const name = label.trim();
    const all = await readData<BudgetItem>('budgetItems.json');
    if (!name || mine(all).some(i => i.id !== id && key(i.label) === key(name))) return false;
    await save(all.map(i => i.id === id ? { ...i, label: name } : i));
    return true;
  };
  // 지우기: 목록에서만 뺀다. 그 항목을 가리키던 기록은 목록에 없으니 미분류로 보이고 미분류로 센다(itemTotals)
  const remove = async (id: string) => {
    const all = await readData<BudgetItem>('budgetItems.json');
    await save(all.filter(i => i.id !== id));
  };
  return { items, add, rename, remove };
}
