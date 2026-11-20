import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, RefreshCw } from 'lucide-react';
import { findBoards, loadFeed, type FeedItem } from '../../lib/schoolFeed';
import { openExternal } from '../../lib/storage';
import type { useSchoolLink } from '../../hooks/useSchoolLink';

type Props = ReturnType<typeof useSchoolLink>;

const REFRESH_MS = 30 * 60 * 1000; // 학교 서버에 부담 주지 않게 30분마다만 확인
const fmt = (t: number) => { const d = new Date(t); return `${d.getMonth() + 1}.${d.getDate()}`; };

export const SchoolBoardPanel: React.FC<Props> = ({ link, candidates, status, save, choose, reset, retry }) => {
  const [items, setItems] = useState<FeedItem[] | null>(null);
  const [seenBefore, setSeenBefore] = useState(0);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(0);
  const [idx, setIdx] = useState(0);  // 지금 보는 게시판 (가정통신문, 공지사항)
  const boards = link?.boards ?? [];
  const board = boards[idx];

  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), REFRESH_MS);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!link) return;
    let alive = true;
    (async () => {
      try {
        setError(false);
        // 게시판 주소는 처음 한 번만 찾는다. 못 찾으면 []로 저장해 다시 찾지 않는다
        if (!link.boards) {
          const found = link.homepage ? await findBoards(link.homepage).catch(() => []) : [];
          await save({ ...link, boards: found });
          return; // link가 바뀌어 이 effect가 다시 돈다
        }
        if (!board) { setItems([]); return; }
        setItems(null);
        const list = await loadFeed(board.feedUrl);
        if (!alive) return;
        setSeenBefore(board.lastSeenAt ?? 0);
        setItems(list);
        const newest = Math.max(0, ...list.map(i => i.time));
        if (newest > (board.lastSeenAt ?? 0)) {
          save({ ...link, boards: link.boards.map((b, i) => (i === idx ? { ...b, lastSeenAt: newest } : b)) });
        }
      } catch { if (alive) setError(true); }
    })();
    return () => { alive = false; };
  // lastSeenAt만 바뀐 경우엔 다시 불러오지 않는다
  }, [link?.schoolCode, link?.boards === undefined, idx, tick]);

  const body = () => {
    if (status === 'loading') return <p className="no-schedule">학교 정보를 불러오는 중…</p>;
    if (status === 'error') return <p className="no-schedule">학교 정보를 불러오지 못했습니다. 인터넷 연결을 확인해 주세요. <button className="link-btn" onClick={retry}>다시 시도</button></p>;
    if (status === 'notfound') return <p className="no-schedule">가입할 때 입력한 학교 이름으로 학교를 찾지 못했습니다.</p>;
    if (status === 'choose') return (
      <div className="school-choices">
        <p className="panel-label">같은 이름의 학교가 여러 곳이에요. 우리 학교를 골라 주세요.</p>
        {candidates.map(c => (
          <button key={c.atptCode + c.schoolCode} className="school-choice" onClick={() => choose(c)}>
            <strong>{c.schoolName}</strong>
            <span>{c.region} · {c.address}</span>
          </button>
        ))}
      </div>
    );
    if (error) return <p className="no-schedule">가정통신문을 불러오지 못했습니다.</p>;
    if (!items) return <p className="no-schedule">불러오는 중…</p>;
    if (!board) return <p className="no-schedule">학교 홈페이지에서 가정통신문 게시판을 찾지 못했습니다. 위의 홈페이지 버튼으로 확인해 주세요.</p>;
    if (items.length === 0) return <p className="no-schedule">올라온 글이 없습니다</p>;
    return (
      <ul className="board-list">
        {items.slice(0, 7).map(i => (
          <li key={i.link}>
            <button className="board-item" onClick={() => openExternal(i.link)} title={i.title}>
              {seenBefore > 0 && i.time > seenBefore && <span className="board-new">N</span>}
              <span className="board-title">{i.title}</span>
              <span className="board-date">{fmt(i.time)}</span>
            </button>
          </li>
        ))}
      </ul>
    );
  };

  const pageUrl = board?.boardUrl || link?.homepage;
  const move = (d: number) => setIdx(i => (i + d + boards.length) % boards.length);
  return (
    <section className="side-card">
      <div className="side-card-header">
        {boards.length > 1 ? (
          <div className="board-switch">
            <button className="icon-btn" title="이전 게시판" onClick={() => move(-1)}><ChevronLeft size={16} /></button>
            <h3>{board?.name}</h3>
            <button className="icon-btn" title="다음 게시판" onClick={() => move(1)}><ChevronRight size={16} /></button>
          </div>
        ) : <h3>{board?.name ?? '가정통신문'}</h3>}
        <div style={{ display: 'flex', gap: 'var(--sp-4)' }}>
          {board && <button className="icon-btn" title="새로고침" onClick={() => setTick(t => t + 1)}><RefreshCw size={14} /></button>}
          {pageUrl && <button className="icon-btn" title="홈페이지에서 보기" onClick={() => openExternal(pageUrl)}><ExternalLink size={14} /></button>}
        </div>
      </div>
      {body()}
      {link && (
        <div className="side-card-foot">
          {link.schoolName} ({link.region})
          <button className="link-btn" onClick={reset}>학교 다시 찾기</button>
        </div>
      )}
    </section>
  );
};
