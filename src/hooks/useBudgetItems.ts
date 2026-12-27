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
  return { items, add };
}
