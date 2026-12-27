import { auth, db } from '../firebase';
import { doc, setDoc } from 'firebase/firestore';

// 아이디로 로그인하려면 아이디→이메일을 로그인 전에 알아야 해서 usernames/{아이디}는 누구나 읽을 수 있다.
// 그래서 이메일을 그대로 두지 않고 그 사람의 비밀번호로 잠가 둔다(PBKDF2 → AES-GCM). 아이디만 아는 사람은 이메일을 못 본다 (OWASP A01).
// 서버(Cloud Functions) 없이 막는 방법이라, 비밀번호를 앱 밖(비밀번호 찾기 메일)에서 바꾸면 잠금이 예전 비밀번호로 남는다:
// 그때는 한 번 이메일로 로그인하면 새 비밀번호로 다시 잠근다.
export interface IdLock { enc: string; iv: string; salt: string }

const te = new TextEncoder();
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function keyOf(password: string, salt: Uint8Array<ArrayBuffer>) {
  const base = await crypto.subtle.importKey('raw', te.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 310000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function lockEmail(email: string, password: string): Promise<IdLock> {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const enc = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyOf(password, salt), te.encode(email));
  return { enc: b64(new Uint8Array(enc)), iv: b64(iv), salt: b64(salt) };
}

// 비밀번호가 틀리거나 바뀌었으면 null
export async function unlockEmail(lock: IdLock, password: string): Promise<string | null> {
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(lock.iv) }, await keyOf(password, unb64(lock.salt)), unb64(lock.enc));
    return new TextDecoder().decode(plain);
  } catch { return null; }
}

// 로그인한 본인의 아이디 문서를 지금 비밀번호로 잠근다. 실패해도(규칙 게시 전 등) 로그인은 그대로 둔다
export async function saveIdLock(id: string, email: string, password: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !id || !email) return;
  try { await setDoc(doc(db, 'usernames', id), { uid, ...await lockEmail(email, password) }); } catch { /* 다음 로그인 때 다시 */ }
}
