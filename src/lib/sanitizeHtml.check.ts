// sanitizeHtml 점검 (DOMParser가 있어야 해서 Electron 창 안에서 돈다): node scripts/run-check.mjs src/lib/sanitizeHtml.check.ts --dom
import { sanitizeHtml } from './sanitizeHtml';

const bad = [
  '<img src=x onerror="window.hacked=1">',
  '<script>window.hacked=1</script>',
  '<a href="javascript:window.hacked=1">x</a>',
  '<a href=" java\tscript:window.hacked=1">x</a>',
  '<iframe src="javascript:window.hacked=1"></iframe>',
  '<svg><animate onbegin="window.hacked=1"/></svg>',
  '<div style="background:url(javascript:window.hacked=1)">x</div>',
  '<img src="data:text/html,<script>window.hacked=1</script>">',
];
const fails: string[] = [];
for (const h of bad) {
  const out = sanitizeHtml(h);
  if (/onerror|onbegin|<script|javascript:|<iframe|<svg|data:/i.test(out)) fails.push(`${h} → ${out}`);
}
const keep = '<p><span style="color: red;"><b>굵게</b></span></p><table><tbody><tr><td>칸</td></tr></tbody></table><img src="file://attachments/a.png" alt="a.png"><a href="https://example.com">링크</a>';
if (sanitizeHtml(keep) !== keep) fails.push(`서식이 바뀜: ${sanitizeHtml(keep)}`);
if (fails.length) { console.error('실패:\n' + fails.join('\n')); throw new Error('sanitizeHtml 점검 실패'); }
console.log('sanitizeHtml 점검 통과');
