import React, { useEffect, useRef, useState } from 'react';

// 달력 오른쪽 창 묶음. 창을 꾹 누르고 끌면 순서가 바뀌고, 창 사이 틈을 끌면 위아래 높이가,
// 달력과의 틈을 끌면 너비가 바뀐다. 틈을 두 번 누르면 원래 크기로. 배치는 이 PC(localStorage)에 저장한다.
interface Layout { order: string[]; heights: Record<string, number>; width: number }

const KEY = 'home-side-layout';
const LONG_PRESS_MS = 400;
const MIN_H = 90;
const MIN_W = 260, MAX_W = 640, DEFAULT_W = 340;

const loadLayout = (ids: string[]): Layout => {
  let saved: Partial<Layout> = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch {}
  // 저장 뒤에 창이 추가/삭제됐을 수 있어 맞춰 준다
  const order = (saved.order ?? []).filter(id => ids.includes(id));
  return { order: [...order, ...ids.filter(id => !order.includes(id))], heights: saved.heights ?? {}, width: saved.width ?? DEFAULT_W };
};

// 누른 채로 움직이는 동안 move를 부르고, 손을 떼면 up을 부른다
const track = (move: (e: PointerEvent) => void, up: (e: PointerEvent) => void) => {
  const onUp = (e: PointerEvent) => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', onUp);
    document.body.style.userSelect = '';
    up(e);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', onUp);
};

export const SideStack: React.FC<{ panels: { id: string; node: React.ReactNode }[] }> = ({ panels }) => {
  const ids = panels.map(p => p.id);
  const [layout, setLayout] = useState(() => loadLayout(ids));
  const [dragging, setDragging] = useState<string | null>(null);
  const slots = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(layout)); }, [layout]);

  const heightOf = (id: string) => slots.current[id]?.getBoundingClientRect().height ?? 0;

  // ─── 꾹 눌러서 순서 바꾸기 ───
  const onPanelDown = (e: React.PointerEvent, id: string) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('input, textarea, select')) return;
    const x0 = e.clientX, y0 = e.clientY;
    let active = false;
    const timer = window.setTimeout(() => {
      active = true;
      document.body.style.userSelect = 'none';
      window.getSelection()?.removeAllRanges();
      setDragging(id);
    }, LONG_PRESS_MS);

    track(ev => {
      if (!active) {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 6) clearTimeout(timer); // 그냥 끄는 동작은 취소
        return;
      }
      ev.preventDefault();
      setLayout(l => {
        const others = l.order.filter(o => o !== id);
        const index = others.filter(o => {
          const r = slots.current[o]?.getBoundingClientRect();
          return r && r.top + r.height / 2 < ev.clientY;
        }).length;
        const order = [...others.slice(0, index), id, ...others.slice(index)];
        return order.join() === l.order.join() ? l : { ...l, order };
      });
    }, () => {
      clearTimeout(timer);
      if (!active) return;
      setDragging(null);
      // 손 뗄 때 따라오는 클릭이 창 안의 버튼(가정통신문 글 등)을 누르지 않게 한 번 막는다.
      // 클릭이 언제 오는지 보장되지 않아 문서 전체에서 첫 클릭을 잡고, 안 오면 잠시 뒤 해제
      const stop = (ev: MouseEvent) => { ev.stopPropagation(); ev.preventDefault(); };
      window.addEventListener('click', stop, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 300);
    });
  };

  // ─── 창 사이 틈 끌어서 높이 조절 ───
  const onGapDown = (e: React.PointerEvent, a: string, b: string) => {
    e.preventDefault();
    const y0 = e.clientY, ha = heightOf(a), hb = heightOf(b);
    document.body.style.userSelect = 'none';
    track(ev => {
      const dy = Math.min(Math.max(ev.clientY - y0, MIN_H - ha), hb - MIN_H);
      setLayout(l => ({ ...l, heights: { ...l.heights, [a]: ha + dy, [b]: hb - dy } }));
    }, () => {});
  };
  const resetHeights = (a: string, b: string) => setLayout(l => {
    const { [a]: _a, [b]: _b, ...rest } = l.heights;
    return { ...l, heights: rest };
  });

  // ─── 달력과의 틈 끌어서 너비 조절 ───
  const onWidthDown = (e: React.PointerEvent) => {
    e.preventDefault();
    const x0 = e.clientX, w0 = layout.width;
    document.body.style.userSelect = 'none';
    track(ev => setLayout(l => ({ ...l, width: Math.min(MAX_W, Math.max(MIN_W, w0 - (ev.clientX - x0))) })), () => {});
  };

  const byId = Object.fromEntries(panels.map(p => [p.id, p.node]));
  return (
    <div className="home-side" style={{ width: layout.width }}>
      <div className="side-width-handle" title="끌어서 너비 조절 (두 번 누르면 원래대로)"
        onPointerDown={onWidthDown} onDoubleClick={() => setLayout(l => ({ ...l, width: DEFAULT_W }))} />
      {layout.order.map((id, i) => {
        const h = layout.heights[id];
        const next = layout.order[i + 1];
        return (
          <React.Fragment key={id}>
            <div ref={el => { slots.current[id] = el; }}
              className={`side-slot ${h ? 'fixed' : ''} ${dragging === id ? 'dragging' : ''}`}
              style={h ? { height: h } : undefined}
              onPointerDown={e => onPanelDown(e, id)}>
              {byId[id]}
            </div>
            {next && (
              <div className="side-gap" title="끌어서 크기 조절 (두 번 누르면 원래대로)"
                onPointerDown={e => onGapDown(e, id, next)} onDoubleClick={() => resetHeights(id, next)} />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};
