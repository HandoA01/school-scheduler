import { SERVICE_CATEGORY_OPTIONS, amountValue, serviceCategoriesOf, type ResourceRecord } from '../constants/resource';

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
    records.filter(r => r.categoryId === catId).reduce((s, r) => s + amountValue(r.amount), 0);

  const cash = sumOf('cat-cash');
  const goods = sumOf('cat-goods');
  const invest = sumOf('cat-invest');
  // 인적지원·프로그램 지원은 기관연계 건수로 센다 (현장 확인)
  const networkCount = records.filter(r => ['cat-network', 'cat-human', 'cat-program'].includes(r.categoryId)).length;
  const totalHeadcount = new Set(records.map(r => r.studentId).filter(Boolean)).size;

  return { cash, goods, invest, networkCount, grandTotal: cash + goods + invest, totalHeadcount };
}

// "교내, 교외 서비스 지원 횟수" 표 - 서비스 구분별 건수
export function computeServiceCategoryCounts(records: ResourceRecord[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const cat of SERVICE_CATEGORY_OPTIONS) counts[cat] = 0;
  for (const r of records) {
    for (const c of serviceCategoriesOf(r)) counts[c] = (counts[c] ?? 0) + 1;
  }
  return counts;
}
