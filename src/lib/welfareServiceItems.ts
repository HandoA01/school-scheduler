import { readData, writeData } from './storage';
import { SERVICE_CATEGORY_OPTIONS } from '../constants/resource';
import type { Student, StudentDetailExtra, WelfareServiceItem } from '../types';

type StoredStudent = Student & { userId: string; detail?: StudentDetailExtra };

// 필요 서비스 현황 페이지에서 추가/삭제하기 전까지 쓰는 기본값 - 기존에 고정 목록이던 것을 그대로 시드로 사용
const DEFAULT_ITEMS: { category: string; label: string }[] = [
  { category: '경제,생활지원', label: '장학금(후원금) 지원' },
  { category: '경제,생활지원', label: '긴급생활지원' },
  { category: '경제,생활지원', label: '교통비 지원' },
  { category: '경제,생활지원', label: '생필품 지원' },
  { category: '경제,생활지원', label: '도시락 지원' },
  { category: '경제,생활지원', label: '의류·신발 지원' },
  { category: '교육,학습지원', label: '기초학력 지원' },
  { category: '교육,학습지원', label: '학습멘토링' },
  { category: '교육,학습지원', label: '학습코칭' },
  { category: '교육,학습지원', label: '방과후 돌봄' },
  { category: '교육,학습지원', label: '교재·교구 지원' },
  { category: '교육,학습지원', label: '학용품 지원' },
  { category: '교육,학습지원', label: '진로·진학 상담' },
  { category: '교육,학습지원', label: '교육비 지원' },
  { category: '문화,체험지원', label: '문화예술 관람' },
  { category: '문화,체험지원', label: '체험학습' },
  { category: '문화,체험지원', label: '진로체험' },
  { category: '문화,체험지원', label: '체육활동' },
  { category: '문화,체험지원', label: '캠프' },
  { category: '문화,체험지원', label: '가족문화체험' },
  { category: '문화,체험지원', label: '체험비 지원' },
  { category: '의료,건강지원', label: '병원진료' },
  { category: '의료,건강지원', label: '건강검진' },
  { category: '의료,건강지원', label: '예방접종' },
  { category: '의료,건강지원', label: '약제비 지원' },
  { category: '의료,건강지원', label: '치과진료' },
  { category: '의료,건강지원', label: '안경지원' },
  { category: '심리정서,가족지원', label: '개인상담' },
  { category: '심리정서,가족지원', label: '집단상담' },
  { category: '심리정서,가족지원', label: '심리검사' },
  { category: '심리정서,가족지원', label: '전문치료(언어,놀이,미술 등)' },
  { category: '심리정서,가족지원', label: '부모상담' },
  { category: '심리정서,가족지원', label: '부모교육' },
  { category: '심리정서,가족지원', label: '가족상담' },
  { category: '심리정서,가족지원', label: '양육코칭' },
  { category: '심리정서,가족지원', label: '가족관계 향상 프로그램' },
];

// 항목 이름이 바뀌거나 통합되면서 이전 라벨로 저장된 기존 데이터를 새 라벨로 옮겨야 하는 목록.
// key: 예전 라벨, value: 새 라벨 (여러 개가 하나로 합쳐질 수 있음 - 예: 언어/놀이/미술치료 -> 전문치료)
const LABEL_MIGRATIONS: Record<string, string> = {
  '장학금 및 후원금 지원': '장학금(후원금) 지원',
  '도시락지원': '도시락 지원',
  '언어치료': '전문치료(언어,놀이,미술 등)',
  '놀이치료': '전문치료(언어,놀이,미술 등)',
  '미술치료': '전문치료(언어,놀이,미술 등)',
};

const migrateLabel = (label: string): string => LABEL_MIGRATIONS[label] ?? label;

// 사용자별로 처음 불러올 때 항목이 하나도 없으면 기본값으로 채워둔다 (교사가 직접 추가/삭제하기 전까지의 시작값)
export async function loadWelfareServiceItems(uid: string): Promise<WelfareServiceItem[]> {
  const all = await readData<WelfareServiceItem>('welfareServiceItems.json');
  const mine = all.filter(i => i.userId === uid || i.userId === '');
  if (mine.length > 0) return mine;
  const seeded = DEFAULT_ITEMS.map((d, i) => ({ id: `wsi-seed-${i}`, userId: uid, ...d }));
  await writeData('welfareServiceItems.json', [...all, ...seeded]);
  return seeded;
}

// 로그인 시 1회 실행: 항목명이 바뀌거나(장학금·도시락) 통합된(전문치료) 예전 라벨로
// 저장된 기존 데이터를 새 라벨로 옮긴다. 이미 새 라벨뿐이면 아무것도 바뀌지 않아 매번 실행해도 안전하다.
export async function migrateWelfareServiceData(uid: string): Promise<void> {
  const items = await readData<WelfareServiceItem>('welfareServiceItems.json');
  const seen = new Set<string>();
  let itemsChanged = false;
  const nextItems: WelfareServiceItem[] = [];
  for (const item of items) {
    const label = migrateLabel(item.label);
    if (label !== item.label) itemsChanged = true;
    const key = `${item.userId}::${item.category}::${label}`;
    if (seen.has(key)) { itemsChanged = true; continue; } // 통합으로 인한 중복 항목은 버림
    seen.add(key);
    nextItems.push(label === item.label ? item : { ...item, label });
  }
  if (itemsChanged) await writeData('welfareServiceItems.json', nextItems);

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
      nextWelfareServices.length !== (detail.welfareServices ?? []).length ||
      nextWelfareServices.some((v, i) => v !== detail.welfareServices?.[i]) ||
      nextAssessNeeded.length !== (detail.assessNeededSupport ?? []).length ||
      nextAssessNeeded.some((v, i) => v !== detail.assessNeededSupport?.[i]);
    if (!changed) return s;
    studentsChanged = true;
    return { ...s, detail: { ...detail, welfareServices: nextWelfareServices, assessNeededSupport: nextAssessNeeded } };
  });
  if (studentsChanged) await writeData('students.json', nextStudents);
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

export function groupByCategory(items: WelfareServiceItem[]): { label: string; items: string[] }[] {
  return SERVICE_CATEGORY_OPTIONS.map(cat => ({
    label: cat,
    items: items.filter(i => i.category === cat).map(i => i.label),
  }));
}
