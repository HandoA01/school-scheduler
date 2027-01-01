const fs = require('fs');
const path = require('path');

// 백업 폴더(src)로 데이터 폴더(dataDir)를 바꾼다. 바꾸기 전에 지금 데이터를 dataDir 옆
// boksil-data-복원전-날짜시각 폴더로 복사해 두고(onSafety로 알림), 백업 상태 그대로 만든다
// (합치면 예전·지금 기록이 섞인다). 복사해 둔 폴더 경로를 돌려준다.
// 점검(앱과 같은 Electron의 Node로): ELECTRON_RUN_AS_NODE=1 node_modules/electron/dist/electron.exe electron/restore.check.js
// 폴더 통째 복사. fs.cpSync 대신 직접 돈다: Node 22(Electron 32~)의 cpSync는 Windows에서
// 한글 폴더 이름(boksil-data-백업-…)으로 복사하다 앱째 죽는 일이 있다
function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) copyDir(a, b);
    else if (e.isFile()) fs.copyFileSync(a, b);
  }
}

function restoreDir(src, dataDir, onSafety = () => {}, now = new Date()) {
  const p2 = n => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}-${p2(now.getMonth() + 1)}-${p2(now.getDate())}_${p2(now.getHours())}${p2(now.getMinutes())}${p2(now.getSeconds())}`;
  const safety = path.join(path.dirname(dataDir), `boksil-data-복원전-${stamp}`);
  copyDir(dataDir, safety);
  onSafety(safety);
  // 안쪽 폴더(attachments 등)까지 섞이지 않게 지금 것을 모두 비우고 백업을 복사한다 (위에서 따로 복사해 둠)
  for (const f of fs.readdirSync(dataDir)) fs.rmSync(path.join(dataDir, f), { recursive: true, force: true });
  copyDir(src, dataDir);
  return safety;
}

module.exports = { restoreDir, copyDir };
