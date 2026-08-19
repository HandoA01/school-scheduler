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
  hideCancel?: boolean; // alert()처럼 확인 버튼 하나만 필요할 때
  onConfirm: () => void;
  onCancel?: () => void;
}

const ConfirmDialog: React.FC<Props> = ({ open, title = '알림', message, barColor = '#2A6EF0', confirmLabel = '확인', cancelLabel = '취소', confirmVariant = 'warning', hideCancel, onConfirm, onCancel }) => {
  if (!open) return null;
  return (
    <div onClick={() => (onCancel ?? onConfirm)()}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 4000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div onClick={e => e.stopPropagation()}
        style={{ background: '#fff', borderRadius: 18, width: 360, boxShadow: '0 12px 40px rgba(0,0,0,.22)', overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '16px 20px', borderBottom: '1px solid #F0F1F5' }}>
          <div style={{ width: 5, height: 18, background: barColor, borderRadius: 3 }} />
          <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>{title}</span>
        </div>
        <div style={{ padding: '22px 24px', fontSize: 15, color: 'var(--text)', lineHeight: 1.6, textAlign: 'center', whiteSpace: 'pre-line' }}>{message}</div>
        <div style={{ display: 'flex', gap: 8, padding: '0 20px 20px' }}>
          <ActionButton variant={confirmVariant} onClick={onConfirm} style={{ flex: 1, justifyContent: 'center' }}>{confirmLabel}</ActionButton>
          {!hideCancel && <ActionButton variant="secondary" onClick={onCancel} style={{ flex: 1, justifyContent: 'center' }}>{cancelLabel}</ActionButton>}
        </div>
      </div>
    </div>
  );
};

export default ConfirmDialog;
