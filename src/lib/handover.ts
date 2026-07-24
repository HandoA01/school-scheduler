import { db } from '../firebase';
import {
  collection, addDoc, updateDoc, doc, getDoc, getDocs, query, where,
} from 'firebase/firestore';
import { readData, writeData } from './storage';

// uid로 소유자가 태그되는 로컬 데이터 파일 전체 목록 (인수인계 시 함께 이관됨)
const HANDOVER_FILES = [
  'students.json', 'programs.json', 'councils.json',
  'resources.json', 'counseling.json', 'schedules.json',
];

export type HandoverStatus = 'pending_claim' | 'pending_approval' | 'approved' | 'completed' | 'cancelled';
export type HandoverReason = '퇴사' | '인사이동';

export interface HandoverRecord {
  id: string;
  fromUid: string;
  fromName: string;
  fromSchool: string;
  fromId?: string;
  reason: HandoverReason;
  successorName?: string;
  token: string;
  status: HandoverStatus;
  toUid?: string;
  toName?: string;
  createdAt: string;
  respondedAt?: string;
  approvedAt?: string;
  completedAt?: string;
}

// 이 기기의 로컬 데이터 파일들에서 userId가 fromValue인 항목을 전부 toValue로 바꾼다.
async function reassignUserId(fromValue: string, toValue: string): Promise<void> {
  for (const filename of HANDOVER_FILES) {
    const all = await readData<{ userId?: string }>(filename);
    let changed = false;
    const next = all.map(item => {
      if (item.userId === fromValue) { changed = true; return { ...item, userId: toValue }; }
      return item;
    });
    if (changed) await writeData(filename, next);
  }
}

// 넘기는 사람: 내 uid로 된 로컬 데이터를 아무에게도 안 보이는 임시 토큰으로 즉시 숨기고, 인계 요청을 등록한다.
export async function startHandover(
  fromUid: string, fromName: string, fromSchool: string, fromId: string,
  reason: HandoverReason, successorName?: string,
): Promise<string> {
  const token = `handover_${crypto.randomUUID()}`;
  await reassignUserId(fromUid, token);
  const docRef = await addDoc(collection(db, 'handovers'), {
    fromUid, fromName, fromSchool, fromId, token, reason,
    ...(successorName ? { successorName } : {}),
    status: 'pending_claim' as HandoverStatus,
    createdAt: new Date().toISOString(),
  });
  return docRef.id;
}

// 넘기는 사람: 아직 아무도 받아가지 않은 인계 요청을 취소하고 내 데이터를 되돌린다.
export async function cancelHandover(handoverId: string): Promise<void> {
  const snap = await getDoc(doc(db, 'handovers', handoverId));
  if (!snap.exists()) return;
  const h = snap.data() as HandoverRecord;
  if (h.status !== 'pending_claim') return;
  await reassignUserId(h.token, h.fromUid);
  await updateDoc(doc(db, 'handovers', handoverId), { status: 'cancelled' });
}

// 내가 넘긴(아직 취소/승인 안 된) 인계 요청 조회
export async function getMyPendingHandover(fromUid: string): Promise<HandoverRecord | null> {
  const q = query(collection(db, 'handovers'), where('fromUid', '==', fromUid), where('status', '==', 'pending_claim'));
  const snap = await getDocs(q);
  if (snap.empty) return null;
  const d = snap.docs[0];
  return { id: d.id, ...(d.data() as Omit<HandoverRecord, 'id'>) };
}

// 받는 사람: 같은 학교의 인계 대기 목록 조회
export async function listClaimableHandovers(school: string): Promise<HandoverRecord[]> {
  const q = query(collection(db, 'handovers'), where('status', '==', 'pending_claim'), where('fromSchool', '==', school));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<HandoverRecord, 'id'>) }));
}

// 받는 사람: "인수인계 받기" 클릭 - 실제 데이터는 아직 안 옮기고 어드민 승인 대기 상태로만 전환
export async function claimHandover(handoverId: string, toUid: string, toName: string): Promise<void> {
  await updateDoc(doc(db, 'handovers', handoverId), {
    status: 'pending_approval' as HandoverStatus, toUid, toName,
    respondedAt: new Date().toISOString(),
  });
}

// 어드민 전용: 승인 대기 목록 조회
export async function listPendingApprovals(): Promise<HandoverRecord[]> {
  const q = query(collection(db, 'handovers'), where('status', '==', 'pending_approval'));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<HandoverRecord, 'id'>) }));
}

// 어드민 전용: 아직 아무도 안 받아간 요청 전체 조회 (학교 필터 없음)
export async function listAllPendingClaims(): Promise<HandoverRecord[]> {
  const q = query(collection(db, 'handovers'), where('status', '==', 'pending_claim'));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<HandoverRecord, 'id'>) }));
}

// 어드민 전용: 완료된 인수인계 조회
export async function listCompletedHandovers(): Promise<HandoverRecord[]> {
  const q = query(collection(db, 'handovers'), where('status', '==', 'completed'));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<HandoverRecord, 'id'>) }));
}

// 어드민 전용: 승인 - 실제 데이터 이관은 받는 사람이 다음에 로그인/설정 화면 진입할 때 자동으로 처리됨
export async function approveHandover(handoverId: string): Promise<void> {
  await updateDoc(doc(db, 'handovers', handoverId), { status: 'approved' as HandoverStatus, approvedAt: new Date().toISOString() });
}

// 어드민 전용: 반려 - 다시 받기 대기 상태로 되돌림
export async function rejectHandover(handoverId: string): Promise<void> {
  await updateDoc(doc(db, 'handovers', handoverId), { status: 'pending_claim' as HandoverStatus, toUid: null, toName: null, respondedAt: null });
}

// 받는 사람 로그인 시 호출: 어드민이 승인한(내 uid로 지정된) 인계 건이 있으면
// "지금 이 기기"의 로컬 데이터에 실제로 반영하고 완료 처리한다.
export async function completeApprovedHandovers(toUid: string): Promise<void> {
  const q = query(collection(db, 'handovers'), where('toUid', '==', toUid), where('status', '==', 'approved'));
  const snap = await getDocs(q);
  for (const d of snap.docs) {
    const h = d.data() as HandoverRecord;
    await reassignUserId(h.token, toUid);
    await updateDoc(doc(db, 'handovers', d.id), { status: 'completed' as HandoverStatus, completedAt: new Date().toISOString() });
  }
}
