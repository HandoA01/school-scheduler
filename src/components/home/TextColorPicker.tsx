import React from 'react';
import { usePopover } from './GradePicker';

// 학사일정 글자 색. 사용자가 고르는 구분색이라 테마 토큰을 쓰지 않는다 (색 키만 저장)
export const TEXT_COLORS: Record<string, { label: string; color: string }> = {
  red:    { label: '빨강', color: '#e03131' },
  orange: { label: '주황', color: '#e8590c' },
  green:  { label: '초록', color: '#2f9e44' },
  blue:   { label: '파랑', color: '#1c7ed6' },
  purple: { label: '보라', color: '#7048e8' },
  pink:   { label: '분홍', color: '#d6336c' },
  gray:   { label: '회색', color: '#868e96' },
};
export const textColorOf = (key?: string) => (key ? TEXT_COLORS[key]?.color : undefined);

interface Props { value?: string; onChange: (key: string | undefined) => void }

export const TextColorPicker: React.FC<Props> = ({ value, onChange }) => {
  const { pos, btn, pop, toggle, close } = usePopover(90);
  const pick = (key?: string) => { onChange(key); close(); };
  return (
    <>
      <button ref={btn} type="button" className="text-color-btn" onClick={toggle} title="글자 색">
        <span style={{ color: textColorOf(value) ?? 'var(--text)' }}>가</span>
        <i style={{ background: textColorOf(value) ?? 'var(--border)' }} />
      </button>
      {pos && (
        <div ref={pop} className="grade-picker-pop text-color-pop" style={{ left: pos.left, top: pos.top }}>
          <button type="button" className={`text-color-swatch none ${!value ? 'on' : ''}`} onClick={() => pick(undefined)} title="기본">가</button>
          {Object.entries(TEXT_COLORS).map(([key, c]) => (
            <button key={key} type="button" className={`text-color-swatch ${value === key ? 'on' : ''}`} title={c.label}
              style={{ color: c.color }} onClick={() => pick(key)}>가</button>
          ))}
        </div>
      )}
    </>
  );
};
