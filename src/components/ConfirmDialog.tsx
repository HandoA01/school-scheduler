import React from 'react';
import ActionButton from './ActionButton';

// 네이티브 confirm() 대신 쓰는 복실이 스타일 확인창 (둥근 카드 + ActionButton).
// confirm()과 달리 동기적으로 결과를 안 돌려주므로, 쓰는 쪽에서 open state를 직접 관리해야 함.

interface Props {
  open: boolean;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

const ConfirmDialog: React.FC<Props> = ({ open, message, confirmLabel = '확인', cancelLabel = '취소', onConfirm, onCancel }) => {
  if (!open) return null;
  return (
    <div onClick={onCancel}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 4000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div onClick={e => e.stopPropagation()}
        style={{ background: '#fff', borderRadius: 18, padding: '28px 26px 22px', width: 360, boxShadow: '0 12px 40px rgba(0,0,0,.22)', display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ fontSize: 15.5, color: 'var(--text)', lineHeight: 1.5, textAlign: 'center', whiteSpace: 'pre-line' }}>{message}</div>
        <div style={{ display: 'flex', gap: 8 }}>
          <ActionButton variant="secondary" onClick={onCancel} style={{ flex: 1, justifyContent: 'center' }}>{cancelLabel}</ActionButton>
          <ActionButton variant="warning" onClick={onConfirm} style={{ flex: 1, justifyContent: 'center' }}>{confirmLabel}</ActionButton>
        </div>
      </div>
    </div>
  );
};

export default ConfirmDialog;
