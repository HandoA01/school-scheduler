// 점검 파일(*.check.ts) 실행: node scripts/run-check.mjs <파일>. firebase는 빈 것으로 바꿔 끼운다 (로컬 데이터 로직만 점검)
import os from 'os';
import path from 'path';
import { pathToFileURL } from 'url';
import { build } from 'esbuild';
const stub = { name: 'stub', setup(b) {
  b.onResolve({ filter: /(^|\/)firebase(\/firestore)?$/ }, a => ({ path: a.path, namespace: 'stub' }));
  b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const db={}, auth={}; export const collection=()=>{},addDoc=()=>{},updateDoc=()=>{},doc=()=>{},getDoc=()=>{},getDocs=()=>{},query=()=>{},where=()=>{};', loader: 'js' }));
} };
const out = path.join(os.tmpdir(), 'boksil-check.mjs');
await build({ entryPoints: [process.argv[2]], bundle: true, platform: 'node', format: 'esm', outfile: out, plugins: [stub], logLevel: 'error' });
await import(pathToFileURL(out).href);
