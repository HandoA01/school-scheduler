import React from 'react';
import ActionButton, { type ActionButtonVariant } from './ActionButton';

// 네이티브 confirm() 대신 쓰는 복실이 스타일 확인창 (둥근 카드 + ActionButton).
// confirm()과 달리 동기적으로 결과를 안 돌려주므로, 쓰는 쪽에서 open state를 직접 관리해야 함.

interface Props {
  open: boolean;
  title?: string;
  message: string;
  barColor?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: ActionButtonVariant; // 삭제처럼 파괴적인 확인이면 'warning', 그 외엔 상단 바 색과 맞춰 'primary' 추천
  cancelVariant?: ActionButtonVariant;
  hideCancel?: boolean; // alert()처럼 확인 버튼 하나만 필요할 때
  extra?: { label: string; onClick: () => void }; // 맨 앞 파란 버튼 하나 더 (예: 저장하고 닫기)
  onConfirm: () => void;
  onCancel?: () => void;
}

const ConfirmDialog: React.FC<Props> = ({ open, title = '알림', message, barColor = 'var(--primary)', confirmLabel = '확인', cancelLabel = '취소', confirmVariant = 'warning', cancelVariant = 'secondary', hideCancel, extra, onConfirm, onCancel }) => {
  if (!open) return null;
  return (
    <div onClick={() => (onCancel ?? onConfirm)()}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 4000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div onClick={e => e.stopPropagation()}
        style={{ background: 'var(--surface)', borderRadius: 'var(--r-18)', width: extra ? 460 : 360, boxShadow: '0 12px 40px rgba(0,0,0,.22)', overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-8)', padding: 'var(--sp-16) var(--sp-20)', borderBottom: '1px solid var(--divider)' }}>
          <div style={{ width: 5, height: 18, background: barColor, borderRadius: 'var(--r-3)' }} />
          <span style={{ fontSize: 'var(--fs-11)', fontWeight: 700, color: 'var(--text)' }}>{title}</span>
        </div>
        <div style={{ padding: 'var(--sp-22) var(--sp-24)', fontSize: 'var(--fs-11)', color: 'var(--text)', lineHeight: 1.6, textAlign: 'center', whiteSpace: 'pre-line' }}>{message}</div>
        <div style={{ display: 'flex', gap: 'var(--sp-8)', padding: '0 var(--sp-20) var(--sp-20)' }}>
          {extra && <ActionButton variant="primary" onClick={extra.onClick} style={{ flex: 1, justifyContent: 'center' }}>{extra.label}</ActionButton>}
          <ActionButton variant={confirmVariant} onClick={onConfirm} style={{ flex: 1, justifyContent: 'center' }}>{confirmLabel}</ActionButton>
          {!hideCancel && <ActionButton variant={extra ? 'secondary' : cancelVariant} onClick={onCancel} style={{ flex: 1, justifyContent: 'center' }}>{cancelLabel}</ActionButton>}
        </div>
      </div>
    </div>
  );
};

export default ConfirmDialog;

// 저장 안 한 내용이 있을 때 묻는 창. 글을 안 읽고 파란 버튼을 눌러도 적은 게 사라지지 않게,
// 버리기는 빨간 테두리 버튼에 '저장 안 하고'를 붙이고 파란 버튼은 돌아가기(또는 extra로 저장하고 닫기)로 둔다
export const discardProps = (verb: '닫기' | '이동') => ({
  message: '저장하지 않은 내용이 있어요.\n저장하지 않으면 지금 적은 내용이 사라져요.',
  confirmLabel: `저장 안 하고 ${verb}`, confirmVariant: 'danger' as const,
  cancelLabel: '돌아가기', cancelVariant: 'primary' as const,
});
