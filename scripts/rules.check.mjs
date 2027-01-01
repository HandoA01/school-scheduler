// Firestore 규칙 점검: 계정 사용 기간(expiresAt), 아이디 문서 잠금(usernames). 레포 의존성에 넣지 않고 임시 폴더에서 돌린다.
// 1) 빈 폴더에서 npm i @firebase/rules-unit-testing firebase  2) 이 파일과 firestore.rules, firebase.json({"firestore":{"rules":"firestore.rules"},"emulators":{"firestore":{"port":8085}}})을 복사
// 3) npx firebase-tools@14 emulators:exec --only firestore --project demo-boksil "node rules.check.mjs firestore.rules"  (14는 Java 21에서 돎)
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, Timestamp } from 'firebase/firestore';
import { readFileSync } from 'node:fs';

const env = await initializeTestEnvironment({ projectId: 'demo-boksil', firestore: { rules: readFileSync(process.argv[2], 'utf8'), host: '127.0.0.1', port: 8085 } });
const day = 86400000, iso = ms => new Date(Date.now() + ms).toISOString();
const users = {
  future: { role: 'user', approved: true, expiresAt: iso(30 * day) },
  todayLate: { role: 'user', approved: true, expiresAt: iso(-1000) }, // 오늘 몇 초 전 만료 → 규칙은 그날 끝까지 허용
  past: { role: 'user', approved: true, expiresAt: iso(-3 * day) },
  none: { role: 'user', approved: true },
  ts: { role: 'user', approved: true, expiresAt: Timestamp.fromMillis(Date.now() + day) },
  tsPast: { role: 'user', approved: true, expiresAt: Timestamp.fromMillis(Date.now() - day) },
  bad: { role: 'user', approved: true, expiresAt: 'nonsense' },
  admin: { role: 'admin', approved: true, expiresAt: iso(-3 * day) },
  unapproved: { role: 'user', approved: false, expiresAt: iso(30 * day) },
};
await env.withSecurityRulesDisabled(async c => {
  for (const [id, d] of Object.entries(users)) await setDoc(doc(c.firestore(), 'users', id), d);
  await setDoc(doc(c.firestore(), 'regionResources', 'r1'), { a: 1 });
});
const read = id => getDoc(doc(env.authenticatedContext(id).firestore(), 'regionResources', 'r1'));
const expect = { future: 1, todayLate: 1, past: 0, none: 1, ts: 1, tsPast: 0, bad: 0, admin: 1, unapproved: 0 };
let fail = 0;
for (const [id, ok] of Object.entries(expect)) {
  try { await (ok ? assertSucceeds : assertFails)(read(id)); console.log('ok  ', id, ok ? '읽기 허용' : '읽기 거부'); }
  catch (e) { fail++; console.log('FAIL', id, e.message); }
}
// 만료된 본인이 approved=false로 내리는 건 여전히 허용
try { await assertSucceeds(updateDoc(doc(env.authenticatedContext('past').firestore(), 'users', 'past'), { approved: false })); console.log('ok   past 본인 approved=false'); }
catch (e) { fail++; console.log('FAIL past self-unapprove', e.message); }
// 아이디 문서(usernames): 누구나 읽지만, 잠금(uid·enc·iv·salt)으로 바꾸는 건 본인만
await env.withSecurityRulesDisabled(async c => {
  await setDoc(doc(c.firestore(), 'usernames', 'old'), { email: 'a@x.com' });
  await setDoc(doc(c.firestore(), 'usernames', 'locked'), { uid: 'u1', enc: 'e', iv: 'i', salt: 's' });
});
const lockOf = uid => ({ uid, enc: 'E', iv: 'I', salt: 'S' });
const ctx = (uid, email) => env.authenticatedContext(uid, email ? { email } : {}).firestore();
const cases = [
  ['로그인 전 읽기', true, () => getDoc(doc(env.unauthenticatedContext().firestore(), 'usernames', 'locked'))],
  ['새 아이디 잠금으로 만들기', true, () => setDoc(doc(ctx('u9'), 'usernames', 'new1'), lockOf('u9'))],
  ['남의 uid로 만들기', false, () => setDoc(doc(ctx('u9'), 'usernames', 'new2'), lockOf('u1'))],
  ['예전 형태로 만들기(예전 앱 가입)', true, () => setDoc(doc(ctx('u9'), 'usernames', 'new3'), { email: 'n@x.com' })],
  ['다른 칸 섞어 만들기', false, () => setDoc(doc(ctx('u9'), 'usernames', 'new4'), { email: 'n@x.com', uid: 'u9' })],
  ['예전 문서를 본인 이메일로 잠그기', true, () => setDoc(doc(ctx('u2', 'a@x.com'), 'usernames', 'old'), lockOf('u2'))],
  ['잠근 문서를 본인이 다시 잠그기', true, () => setDoc(doc(ctx('u1'), 'usernames', 'locked'), lockOf('u1'))],
  ['잠근 문서를 남이 바꾸기', false, () => setDoc(doc(ctx('u3'), 'usernames', 'locked'), lockOf('u3'))],
  ['잠근 문서를 이메일 형태로 되돌리기', false, () => setDoc(doc(ctx('u1'), 'usernames', 'locked'), { email: 'z@x.com' })],
];
await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'usernames', 'old2'), { email: 'a@x.com' }); });
cases.push(['예전 문서를 남의 이메일로 잠그기', false, () => setDoc(doc(ctx('u3', 'b@x.com'), 'usernames', 'old2'), lockOf('u3'))]);
for (const [name, ok, run] of cases) {
  try { await (ok ? assertSucceeds : assertFails)(run()); console.log('ok  ', name); }
  catch (e) { fail++; console.log('FAIL', name, e.message); }
}
await env.cleanup();
console.log(fail ? `실패 ${fail}건` : '규칙 점검 통과'); process.exit(fail ? 1 : 0);
