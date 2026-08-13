import { db } from '../firebase';
import {
  collection, addDoc, updateDoc, deleteDoc, doc, onSnapshot, query, where,
} from 'firebase/firestore';
import type { RegionResourceCategory, RegionResourceKind, RegionResourceRecord } from '../constants/regionResource';

// 로컬 파일이 아니라 Firestore를 직접 써서, 같은 지역(region) 사용자끼리 실시간으로 공유·공동편집한다.
const CATEGORIES_COL = 'regionResourceCategories';
const RECORDS_COL = 'regionResources';

export function subscribeRegionCategories(region: string, cb: (items: RegionResourceCategory[]) => void): () => void {
  const q = query(collection(db, CATEGORIES_COL), where('region', '==', region));
  return onSnapshot(q, snap => {
    cb(snap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<RegionResourceCategory, 'id'>) })));
  });
}

export async function addRegionCategory(region: string, label: string, kind: RegionResourceKind): Promise<void> {
  await addDoc(collection(db, CATEGORIES_COL), { region, label, kind, createdAt: new Date().toISOString() });
}

export async function deleteRegionCategory(id: string): Promise<void> {
  await deleteDoc(doc(db, CATEGORIES_COL, id));
}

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
