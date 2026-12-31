import { db } from '../firebase';
import {
  collection, addDoc, updateDoc, deleteDoc, doc, onSnapshot, getDocs, query, where,
} from 'firebase/firestore';
import { TRASH_RETENTION_MS, type RegionResourceRecord } from '../constants/regionResource';

// 로컬 파일이 아니라 Firestore를 직접 써서, 같은 지역(province+region) 사용자끼리 실시간으로 공유·공동편집한다.
// 데이터는 지역에 귀속된다 - 내가 프로필 지역을 바꿔도 기존 기록은 원래 지역에 그대로 남는다.
const RECORDS_COL = 'regionResources';

// 소프트 삭제된 것까지 전부 넘겨준다. 활성/휴지통 구분은 화면에서 한다(한 지역 기록 수가 적음).
export function subscribeRegionResources(
  province: string, region: string, cb: (items: RegionResourceRecord[]) => void,
): () => void {
  const q = query(
    collection(db, RECORDS_COL),
    where('province', '==', province),
    where('region', '==', region),
  );
  return onSnapshot(q, snap => {
    cb(snap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<RegionResourceRecord, 'id'>) })));
  }, () => cb([])); // 권한이 없으면(프로필 지역이 비었거나 규칙 게시 전) 빈 목록
}

// province 필드가 생기기 전(=region만으로 공유하던 시절) 기록에 opener의 도를 채워 넣어,
// 새 쿼리(province+region)에 다시 잡히게 한다. 예전 풀은 이미 region 하나로 평평했으니 이 값이 곧 그 풀의 도.
// ponytail: 한 region 이름이 여러 도에 걸쳐 쓰였다면 수동 정정 필요. 소규모라 그럴 일 거의 없음.
export async function backfillRegionResourceProvince(region: string, province: string): Promise<void> {
  if (!region || !province) return;
  const snap = await getDocs(query(collection(db, RECORDS_COL), where('region', '==', region)));
  await Promise.all(
    snap.docs.filter(d => !d.data().province).map(d => updateDoc(d.ref, { province })),
  );
}

export async function addRegionResource(record: Omit<RegionResourceRecord, 'id'>): Promise<void> {
  await addDoc(collection(db, RECORDS_COL), record);
}

export async function updateRegionResource(id: string, patch: Partial<RegionResourceRecord>): Promise<void> {
  await updateDoc(doc(db, RECORDS_COL, id), { ...patch });
}

// 1차 삭제: 휴지통으로 이동. 30일 뒤 purgeExpiredRegionResources가 완전 삭제한다.
export async function softDeleteRegionResource(id: string, by: string): Promise<void> {
  await updateDoc(doc(db, RECORDS_COL, id), { deletedAt: new Date().toISOString(), deletedBy: by });
}

export async function restoreRegionResource(id: string): Promise<void> {
  await updateDoc(doc(db, RECORDS_COL, id), { deletedAt: null, deletedBy: null });
}

// 완전 삭제(하드). 빈 행이나 휴지통 만료분에 쓴다.
export async function deleteRegionResource(id: string): Promise<void> {
  await deleteDoc(doc(db, RECORDS_COL, id));
}

// 백엔드 스케줄러가 없어서, 페이지를 여는 사람이 만료된 휴지통 기록을 청소한다.
// ponytail: 아무도 안 열면 안 지워짐. 개인정보가 30일+α 남을 수 있는 정도의 느슨함은 감수.
export async function purgeExpiredRegionResources(records: RegionResourceRecord[]): Promise<void> {
  const cutoff = Date.now() - TRASH_RETENTION_MS;
  const expired = records.filter(r => r.deletedAt && new Date(r.deletedAt).getTime() < cutoff);
  await Promise.all(expired.map(r => deleteRegionResource(r.id)));
}
