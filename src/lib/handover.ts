import { db } from '../firebase';
import {
  collection, addDoc, updateDoc, doc, getDoc, getDocs, query, where,
} from 'firebase/firestore';
import { readData, writeData } from './storage';
import { isSeedId, type ProgramRecord } from '../constants/program';

// uid로 소유자가 태그되는 로컬 데이터 파일 전체 목록 (인수인계 시 함께 이관됨)
const HANDOVER_FILES = [
  'students.json', 'programs.json', 'councils.json',
  'resources.json', 'counseling.json', 'schedules.json', 'budgetItems.json',
  'homeVisit.json', 'caseconference.json', 'processlog.json', 'monitoring.json',
  'councilSubCategories.json', 'personalInstitutions.json', 'institutionContacts.json', 'institutionFavorites.json',
  'reportNotes.json',
  'officeActivities.json', 'officeSettings.json', 'officeMonthly.json', // 교육청 계정
];
// 사람마다 한 벌씩 두는 설정: 받는 쪽에 이미 있으면 받는 쪽 것을 그대로 쓰고 넘기지 않는다 (두 벌이 섞이지 않게)
const HANDOVER_SETTING_FILES = [
  'welfareServiceItems.json', 'teacherRoster.json', 'staffRoster.json', 'schoolStats.json',
  'schoolLink.json', 'schoolEventStyles.json', 'schoolCalendar.json',
];
// 복무(duty·dutySettings)와 할 일(todos)은 개인 기록이라 넘기지 않는다

export type HandoverStatus = 'scheduled' | 'pending_claim' | 'pending_approval' | 'approved' | 'completed' | 'cancelled';
export type HandoverReason = '퇴사' | '인사이동';

export interface HandoverRecord {
  id: string;
  fromUid: string;
  fromName: string;
  fromSchool: string;
  fromRegion?: string;
  fromId?: string;
  reason: HandoverReason;
  successorName?: string;
  scheduledAt?: string;
  token?: string;
  status: HandoverStatus;
  toUid?: string;
  toName?: string;
  createdAt: string;
  respondedAt?: string;
  approvedAt?: string;
  completedAt?: string;
}

// 이 기기의 로컬 데이터 파일들에서 userId가 fromValue인 항목을 전부 toValue로 바꾼다.
export async function reassignUserId(fromValue: string, toValue: string): Promise<void> {
  for (const filename of [...HANDOVER_FILES, ...HANDOVER_SETTING_FILES]) {
    const all = await readData<{ userId?: string; id?: string }>(filename);
    if (HANDOVER_SETTING_FILES.includes(filename) && all.some(item => item.userId === toValue)) continue;
    let changed = false;
    const next = all.map(item => {
      if (item.userId !== fromValue) return item;
      changed = true;
      // 월 보고서 메모는 id 앞에 계정이 붙어 있어(uid|기간) 함께 바꿔야 받는 사람이 찾는다
      const id = filename === 'reportNotes.json' && item.id?.startsWith(`${fromValue}|`) ? `${toValue}|${item.id.slice(fromValue.length + 1)}` : item.id;
      return { ...item, userId: toValue, ...(id !== undefined ? { id } : {}) };
    });
    if (changed) await writeData(filename, next);
  }
}

// 넘기는 사람: 인계를 등록한다. 예정일이 오늘 이전/당일이면 지금 즉시 데이터를 숨기고,
// 미래 날짜면 '예약' 상태로만 등록해 그 사이엔 평소처럼 데이터를 계속 쓸 수 있게 한다.
export async function startHandover(
  fromUid: string, fromName: string, fromSchool: string, fromRegion: string, fromId: string,
  reason: HandoverReason, scheduledAt: string, successorName?: string,
): Promise<string> {
  const base = {
    fromUid, fromName, fromSchool, fromRegion, fromId, reason, scheduledAt,
    ...(successorName ? { successorName } : {}),
    createdAt: new Date().toISOString(),
  };
  const activateNow = new Date(scheduledAt).getTime() <= Date.now();
  if (!activateNow) {
    const docRef = await addDoc(collection(db, 'handovers'), { ...base, status: 'scheduled' as HandoverStatus });
    return docRef.id;
  }
  const token = `handover_${crypto.randomUUID()}`;
  await reassignUserId(fromUid, token);
  const docRef = await addDoc(collection(db, 'handovers'), { ...base, token, status: 'pending_claim' as HandoverStatus });
  return docRef.id;
}

// 넘기는 사람 로그인 시 호출: 예약해둔 인계 중 예정일이 지난 것이 있으면 지금 데이터를 숨기고 활성화한다.
export async function activateDueHandovers(fromUid: string): Promise<void> {
  const q = query(collection(db, 'handovers'), where('fromUid', '==', fromUid), where('status', '==', 'scheduled'));
  const snap = await getDocs(q);
  const now = Date.now();
  for (const d of snap.docs) {
    const h = d.data() as HandoverRecord;
    if (!h.scheduledAt || new Date(h.scheduledAt).getTime() > now) continue;
    const token = `handover_${crypto.randomUUID()}`;
    await reassignUserId(fromUid, token);
    await updateDoc(doc(db, 'handovers', d.id), { token, status: 'pending_claim' as HandoverStatus });
  }
}

