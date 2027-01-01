import { auth } from '../firebase';
import { setPersistence, browserLocalPersistence, browserSessionPersistence } from 'firebase/auth';

const STORAGE_KEY = 'boksil-auto-login';

// 기본값은 켜짐. 기존 사용자는 지금까지 자동으로 로그인 상태가 유지돼 왔으므로
// 저장된 값이 없을 때 꺼짐으로 시작하면 갑자기 로그인이 풀린 것처럼 보인다.
export function getAutoLogin(): boolean {
  try { return localStorage.getItem(STORAGE_KEY) !== 'false'; }
  catch { return true; }
}

export function setAutoLogin(enabled: boolean) {
  try { localStorage.setItem(STORAGE_KEY, String(enabled)); }
  catch { /* 저장 실패는 무시 (다음 실행에 기본값으로 돌아갈 뿐) */ }
}

/**
 * 로그인 직전에 호출해 Auth 지속성을 정한다.
 * - local   : IndexedDB에 남아 앱을 껐다 켜도 로그인 유지
 * - session : 창을 닫으면 사라져 다음 실행 때 다시 로그인
 */
export async function applyAutoLoginPersistence(enabled: boolean) {
  await setPersistence(auth, enabled ? browserLocalPersistence : browserSessionPersistence);
}
