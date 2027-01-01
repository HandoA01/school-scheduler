import { SERVICE_CATEGORY_OPTIONS, amountValue, serviceCategoriesOf, mainCategoryOf, type ResourceRecord } from '../constants/resource';

export interface ResourceStats {
  /** 구분(서비스 구분 5종)별 금액. 탈락은 빼고, 여러 구분이면 첫 구분에 넣는다 */
  amountByCat: Record<string, number>;
  grandTotal: number;
  totalHeadcount: number;
}

export function computeResourceStats(records: ResourceRecord[]): ResourceStats {
  const amountByCat: Record<string, number> = {};
  for (const cat of SERVICE_CATEGORY_OPTIONS) amountByCat[cat] = 0;
  for (const r of records) {
    if (r.linked === '탈락') continue;
    const c = mainCategoryOf(r);
    amountByCat[c] = (amountByCat[c] ?? 0) + amountValue(r.amount);
  }
  const grandTotal = Object.values(amountByCat).reduce((a, b) => a + b, 0);
  const totalHeadcount = new Set(records.map(r => r.studentId).filter(Boolean)).size;
  return { amountByCat, grandTotal, totalHeadcount };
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
