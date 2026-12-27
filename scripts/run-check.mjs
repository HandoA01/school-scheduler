// 점검 파일(*.check.ts) 실행: node scripts/run-check.mjs <파일> [--dom]
// firebase는 빈 것으로 바꿔 끼운다 (로컬 데이터 로직만 점검).
// --dom: DOMParser 같은 브라우저 기능이 필요한 점검은 보이지 않는 Electron 창 안에서 돌린다.
import os from 'os';
import path from 'path';
import fs from 'fs';
import { spawnSync } from 'child_process';
import { pathToFileURL } from 'url';
import { build } from 'esbuild';
const stub = { name: 'stub', setup(b) {
  b.onResolve({ filter: /(^|\/)firebase(\/firestore)?$/ }, a => ({ path: a.path, namespace: 'stub' }));
  b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const db={}, auth={}; export const collection=()=>{},addDoc=()=>{},updateDoc=()=>{},doc=()=>{},getDoc=()=>{},setDoc=()=>{},getDocs=()=>{},query=()=>{},where=()=>{};', loader: 'js' }));
} };
const dom = process.argv.includes('--dom');
const out = path.join(os.tmpdir(), dom ? 'boksil-check.js' : 'boksil-check.mjs');
await build({ entryPoints: [process.argv[2]], bundle: true, platform: dom ? 'browser' : 'node', format: dom ? 'iife' : 'esm', outfile: out, plugins: [stub], logLevel: 'error' });
if (!dom) {
  await import(pathToFileURL(out).href);
} else {
  const main = path.join(os.tmpdir(), 'boksil-check-main.cjs');
  fs.writeFileSync(main, `
const { app, BrowserWindow } = require('electron');
app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false });
  w.webContents.on('console-message', (e, _l, msg) => console.log(e.message ?? msg));
  await w.loadURL('about:blank');
  try { await w.webContents.executeJavaScript(require('fs').readFileSync(${JSON.stringify(out)}, 'utf-8')); app.exit(0); }
  catch (e) { console.error(String(e)); app.exit(1); }
});`);
  const electron = path.resolve('node_modules/electron/dist', process.platform === 'win32' ? 'electron.exe' : 'electron');
  const r = spawnSync(electron, [main], { stdio: 'inherit' });
  process.exit(r.status ?? 1);
}
