import type { ResourceRecord } from '../constants/resource';

export interface ResourceStats {
  cash: number;
  goods: number;
  invest: number;
  networkCount: number;
  grandTotal: number;
  totalHeadcount: number;
}

export function computeResourceStats(records: ResourceRecord[]): ResourceStats {
  const sumOf = (catId: string) =>
    records.filter(r => r.categoryId === catId).reduce((s, r) => s + (parseFloat(r.amount) || 0), 0);

  const cash = sumOf('cat-cash');
  const goods = sumOf('cat-goods');
  const invest = sumOf('cat-invest');
  const networkCount = records.filter(r => r.categoryId === 'cat-network').length;
  const totalHeadcount = new Set(records.map(r => r.studentId).filter(Boolean)).size;

  return { cash, goods, invest, networkCount, grandTotal: cash + goods + invest, totalHeadcount };
}
