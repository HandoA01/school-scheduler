import React, { useEffect, useRef, useState } from 'react';

// 달력 오른쪽 창 묶음. 창을 꾹 누르고 끌면 순서가 바뀌고, 달력과의 틈을 끌면 너비가 바뀐다(두 번 누르면 원래대로).
// 창 아래 틈을 끌면 그 창 높이가 바뀌고(넘치는 내용은 창 안에서 스크롤), 두 번 누르면 내용만큼으로 돌아간다.
// fillId 창(가정통신문)은 남는 높이를 써서 묶음이 달력 높이에 맞춰진다. 그 창 아래 틈은 바로 아래 창 높이를 바꾼다.
// 배치는 이 PC(localStorage)에 저장한다.
interface Layout { order: string[]; width: number; heights: Record<string, number> }

const KEY = 'home-side-layout';
const LONG_PRESS_MS = 400;
const MIN_W = 260, MAX_W = 640, DEFAULT_W = 340, MIN_H = 80, MAX_H = 900;

const loadLayout = (ids: string[]): Layout => {
  let saved: Partial<Layout> = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch {}
  // 저장 뒤에 창이 추가/삭제됐을 수 있어 맞춰 준다
  const order = (saved.order ?? []).filter(id => ids.includes(id));
  return { order: [...order, ...ids.filter(id => !order.includes(id))], width: saved.width ?? DEFAULT_W, heights: saved.heights ?? {} };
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

export const SideStack: React.FC<{ panels: { id: string; node: React.ReactNode }[]; fillId?: string }> = ({ panels, fillId }) => {
  const ids = panels.map(p => p.id);
  const [layout, setLayout] = useState(() => loadLayout(ids));
  const [dragging, setDragging] = useState<string | null>(null);
  const slots = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(layout)); }, [layout]);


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

  // ─── 달력과의 틈 끌어서 너비 조절 ───
  const onWidthDown = (e: React.PointerEvent) => {
    e.preventDefault();
    const x0 = e.clientX, w0 = layout.width;
    document.body.style.userSelect = 'none';
    track(ev => setLayout(l => ({ ...l, width: Math.min(MAX_W, Math.max(MIN_W, w0 - (ev.clientX - x0))) })), () => {});
  };

  // ─── 창 아래 틈 끌어서 높이 조절 ───
  // target: 바꿀 창, sign: 아래로 끌 때 커지면 1, 작아지면 -1 (가정통신문 아래 틈은 아래 창을 바꾸므로 -1)
  const onHeightDown = (e: React.PointerEvent, target: string, sign: number) => {
    e.preventDefault(); e.stopPropagation();
    const y0 = e.clientY, h0 = slots.current[target]?.getBoundingClientRect().height ?? 200;
    // 묶음이 달력보다 길어지지 않게: 키울 수 있는 만큼 = 가정통신문이 최소 높이까지 줄어들 수 있는 만큼
    const fill = fillId ? slots.current[fillId] : null;
    const room = fill ? Math.max(0, fill.getBoundingClientRect().height - parseFloat(getComputedStyle(fill).minHeight || '0')) : MAX_H;
    const max = Math.min(MAX_H, h0 + room);
    document.body.style.userSelect = 'none';
    track(ev => setLayout(l => ({ ...l, heights: { ...l.heights, [target]: Math.round(Math.min(max, Math.max(MIN_H, h0 + sign * (ev.clientY - y0)))) } })), () => {});
  };
  const resetHeight = (target: string) => setLayout(l => { const { [target]: _, ...heights } = l.heights; return { ...l, heights }; });

  const byId = Object.fromEntries(panels.map(p => [p.id, p.node]));
  return (
    <div className="home-side" style={{ width: layout.width }}>
      <div className="side-width-handle" title="끌어서 너비 조절 (두 번 누르면 원래대로)"
        onPointerDown={onWidthDown} onDoubleClick={() => setLayout(l => ({ ...l, width: DEFAULT_W }))} />
      {layout.order.map((id, i) => {
        const next = layout.order[i + 1];
        const [target, sign] = id === fillId ? [next, -1] : [id, 1];
        const height = id === fillId ? undefined : layout.heights[id];
        return (
          <div key={id} data-tour={`side-${id}`} ref={el => { slots.current[id] = el; }}
            className={`side-slot ${id === fillId ? 'fill' : ''} ${height ? 'sized' : ''} ${dragging === id ? 'dragging' : ''}`}
            style={height ? { height } : undefined}
            onPointerDown={e => onPanelDown(e, id)}>
            {byId[id]}
            {target && (
              <div className="side-height-handle" title="끌어서 높이 조절 (두 번 누르면 원래대로)"
                onPointerDown={e => onHeightDown(e, target, sign)} onDoubleClick={() => resetHeight(target)} />
            )}
          </div>
        );
      })}
    </div>
  );
};
