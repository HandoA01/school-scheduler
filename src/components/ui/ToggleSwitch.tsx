import React from 'react';

interface Props {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

const ToggleSwitch: React.FC<Props> = ({ checked, onChange, disabled }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    disabled={disabled}
    onClick={() => !disabled && onChange(!checked)}
    style={{
      width: 36, height: 20, borderRadius: 10, border: 'none', padding: 2,
      background: checked ? '#2A6EF0' : '#d1d5db',
      cursor: disabled ? 'default' : 'pointer',
      position: 'relative', flexShrink: 0, transition: 'background 0.15s',
      opacity: disabled ? 0.5 : 1,
    }}>
    <span style={{
      display: 'block', width: 16, height: 16, borderRadius: '50%', background: '#fff',
      boxShadow: '0 1px 2px rgba(0,0,0,0.25)',
      transform: checked ? 'translateX(16px)' : 'translateX(0)',
      transition: 'transform 0.15s',
    }} />
  </button>
);

export default ToggleSwitch;
