// 저장된·불러온 HTML(협의회 내용 등)을 화면에 넣기 전에 실행될 수 있는 것을 걷어낸다.
// 엑셀로 불러온 내용에 <img onerror=...> 같은 코드가 섞여 있어도 앱 안에서 실행되지 않게 (OWASP A03)
// 글자 모양·표·그림 같은 편집기 서식은 그대로 둔다.
const DROP_TAGS = 'script,iframe,frame,frameset,object,embed,link,meta,base,form,input,button,textarea,select,style,svg,math,template,noscript';
const URL_ATTRS = new Set(['href', 'src', 'xlink:href', 'action', 'formaction', 'background', 'poster', 'srcset']);
// 편집기가 넣는 그림(file://)·링크(http)만 허용. javascript:·data: 등은 뺀다 (제어문자·공백으로 감춘 것도)
const safeUrl = (v: string) => /^(https?:|file:|mailto:|#|\/|\.|[^:]*$)/i.test(v.replace(/[\u0000- ]/g, ''));

export function sanitizeHtml(html: string): string {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  doc.body.querySelectorAll(DROP_TAGS).forEach(el => el.remove());
  doc.body.querySelectorAll('*').forEach(el => {
    for (const { name, value } of [...el.attributes]) {
      const n = name.toLowerCase();
      if (n.startsWith('on') || (URL_ATTRS.has(n) && !safeUrl(value)) || (n === 'style' && /expression\(|url\(\s*['"]?\s*javascript:/i.test(value))) el.removeAttribute(name);
    }
  });
  return doc.body.innerHTML;
}
