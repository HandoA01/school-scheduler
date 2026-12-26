import React from 'react';

// 오래 걸리는 작업(엑셀 불러오기·저장) 중 화면 가운데 흰 창에 파란 동그라미가 돈다 — 멈춘 게 아니라 준비 중인 걸 알 수 있게.
// 다른 창(미리보기 등) 위에 뜨고, 누르거나 닫을 수 없다(작업이 끝나면 쓰는 쪽에서 open=false)
export const Spinner: React.FC<{ size?: number }> = ({ size = 36 }) => <div className="boksil-spinner" style={{ width: size, height: size }} />;

// 화면을 그린 뒤 무거운 작업을 시작해야 창이 먼저 보인다: setLoading(...) 다음에 await paint()
export const paint = () => new Promise<void>(r => requestAnimationFrame(() => setTimeout(r, 0)));

const LoadingPopup: React.FC<{ open: boolean; message?: string }> = ({ open, message = '불러오는 중이에요' }) => {
  if (!open) return null;
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.25)', zIndex: 5000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div role="status" style={{ background: 'var(--surface)', borderRadius: 'var(--r-18)', padding: 'var(--sp-24) var(--sp-28)', boxShadow: '0 12px 40px rgba(0,0,0,.22)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--sp-14)', minWidth: 220 }}>
        <Spinner />
        <div style={{ fontSize: 'var(--fs-11)', fontWeight: 600, color: 'var(--text)', textAlign: 'center', whiteSpace: 'pre-line' }}>{message}</div>
        <div style={{ fontSize: 'var(--fs-9)', color: 'var(--text-muted)' }}>자료가 많으면 조금 걸려요. 잠시만 기다려 주세요.</div>
      </div>
    </div>
  );
};

export default LoadingPopup;
