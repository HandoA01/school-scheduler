import React, { useEffect, useRef } from 'react';

// 목록 표 (컬러 디자인 학생현황 표 기준, #507).
// 머리칸 11px 굵게·회색 바탕, 칸 12px, 가로줄만, 가운데 정렬, 줄바꿈 없음.
// 칸마다 다른 모양(왼쪽 정렬, 굵게 등)은 style로 덮어쓴다. 너비·colSpan 같은 속성도 그대로 넘긴다.
//   <Table>
//     <thead><tr><Th>이름</Th>…</tr></thead>
//     <tbody><Tr selected={…} onClick={…}><Td>…</Td></Tr><EmptyRow colSpan={7}>없습니다.</EmptyRow></tbody>
//   </Table>
//   <Pager page={page} pageCount={n} onChange={setPage} />

export const thStyle: React.CSSProperties = {
  padding: 'var(--sp-8) var(--sp-6)', fontSize: 'var(--fs-10)', fontWeight: 600, color: 'var(--text)',
  background: 'var(--surface-th)', borderBottom: '1px solid var(--border)', textAlign: 'center', whiteSpace: 'nowrap',
};
export const tdStyle: React.CSSProperties = {
  padding: 'var(--sp-8) var(--sp-6)', fontSize: 'var(--fs-11)', color: 'var(--text)',
  borderBottom: '1px solid var(--border)', textAlign: 'center', whiteSpace: 'nowrap',
};

export const Table: React.FC<{ fixed?: boolean; children: React.ReactNode }> = ({ fixed, children }) => (
  <div style={{ overflowX: 'auto' }}>
    <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: fixed ? 'fixed' : undefined }}>{children}</table>
  </div>
);

export const Th: React.FC<React.ThHTMLAttributes<HTMLTableCellElement>> = ({ style, ...p }) => <th style={{ ...thStyle, ...style }} {...p} />;
export const Td: React.FC<React.TdHTMLAttributes<HTMLTableCellElement>> = ({ style, ...p }) => <td style={{ ...tdStyle, ...style }} {...p} />;

// 누를 수 있는 줄이면 손가락 커서, 고른 줄은 연한 바탕, 키보드(↑↓)로 가리키는 줄(active)은 테두리
export const Tr: React.FC<React.HTMLAttributes<HTMLTableRowElement> & { selected?: boolean; active?: boolean }> = ({ selected, active, style, ...p }) => (
  <tr data-active={active || undefined} style={{
    cursor: p.onClick ? 'pointer' : undefined, background: selected ? 'var(--row-selected, var(--primary-tint))' : undefined,
    outline: active && !selected ? '2px solid var(--primary)' : undefined, outlineOffset: -2, ...style,
  }} {...p} />
);

export const EmptyRow: React.FC<{ colSpan: number; children: React.ReactNode }> = ({ colSpan, children }) => (
  <tr><td colSpan={colSpan} style={{ ...tdStyle, padding: 'var(--sp-24)', color: 'var(--text-muted)' }}>{children}</td></tr>
);

// 쪽이 많으면 10쪽씩 묶어 보여 주고, 앞뒤 묶음은 ‹ › 로 넘긴다
// 휠이 지나는 곳(안쪽 스크롤 칸이나 화면)이 그 방향으로 더 스크롤되면 페이지를 넘기지 않고 스크롤에 맡긴다
const canScroll = (from: Element | null, down: boolean) => {
  for (let el = from; el; el = el.parentElement) {
    const { overflowY } = getComputedStyle(el);
    const scrollable = el === document.scrollingElement || overflowY === 'auto' || overflowY === 'scroll';
    if (scrollable && el.scrollHeight > el.clientHeight + 1 && (down ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0)) return true;
  }
  return false;
};
// 터치패드는 한 번 쓸어도 휠 신호가 1초 가까이 이어진다. 신호가 이만큼 끊겼다가 새로 올 때만 넘겨서 한 번 굴림 = 한 페이지.
// 스크롤하던 신호가 이어지는 중에 끝에 닿아도 바로 넘기지 않는다.
const WHEEL_GAP_MS = 80; // 200은 휠을 빨리 돌리면 안 넘어가 굼뜨게 느껴졌다(터치패드 신호 간격은 약 16ms)

// 페이지 번호. 목록 카드(이 부품의 부모) 위에서 휠을 굴려도 이전·다음 페이지로 넘어간다.
export const Pager: React.FC<{ page: number; pageCount: number; onChange: (p: number) => void }> = ({ page, pageCount, onChange }) => {
  const ref = useRef<HTMLDivElement>(null);
  const lastWheel = useRef(0);
  useEffect(() => {
    const box = ref.current?.parentElement;
    if (!box) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return; // 화면 확대·가로 스크롤은 그대로
      const now = Date.now(), newGesture = now - lastWheel.current > WHEEL_GAP_MS;
      lastWheel.current = now;
      const down = e.deltaY > 0;
      const next = page + (down ? 1 : -1);
      if (next < 1 || next > pageCount || canScroll(e.target as Element, down)) return;
      e.preventDefault();
      if (newGesture) onChange(next);
    };
    box.addEventListener('wheel', onWheel, { passive: false });
    return () => box.removeEventListener('wheel', onWheel);
  }, [page, pageCount, onChange]);
  if (pageCount <= 1) return null;
  const start = Math.floor((page - 1) / 10) * 10 + 1;
  const end = Math.min(start + 9, pageCount);
  const btn = (n: number, label: React.ReactNode = n) => (
    <button key={`${n}-${String(label)}`} onClick={() => onChange(n)} style={{
      minWidth: 24, height: 24, borderRadius: 'var(--r-3)', fontSize: 'var(--fs-10)',
      background: n === page && label === n ? 'var(--primary)' : 'transparent', color: n === page && label === n ? 'var(--on-primary)' : 'var(--text)',
      border: n === page && label === n ? 'none' : '1px solid var(--border)', cursor: 'pointer',
    }}>{label}</button>
  );
  return (
    <div ref={ref} style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 'var(--sp-4)', marginTop: 'var(--sp-10)' }}>
      {start > 1 && btn(start - 1, '‹')}
      {Array.from({ length: end - start + 1 }, (_, i) => btn(start + i))}
      {end < pageCount && btn(end + 1, '›')}
    </div>
  );
};

export default Table;
