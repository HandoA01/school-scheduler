import React from 'react';

interface Props {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  showState?: boolean; // 옆에 '사용 / 사용 안 함' 글자
}

const ToggleSwitch: React.FC<Props> = ({ checked, onChange, disabled, showState }) => showState ? (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-8)' }}>
    <ToggleSwitch checked={checked} onChange={onChange} disabled={disabled} />
    <span style={{ fontSize: 'var(--fs-9)', color: checked ? 'var(--text)' : 'var(--text-muted)' }}>{checked ? '사용' : '사용 안 함'}</span>
  </span>
) : (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    disabled={disabled}
    onClick={() => !disabled && onChange(!checked)}
    style={{
      width: 36, height: 20, borderRadius: 'var(--r-10)', border: 'none', padding: 'var(--sp-2)',
      background: checked ? 'var(--primary)' : 'var(--gray-300)',
      cursor: disabled ? 'default' : 'pointer',
      position: 'relative', flexShrink: 0, transition: 'background 0.15s',
      opacity: disabled ? 0.5 : 1,
    }}>
    <span style={{
      display: 'block', width: 16, height: 16, borderRadius: '50%', background: 'var(--surface)',
      boxShadow: '0 1px 2px rgba(0,0,0,0.25)',
      transform: checked ? 'translateX(16px)' : 'translateX(0)',
      transition: 'transform var(--m-dur, 0.15s) var(--m-ease, ease)', // 움직임 설정에 따라 말랑하게
    }} />
  </button>
);

export default ToggleSwitch;
