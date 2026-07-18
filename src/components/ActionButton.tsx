import React from 'react';

export type ActionButtonVariant = 'primary' | 'secondary' | 'danger' | 'warning';

const VARIANT_STYLES: Record<ActionButtonVariant, React.CSSProperties> = {
  primary:   { background: '#2A6EF0', color: '#fff', border: 'none' },
  secondary: { background: '#fff', color: 'var(--text)', border: '1px solid #E7E7ED' },
  danger:    { background: '#fff', color: '#ef4444', border: '1px solid #fecaca' },
  warning:   { background: '#fff', color: '#c2410c', border: '1px solid #fed7aa' },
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
    style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
      padding: '7px 16px', borderRadius: 8, fontSize: 14, fontWeight: 600,
      cursor: disabled ? 'default' : 'pointer', fontFamily: 'inherit',
      opacity: disabled ? 0.6 : 1,
      ...VARIANT_STYLES[variant],
      ...style,
    }}>
    {children}
  </button>
);

export default ActionButton;
