import { useEffect, useState } from 'react';
import { auth } from '../firebase';
import { readData, writeData } from '../lib/storage';
import type { BudgetItem } from '../constants/program';

// 로그인한 사용자의 지출 항목. add는 같은 이름(띄어쓰기 무시)이 있으면 그걸 돌려준다
export function useBudgetItems() {
  const [items, setItems] = useState<BudgetItem[]>([]);
  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    readData<BudgetItem>('budgetItems.json').then(all => setItems(all.filter(i => i.userId === uid)));
  }, []);
  const add = async (label: string): Promise<BudgetItem | null> => {
    const uid = auth.currentUser?.uid;
    const name = label.trim();
    if (!uid || !name) return null;
    const key = (s: string) => s.replace(/\s+/g, '');
    const dup = items.find(i => key(i.label) === key(name));
    if (dup) return dup;
    const item: BudgetItem = { id: `bitem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, userId: uid, label: name };
    const all = await readData<BudgetItem>('budgetItems.json');
    await writeData('budgetItems.json', [...all, item]);
    setItems(prev => [...prev, item]);
    return item;
  };
  // 이름 바꾸기: 기록은 id로 이어져 있어 지난 기록도 같이 바뀐다. 다른 항목과 이름이 같으면 바꾸지 않고 false
  const rename = async (id: string, label: string): Promise<boolean> => {
    const name = label.trim();
    const key = (s: string) => s.replace(/\s+/g, '');
    if (!name || items.some(i => i.id !== id && key(i.label) === key(name))) return false;
    const all = await readData<BudgetItem>('budgetItems.json');
    await writeData('budgetItems.json', all.map(i => i.id === id ? { ...i, label: name } : i));
    setItems(prev => prev.map(i => i.id === id ? { ...i, label: name } : i));
    return true;
  };
  // 지우기: 목록에서만 뺀다. 그 항목을 가리키던 기록은 목록에 없으니 미분류로 보이고 미분류로 센다(itemTotals)
  const remove = async (id: string) => {
    const all = await readData<BudgetItem>('budgetItems.json');
    await writeData('budgetItems.json', all.filter(i => i.id !== id));
    setItems(prev => prev.filter(i => i.id !== id));
  };
  return { items, add, rename, remove };
}
