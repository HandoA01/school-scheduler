// 디자인 규격 검사: develop 대비 새로 추가된 줄에서 모서리 숫자·색 hex 직접 사용을 찾는다.
// 공용 부품(src/components/ui)과 스타일 파일(src/styles)은 토큰을 정의하는 곳이라 제외한다.
// 사용: npm run check:design  (기준 브랜치를 바꾸려면 npm run check:design -- main)
// GitHub Actions(.github/workflows/design-check.yml)가 develop으로 가는 PR마다 이걸 돌린다.
import { execSync } from 'node:child_process';

const base = process.argv[2] || 'origin/develop';
const diff = execSync(`git diff ${base}...HEAD -U0 -- src ":(exclude)src/components/ui" ":(exclude)src/styles"`, { encoding: 'utf8' });
const RULES = [
  [/borderRadius:\s*['"]?\d/, '모서리는 숫자 대신 var(--r-*) / var(--radius-card) 또는 공용 부품'],
  [/['"`]#[0-9a-fA-F]{3,8}\b/, '색은 hex 대신 토큰(var(--primary), --tone-*, --cat-* 등)'],
];
let file = '', line = 0, hits = 0;
for (const l of diff.split('\n')) {
  if (l.startsWith('+++ ')) { file = l.slice(6); continue; }
  const m = l.match(/^@@ .*\+(\d+)/); if (m) { line = Number(m[1]); continue; }
  if (!l.startsWith('+')) continue;
  for (const [re, msg] of RULES) if (re.test(l)) { hits++; console.log(`${file}:${line}  ${msg}\n    ${l.slice(1).trim().slice(0, 120)}`); }
  line++;
}
console.log(hits ? `\n${hits}건 — 토큰이나 공용 부품으로 바꿔 주세요 (docs/05-design-system.md)` : '디자인 규격 통과');
process.exit(hits ? 1 : 0);
