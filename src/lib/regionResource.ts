import { db } from '../firebase';
import {
  collection, addDoc, updateDoc, deleteDoc, doc, onSnapshot, getDocs, query, where,
} from 'firebase/firestore';
import type { RegionResourceRecord } from '../constants/regionResource';

// 로컬 파일이 아니라 Firestore를 직접 써서, 같은 지역(region) 사용자끼리 실시간으로 공유·공동편집한다.
const RECORDS_COL = 'regionResources';

export function subscribeRegionResources(region: string, cb: (items: RegionResourceRecord[]) => void): () => void {
  const q = query(collection(db, RECORDS_COL), where('region', '==', region));
  return onSnapshot(q, snap => {
    cb(snap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<RegionResourceRecord, 'id'>) })));
  });
}

export async function addRegionResource(record: Omit<RegionResourceRecord, 'id'>): Promise<void> {
  await addDoc(collection(db, RECORDS_COL), record);
}

export async function updateRegionResource(id: string, patch: Partial<RegionResourceRecord>): Promise<void> {
  await updateDoc(doc(db, RECORDS_COL, id), { ...patch });
}

export async function deleteRegionResource(id: string): Promise<void> {
  await deleteDoc(doc(db, RECORDS_COL, id));
}

// 지역 입력 방식이 자유 텍스트 -> 도/시 선택으로 바뀌면서, 예전 지역값으로 저장된 기록들이
// 새 표준 지역값과 안 맞아 같은 지역 동료들과 공유되던 기록이 안 보이게 되는 문제가 있었다.
// 누군가 프로필의 지역을 새 방식으로 저장할 때, 그 예전 지역값으로 달려있던 기록 전체(동료가
// 등록한 것 포함)를 새 지역값으로 옮겨서, 이후 같은 지역을 고르는 사람들과 다시 공유되게 한다.
export async function migrateRegionResources(oldRegion: string, newRegion: string): Promise<void> {
  if (!oldRegion || !newRegion || oldRegion === newRegion) return;
  const q = query(collection(db, RECORDS_COL), where('region', '==', oldRegion));
  const snap = await getDocs(q);
  await Promise.all(snap.docs.map(d => updateDoc(d.ref, { region: newRegion })));
}