// 넘기는 사람: 아직 취소 가능한(예약됨/아직 아무도 안 받아간) 인계 요청을 취소하고 내 데이터를 되돌린다.
export async function cancelHandover(handoverId: string): Promise<void> {
  const snap = await getDoc(doc(db, 'handovers', handoverId));
  if (!snap.exists()) return;
  const h = snap.data() as HandoverRecord;
  if (h.status === 'scheduled') {
    await updateDoc(doc(db, 'handovers', handoverId), { status: 'cancelled' });
    return;
  }
  if (h.status !== 'pending_claim' || !h.token) return;
  await reassignUserId(h.token, h.fromUid);
  await updateDoc(doc(db, 'handovers', handoverId), { status: 'cancelled' });
}

// 내가 넘긴(아직 취소/승인 안 된) 인계 요청 조회 — 예약됨/대기중 모두 포함
export async function getMyPendingHandover(fromUid: string): Promise<HandoverRecord | null> {
  const q = query(collection(db, 'handovers'), where('fromUid', '==', fromUid), where('status', 'in', ['scheduled', 'pending_claim']));
  const snap = await getDocs(q);
  if (snap.empty) return null;
  const d = snap.docs[0];
  return { id: d.id, ...(d.data() as Omit<HandoverRecord, 'id'>) };
}

// 받는 사람: 같은 학교의 인계 대기 목록 조회. 예정일 전인 예약 요청도 미리 보이게 함께 가져온다(받기는 예정일부터).
// 동명 학교가 다른 지역에도 있을 수 있어, 양쪽 다 지역 정보가 있는 경우에만 지역까지 일치해야 통과시킨다.
// (지역 정보가 없는 예전 기록은 판단 근거가 없으므로 그대로 통과)
export async function listClaimableHandovers(school: string, region: string): Promise<HandoverRecord[]> {
  const q = query(collection(db, 'handovers'), where('status', 'in', ['scheduled', 'pending_claim']), where('fromSchool', '==', school));
  const snap = await getDocs(q);
  return snap.docs
    .map(d => ({ id: d.id, ...(d.data() as Omit<HandoverRecord, 'id'>) }))
    .filter(h => !h.fromRegion || !region || h.fromRegion === region);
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

// 어드민 전용: 아직 아무도 안 받아간 요청 전체 조회 (예정일 전인 예약 요청 포함, 학교 필터 없음)
export async function listAllPendingClaims(): Promise<HandoverRecord[]> {
  const q = query(collection(db, 'handovers'), where('status', 'in', ['scheduled', 'pending_claim']));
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

// 받는 사람 계정에도 처음 한 번 "맞춤형 통합사례관리"가 만들어져 있으면 넘겨받은 것과 두 개가 된다.
// 넘겨받은 쪽에 그 프로그램이 있으면, 받는 사람이 아직 손대지 않은 자기 쪽 것을 지운다
export async function dropUntouchedSeed(toUid: string, received: Set<string>): Promise<void> {
  if (![...received].some(isSeedId)) return;
  const [all, councils] = await Promise.all([readData<ProgramRecord>('programs.json'), readData<{ programId?: string }>('councils.json')]);
  const untouched = (p: ProgramRecord) =>
    !p.participantStudentIds?.length && !p.adultParticipants?.length && !p.expenses?.length && !p.unitActivities?.length
    && !p.planFiles?.length && !p.resultFiles?.length && !(p.sessionDates ?? []).some(Boolean) && !p.memo && !p.budget
    && !councils.some(c => c.programId === p.id);
  const drop = all.filter(p => p.userId === toUid && isSeedId(p.id) && !received.has(p.id) && untouched(p));
  if (drop.length) await writeData('programs.json', all.filter(p => !drop.includes(p)));
}

// 받는 사람 로그인 시 호출: 어드민이 승인한(내 uid로 지정된) 인계 건이 있으면
// "지금 이 기기"의 로컬 데이터에 실제로 반영하고 완료 처리한다.
export async function completeApprovedHandovers(toUid: string): Promise<void> {
  const q = query(collection(db, 'handovers'), where('toUid', '==', toUid), where('status', '==', 'approved'));
  const snap = await getDocs(q);
  for (const d of snap.docs) {
    const h = d.data() as HandoverRecord;
    if (!h.token) continue;
    const received = new Set((await readData<ProgramRecord>('programs.json')).filter(p => p.userId === h.token).map(p => p.id));
    await reassignUserId(h.token, toUid);
    await dropUntouchedSeed(toUid, received);
    await updateDoc(doc(db, 'handovers', d.id), { status: 'completed' as HandoverStatus, completedAt: new Date().toISOString() });
  }
}
