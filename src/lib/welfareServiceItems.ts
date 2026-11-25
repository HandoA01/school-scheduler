import { readData, writeData } from './storage';
import { SERVICE_CATEGORY_OPTIONS, SERVICE_CATEGORY_DESCRIPTIONS } from '../constants/resource';
import type { Student, StudentDetailExtra, WelfareServiceItem } from '../types';

type StoredStudent = Student & { userId: string; detail?: StudentDetailExtra };

// 필요 서비스 현황 페이지에서 추가/삭제하기 전까지 쓰는 기본값
const DEFAULT_ITEMS: { category: string; label: string }[] = [
  { category: '금전지원', label: '장학금' },
  { category: '금전지원', label: '생활비' },
  { category: '금전지원', label: '의료비' },
  { category: '금전지원', label: '교육비' },
  { category: '금전지원', label: '교통비' },
  { category: '물품지원', label: '생활물품' },
  { category: '물품지원', label: '교육물품' },
  { category: '물품지원', label: '의류·신발' },
  { category: '물품지원', label: '교복·체육복' },
  { category: '물품지원', label: '도시락지원' },
  { category: '물품지원', label: '안경' },
  { category: '인적지원', label: '학습멘토링' },
  { category: '인적지원', label: '상담' },
  { category: '인적지원', label: '동행' },
  { category: '인적지원', label: '통역' },
  { category: '프로그램 지원', label: '방과후 돌봄' },
  { category: '프로그램 지원', label: '체험학습' },
  { category: '프로그램 지원', label: '캠프' },
  { category: '프로그램 지원', label: '한국어교실' },
  { category: '프로그램 지원', label: '부모교육' },
];

// 항목명 → 올바른 카테고리 (CATEGORY_MIGRATIONS의 뭉텅이 이전을 항목 단위로 보정)
const ITEM_CATEGORY: Record<string, string> = Object.fromEntries(DEFAULT_ITEMS.map(d => [d.label, d.category]));

const LABEL_MIGRATIONS: Record<string, string> = {
  // 구 라벨 → 신 라벨
  '장학금 및 후원금 지원': '장학금',
  '장학금(후원금) 지원': '장학금',
  '교통비 지원': '교통비',
  '교육비 지원': '교육비',
  '생필품 지원': '생활물품',
  '도시락 지원': '도시락지원',
  '의류·신발 지원': '의류·신발',
  '안경지원': '안경',
  '학용품 지원': '교육물품',
  '교재·교구 지원': '교육물품',
  '학습코칭': '학습멘토링',
  '진로·진학 상담': '상담',
  '개인상담': '상담',
  '부모상담': '상담',
  '가족상담': '상담',
  '집단상담': '상담',
  '방과후 돌봄': '방과후 돌봄',
  '가족문화체험': '체험학습',
  '진로체험': '체험학습',
  '체험비 지원': '체험학습',
  '부모교육': '부모교육',
  '양육코칭': '부모교육',
  '가족관계 향상 프로그램': '부모교육',
  '언어치료': '상담',
  '놀이치료': '상담',
  '미술치료': '상담',
  '전문치료(언어,놀이,미술 등)': '상담',
  '심리검사': '상담',
  '병원진료': '의료비',
  '건강검진': '의료비',
  '예방접종': '의료비',
  '약제비 지원': '의료비',
  '치과진료': '의료비',
  '긴급생활지원': '생활비',
  '문화예술 관람': '체험학습',
  '체육활동': '체험학습',
  '기초학력 지원': '학습멘토링',
};

// 구 카테고리명 → 신 카테고리명 (카테고리 자체가 바뀐 항목의 welfareServiceItem 레코드 이전용)
const CATEGORY_MIGRATIONS: Record<string, string> = {
  '경제,생활지원': '금전지원',
  '교육,학습지원': '인적지원',
  '문화,체험지원': '프로그램 지원',
  '의료,건강지원': '금전지원',
  '심리정서,가족지원': '인적지원',
};

const migrateLabel = (label: string): string => LABEL_MIGRATIONS[label] ?? label;
const migrateCategory = (category: string): string => CATEGORY_MIGRATIONS[category] ?? category;

// 사용자별로 처음 불러올 때 항목이 하나도 없으면 기본값으로 채워둔다 (교사가 직접 추가/삭제하기 전까지의 시작값)
export async function loadWelfareServiceItems(uid: string): Promise<WelfareServiceItem[]> {
  const all = await readData<WelfareServiceItem>('welfareServiceItems.json');
  const mine = all.filter(i => i.userId === uid || i.userId === '');
  if (mine.length > 0) return mine;
  const seeded = DEFAULT_ITEMS.map((d, i) => ({ id: `wsi-seed-${i}`, userId: uid, ...d }));
  await writeData('welfareServiceItems.json', [...all, ...seeded]);
  return seeded;
}

