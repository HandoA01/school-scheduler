import React from 'react';

// 공용 박스형 탭 (설정 화면 일반/교직원 같은 페이지 안 큰 탭)
export function Tabs<K extends string>({ tabs, value, onChange }: { tabs: ReadonlyArray<readonly [K, string]>; value: K; onChange: (k: K) => void }) {
  return (
    <div style={{ display: 'flex', gap: 'var(--sp-6)' }}>
      {tabs.map(([key, label]) => {
        const on = value === key;
        return (
          <button key={key} type="button" onClick={() => onChange(key)} style={{
            minWidth: 120, padding: 'var(--sp-9) var(--sp-20)', borderRadius: 'var(--r-8)', fontSize: 'var(--fs-11)', fontWeight: on ? 700 : 500,
            fontFamily: 'inherit', cursor: 'pointer',
            background: on ? 'var(--primary)' : 'var(--surface)', color: on ? 'var(--on-primary)' : 'var(--text)',
            border: `1px solid ${on ? 'var(--primary)' : 'var(--border)'}`,
          }}>{label}</button>
        );
      })}
    </div>
  );
}

export default Tabs;
