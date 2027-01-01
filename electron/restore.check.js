// 복원 점검: ELECTRON_RUN_AS_NODE=1 node_modules/electron/dist/electron.exe electron/restore.check.js (restore.js 참고)
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { restoreDir } = require('./restore');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'boksil-restore-'));
const dataDir = path.join(root, 'boksil-data');
const backup = path.join(root, 'backup');
const w = (dir, f, s) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), s); };

w(dataDir, 'students.json', 'now');
w(dataDir, 'budgetItems.json', 'only-now');          // 백업에 없는 파일
w(dataDir, 'attachments/new.png', 'x');
w(backup, 'students.json', 'old');
w(backup, 'attachments/old.png', 'y');

let told = '';
const safety = restoreDir(backup, dataDir, p => { told = p; });
const read = (dir, f) => fs.readFileSync(path.join(dir, f), 'utf8');

assert.strictEqual(told, safety);
assert.strictEqual(read(dataDir, 'students.json'), 'old');                  // 백업 내용으로 바뀜
assert.ok(!fs.existsSync(path.join(dataDir, 'budgetItems.json')));          // 섞이지 않음
assert.ok(!fs.existsSync(path.join(dataDir, 'attachments/new.png')));
assert.ok(fs.existsSync(path.join(dataDir, 'attachments/old.png')));
assert.strictEqual(read(safety, 'students.json'), 'now');                   // 복원 전 데이터 보관
assert.strictEqual(read(safety, 'budgetItems.json'), 'only-now');
assert.strictEqual(read(safety, 'attachments/new.png'), 'x');
assert.ok(path.basename(safety).startsWith('boksil-data-복원전-'));
assert.strictEqual(path.dirname(safety), root);

fs.rmSync(root, { recursive: true, force: true });
console.log('restore 점검 통과');
