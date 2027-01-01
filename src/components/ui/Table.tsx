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
// 휠 한 칸(약 100) = 한 줄. 터치패드처럼 잘게 오는 신호는 모아서 센다.
const WHEEL_STEP = 100;
// 목록 카드(이 부품의 부모) 위에서 휠을 굴리면 ↑↓처럼 파란 줄이 한 줄씩 움직인다(useListKeys가 받아서 쪽도 따라 넘김)
export const LIST_WHEEL_EVENT = 'list-wheel';
export type ListWheelDetail = { down: boolean; page: number };

export const Pager: React.FC<{ page: number; pageCount: number; onChange: (p: number) => void }> = ({ page, pageCount, onChange }) => {
  const ref = useRef<HTMLDivElement>(null);
  const acc = useRef(0);
  useEffect(() => {
    const box = ref.current?.parentElement;
    if (!box) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return; // 화면 확대·가로 스크롤은 그대로
      e.preventDefault();
      if (Math.sign(e.deltaY) !== Math.sign(acc.current)) acc.current = 0; // 방향이 바뀌면 새로 센다
      acc.current += e.deltaY;
      while (Math.abs(acc.current) >= WHEEL_STEP) {
        const down = acc.current > 0;
        acc.current -= down ? WHEEL_STEP : -WHEEL_STEP;
        window.dispatchEvent(new CustomEvent<ListWheelDetail>(LIST_WHEEL_EVENT, { detail: { down, page } }));
      }
    };
    box.addEventListener('wheel', onWheel, { passive: false });
    return () => box.removeEventListener('wheel', onWheel);
  }, [page]);
  if (pageCount <= 1) return <div ref={ref} />; // 한 쪽뿐이어도 휠은 붙어 있어야 해서 빈 자리를 둔다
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
