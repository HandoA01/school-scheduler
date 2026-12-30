import React from 'react';

export type ActionButtonVariant = 'primary' | 'secondary' | 'danger' | 'warning';

const VARIANT_STYLES: Record<ActionButtonVariant, React.CSSProperties> = {
  primary:   { background: 'var(--primary)', color: 'var(--on-primary)', border: 'none' },
  secondary: { background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' },
  danger:    { background: 'var(--surface)', color: 'var(--danger)', border: '1px solid var(--danger-border)' },
  warning:   { background: 'var(--surface)', color: 'var(--warning)', border: '1px solid var(--warning-border)' },
};

interface Props {
  variant?: ActionButtonVariant;
  onClick?: () => void;
  disabled?: boolean;
  type?: 'button' | 'submit';
  title?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

export const ActionButton: React.FC<Props> = ({ variant = 'secondary', onClick, disabled, type = 'button', title, style, children }) => (
  <button
    type={type}
    onClick={onClick}
    disabled={disabled}
    title={title}
    className="action-btn" // base.css 움직임(마우스 올리면 살짝 떠오름)
    style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 'var(--sp-5)',
      padding: 'var(--sp-7) var(--sp-20)', borderRadius: 'var(--r-8)', fontSize: 'var(--fs-10)', fontWeight: 600,
      cursor: disabled ? 'default' : 'pointer', fontFamily: 'inherit',
      opacity: disabled ? 0.6 : 1,
      ...VARIANT_STYLES[variant],
      ...style,
    }}>
    {children}
  </button>
);

export default ActionButton;