// 로그인 시 1회 실행: 카테고리명·항목명이 바뀐 기존 데이터를 새 체계로 이전한다. 이미 새 체계뿐이면 아무것도 안 바뀐다.
export async function migrateWelfareServiceData(uid: string): Promise<void> {
  // welfareServiceItems.json — 카테고리명 + 라벨 이전
  const items = await readData<WelfareServiceItem>('welfareServiceItems.json');
  const seen = new Set<string>();
  let itemsChanged = false;
  const nextItems: WelfareServiceItem[] = [];
  for (const item of items) {
    const label = migrateLabel(item.label);
    // 항목명으로 올바른 카테고리를 먼저 확인하고, 없으면 카테고리명 이전을 적용
    const category = ITEM_CATEGORY[label] ?? migrateCategory(item.category);
    if (category !== item.category || label !== item.label) itemsChanged = true;
    const key = `${item.userId}::${category}::${label}`;
    if (seen.has(key)) { itemsChanged = true; continue; }
    seen.add(key);
    nextItems.push(category === item.category && label === item.label ? item : { ...item, category, label });
  }
  if (itemsChanged) await writeData('welfareServiceItems.json', nextItems);

  // students.json — 학생의 welfareServices·assessNeededSupport 태그 이전
  const students = await readData<StoredStudent>('students.json');
  let studentsChanged = false;
  const nextStudents = students.map(s => {
    if (s.userId !== uid && s.userId !== '') return s;
    const detail = s.detail;
    if (!detail) return s;
    const migrateTags = (tags: string[]) => Array.from(new Set(tags.map(migrateLabel)));
    const nextWelfareServices = migrateTags(detail.welfareServices ?? []);
    const nextAssessNeeded = migrateTags(detail.assessNeededSupport ?? []);
    const changed =
      JSON.stringify(nextWelfareServices) !== JSON.stringify(detail.welfareServices ?? []) ||
      JSON.stringify(nextAssessNeeded) !== JSON.stringify(detail.assessNeededSupport ?? []);
    if (!changed) return s;
    studentsChanged = true;
    return { ...s, detail: { ...detail, welfareServices: nextWelfareServices, assessNeededSupport: nextAssessNeeded } };
  });
  if (studentsChanged) await writeData('students.json', nextStudents);

  // resources.json — 자원연계 레코드의 serviceCategory·serviceCategories·serviceItems 이전
  type Rec = { userId: string; serviceCategory?: string; serviceCategories?: string[]; serviceItems?: string[] };
  const resources = await readData<Rec>('resources.json');
  let resChanged = false;
  const nextResources = resources.map(r => {
    if (r.userId !== uid && r.userId !== '') return r;
    const sc = r.serviceCategory ? migrateCategory(r.serviceCategory) : r.serviceCategory;
    const scs = r.serviceCategories?.map(migrateCategory);
    const sis = r.serviceItems?.map(migrateLabel);
    if (sc === r.serviceCategory && JSON.stringify(scs) === JSON.stringify(r.serviceCategories) && JSON.stringify(sis) === JSON.stringify(r.serviceItems)) return r;
    resChanged = true;
    return { ...r, serviceCategory: sc, serviceCategories: scs, serviceItems: sis };
  });
  if (resChanged) await writeData('resources.json', nextResources);
}

export async function addWelfareServiceItem(uid: string, category: string, label: string): Promise<WelfareServiceItem[]> {
  const all = await readData<WelfareServiceItem>('welfareServiceItems.json');
  const item: WelfareServiceItem = { id: `wsi-${Date.now()}`, userId: uid, category, label };
  await writeData('welfareServiceItems.json', [...all, item]);
  return all.filter(i => i.userId === uid || i.userId === '').concat(item);
}

export async function removeWelfareServiceItem(uid: string, id: string): Promise<WelfareServiceItem[]> {
  const all = await readData<WelfareServiceItem>('welfareServiceItems.json');
  const next = all.filter(i => i.id !== id);
  await writeData('welfareServiceItems.json', next);
  return next.filter(i => i.userId === uid || i.userId === '');
}

export function groupByCategory(items: WelfareServiceItem[]): { label: string; items: string[]; description?: string }[] {
  return SERVICE_CATEGORY_OPTIONS.map(cat => ({
    label: cat,
    items: items.filter(i => i.category === cat).map(i => i.label),
    description: SERVICE_CATEGORY_DESCRIPTIONS[cat],
  }));
}
