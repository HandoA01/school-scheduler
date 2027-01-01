import { db } from '../firebase';
import { collection, addDoc, updateDoc, deleteDoc, doc, onSnapshot, query, where } from 'firebase/firestore';

// 자료 바로가기 (자원관리 > 자료 바로가기)
// - 지역 공유 링크: Firestore regionLinks. 같은 시·도+지역 사용자끼리 보고, 올린 사람만 고치고 지운다(firestore.rules)
// - 내 바로가기: 로컬 quickLinks.json. 웹 주소와 이 PC의 파일·폴더 경로(경로는 PC마다 달라 공유하지 않는다)
export interface RegionLink {
  id: string; province: string; region: string;
  name: string; url: string;
  ownerUid: string; ownerName: string; ownerSchool: string; createdAt: string;
}
export interface QuickLink { id: string; userId: string; name: string; target: string }
export const QUICK_LINKS_FILE = 'quickLinks.json';

const COL = 'regionLinks';
export function subscribeRegionLinks(province: string, region: string, cb: (items: RegionLink[]) => void): () => void {
  const q = query(collection(db, COL), where('province', '==', province), where('region', '==', region));
  return onSnapshot(q, snap => cb(snap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<RegionLink, 'id'>) }))), () => cb([]));
}
export const addRegionLink = (l: Omit<RegionLink, 'id'>) => addDoc(collection(db, COL), l);
export const updateRegionLink = (id: string, patch: { name: string; url: string }) => updateDoc(doc(db, COL, id), patch);
export const deleteRegionLink = (id: string) => deleteDoc(doc(db, COL, id));

export const isWebUrl = (s: string) => /^https?:\/\/\S+$/i.test(s.trim());
/** 윈도우 '경로로 복사'는 "C:\\…"처럼 앞뒤에 따옴표가 붙는다 → 떼어 낸다 */
export const cleanTarget = (s: string) => s.trim().replace(/^"(.*)"$/, '$1').trim();
export const isLocalPath = (s: string) => /^([A-Za-z]:[\\/]|\\\\)/.test(cleanTarget(s));

// 이름을 비워 두면 주소에서 만든다: 웹은 도메인, 파일·폴더는 마지막 이름
export function nameFromTarget(t: string): string {
  const s = t.trim();
  if (isWebUrl(s)) { try { return new URL(s).hostname.replace(/^www\./, ''); } catch { return s; } }
  return s.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || s;
}

// 엑셀에서 복사한 여러 줄: 줄마다 '이름<탭>주소' 또는 주소만. 주소가 없는 줄(제목줄 등)은 건너뛴다
export function parsePastedLinks(text: string, allowPath: boolean): { name: string; target: string }[] {
  return text.split(/\r?\n/).flatMap(line => {
    const cells = line.split('\t').map(c => c.trim().replace(/^"(.*)"$/, '$1').trim()).filter(Boolean);
    const ti = cells.findIndex(c => isWebUrl(c) || (allowPath && isLocalPath(c)));
    if (ti < 0) return [];
    const target = cells[ti];
    return [{ name: cells.find((_, i) => i !== ti) ?? nameFromTarget(target), target }];
  });
}
