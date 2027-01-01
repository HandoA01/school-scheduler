// 아이디→이메일 잠금 점검: node scripts/run-check.mjs src/lib/idLock.check.ts
import assert from 'node:assert/strict';
import { lockEmail, unlockEmail } from './idLock';

const lock = await lockEmail('teacher@gmail.com', 'pw1234!');
assert.ok(!JSON.stringify(lock).includes('teacher'), '잠근 내용에 이메일이 보이면 안 됨');
assert.equal(await unlockEmail(lock, 'pw1234!'), 'teacher@gmail.com', '맞는 비밀번호면 풀림');
assert.equal(await unlockEmail(lock, 'pw1234?'), null, '틀린(바뀐) 비밀번호면 null');
const again = await lockEmail('teacher@gmail.com', 'pw1234!');
assert.notEqual(again.enc, lock.enc, '잠글 때마다 salt·iv가 달라 같은 이메일도 다르게 보임');
console.log('idLock 점검 통과');
