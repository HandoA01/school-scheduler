// 사이드바를 포함하지 않는 별도 창을 열어, 지정한 영역만 프린트한다 (OS 프린터 선택/미리보기 창이 뜸).
// React 컨트롤 입력(input/textarea/select)은 outerHTML에 현재 값이 반영 안 될 수 있어 복제 후 값을 동기화한다.
function cloneWithLiveValues(id: string): HTMLElement | null {
  const el = document.getElementById(id);
  if (!el) return null;
  const clone = el.cloneNode(true) as HTMLElement;
  const liveControls = el.querySelectorAll('input, textarea, select');
  const cloneControls = clone.querySelectorAll('input, textarea, select');

  liveControls.forEach((liveEl, i) => {
    const cloneEl = cloneControls[i];
    if (!cloneEl) return;
    if (liveEl instanceof HTMLInputElement && cloneEl instanceof HTMLInputElement) {
      if (liveEl.type === 'checkbox' || liveEl.type === 'radio') {
        cloneEl.checked = liveEl.checked;
        if (liveEl.checked) cloneEl.setAttribute('checked', 'checked'); else cloneEl.removeAttribute('checked');
      } else {
        cloneEl.setAttribute('value', liveEl.value);
      }
    } else if (liveEl instanceof HTMLTextAreaElement && cloneEl instanceof HTMLTextAreaElement) {
      cloneEl.textContent = liveEl.value;
    } else if (liveEl instanceof HTMLSelectElement && cloneEl instanceof HTMLSelectElement) {
      Array.from(cloneEl.options).forEach(o => {
        if (o.value === liveEl.value) o.setAttribute('selected', 'selected'); else o.removeAttribute('selected');
      });
    }
  });

  return clone;
}

// 새 창에는 base.css가 없어 var(--…) 색/크기가 비게 되므로, 화면의 :root 변수를 그대로 복사해 넣는다.
function rootVarsCss(): string {
  let out = '';
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      for (const rule of Array.from(sheet.cssRules)) {
        if (rule instanceof CSSStyleRule && rule.selectorText === ':root') {
          for (const name of Array.from(rule.style)) {
            if (name.startsWith('--')) out += `${name}:${rule.style.getPropertyValue(name)};`;
          }
        }
      }
    } catch { /* 외부 스타일시트(폰트 등)는 읽을 수 없어 건너뜀 */ }
  }
  return `:root{${out}}`;
}

// id로 지정한 영역들을 순서대로 이어붙여 새 창에서 프린트한다 (사이드바/버튼 등은 애초에 포함되지 않음).
export function printSections(ids: string[], title: string): void {
  const htmlParts = ids
    .map(id => cloneWithLiveValues(id)?.outerHTML)
    .filter((html): html is string => !!html);
  if (htmlParts.length === 0) return;

  const win = window.open('', '_blank');
  if (!win) return;
  win.document.write(`<html><head><title>${title}</title><style>
    ${rootVarsCss()}
    body{font-family:'Noto Sans KR',sans-serif;color:#1a1d23;padding:16px}
    table{border-collapse:collapse;width:100%}
    th,td{border:0.5px solid #999;padding:4px 6px;}
    input,textarea,select{font-family:inherit;}
    /* 학생목록 표는 화면에서는 내부 스크롤(고정 높이)로 보이지만, 인쇄할 때는 잘리지 않고 전체가 나와야 함 */
    #student-table-body-scroll{overflow:visible!important;max-height:none!important}
    @page{margin:12mm}
  </style></head><body>${htmlParts.join('<div style="height:24px"></div>')}</body></html>`);
  win.document.close();
  win.focus();
  win.print();
  win.close();
}

export function printSection(id: string, title: string): void {
  printSections([id], title);
}
