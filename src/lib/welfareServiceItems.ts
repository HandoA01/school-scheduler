import { readData, writeData } from './storage';
import { SERVICE_CATEGORY_OPTIONS } from '../constants/resource';
import type { WelfareServiceItem } from '../types';

// 필요 서비스 현황 페이지에서 추가/삭제하기 전까지 쓰는 기본값 - 기존에 고정 목록이던 것을 그대로 시드로 사용
const DEFAULT_ITEMS: { category: string; label: string }[] = [
  { category: '경제,생활지원', label: '장학금 및 후원금 지원' },
  { category: '경제,생활지원', label: '긴급생활지원' },
  { category: '경제,생활지원', label: '교통비 지원' },
  { category: '경제,생활지원', label: '생필품 지원' },
  { category: '경제,생활지원', label: '도시락지원' },
  { category: '경제,생활지원', label: '의류·신발 지원' },
  { category: '의료,건강지원', label: '병원진료' },
  { category: '의료,건강지원', label: '건강검진' },
  { category: '의료,건강지원', label: '예방접종' },
  { category: '의료,건강지원', label: '약제비 지원' },
  { category: '의료,건강지원', label: '치과진료' },
  { category: '의료,건강지원', label: '안경지원' },
  { category: '교육,학습지원', label: '기초학력 지원' },
  { category: '교육,학습지원', label: '학습멘토링' },
  { category: '교육,학습지원', label: '학습코칭' },
  { category: '교육,학습지원', label: '방과후 돌봄' },
  { category: '교육,학습지원', label: '교재·교구 지원' },
  { category: '교육,학습지원', label: '학용품 지원' },
  { category: '교육,학습지원', label: '진로·진학 상담' },
  { category: '교육,학습지원', label: '교육비 지원' },
  { category: '심리정서,가족지원', label: '개인상담' },
  { category: '심리정서,가족지원', label: '집단상담' },
  { category: '심리정서,가족지원', label: '심리검사' },
  { category: '심리정서,가족지원', label: '언어치료' },
  { category: '심리정서,가족지원', label: '놀이치료' },
  { category: '심리정서,가족지원', label: '미술치료' },
  { category: '심리정서,가족지원', label: '부모상담' },
  { category: '심리정서,가족지원', label: '부모교육' },
  { category: '심리정서,가족지원', label: '가족상담' },
  { category: '심리정서,가족지원', label: '양육코칭' },
  { category: '심리정서,가족지원', label: '가족관계 향상 프로그램' },
  { category: '문화,체험지원', label: '문화예술 관람' },
  { category: '문화,체험지원', label: '체험학습' },
  { category: '문화,체험지원', label: '진로체험' },
  { category: '문화,체험지원', label: '체육활동' },
  { category: '문화,체험지원', label: '캠프' },
  { category: '문화,체험지원', label: '가족문화체험' },
  { category: '문화,체험지원', label: '체험비 지원' },
];

// 사용자별로 처음 불러올 때 항목이 하나도 없으면 기본값으로 채워둔다 (교사가 직접 추가/삭제하기 전까지의 시작값)
export async function loadWelfareServiceItems(uid: string): Promise<WelfareServiceItem[]> {
  const all = await readData<WelfareServiceItem>('welfareServiceItems.json');
  const mine = all.filter(i => i.userId === uid || i.userId === '');
  if (mine.length > 0) return mine;
  const seeded = DEFAULT_ITEMS.map((d, i) => ({ id: `wsi-seed-${i}`, userId: uid, ...d }));
  await writeData('welfareServiceItems.json', [...all, ...seeded]);
  return seeded;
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
