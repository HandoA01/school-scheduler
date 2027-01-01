import React from 'react';
import { Search, User } from 'lucide-react';

// 검색창 기본 디자인 (자원연계 페이지 기준) — 구분 체크박스는 CheckBtn, 텍스트 검색칸은 SearchInput으로 통일한다.

export const CheckBtn: React.FC<{ active: boolean; onClick: () => void; children: React.ReactNode }> = ({ active, onClick, children }) => (
  <button onClick={onClick} style={{
    display: 'inline-flex', alignItems: 'center', gap: 5, padding: '4px 10px', whiteSpace: 'nowrap', flexShrink: 0,
    borderRadius: 6, fontSize: 11, cursor: 'pointer', fontFamily: 'inherit',
    border: `1.5px solid ${active ? 'var(--primary)' : 'rgba(17,17,17,0.14)'}`,
    background: 'var(--surface)', color: 'var(--text)',
  }}>
    <span style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      width: 12, height: 12, borderRadius: 2, flexShrink: 0,
      background: active ? 'var(--primary)' : 'transparent',
      border: `1.5px solid ${active ? 'var(--primary)' : 'rgba(17,17,17,0.14)'}`,
    }}>
      {active && (
        <svg width="8" height="6" viewBox="0 0 8 6" fill="none">
          <path d="M1 3L2.8 5L7 1" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
    {children}
  </button>
);

const searchInputS: React.CSSProperties = {
  padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 7,
  fontSize: 11, color: 'var(--text)', background: 'var(--surface)', outline: 'none', fontFamily: 'inherit',
};

export const SearchInput: React.FC<{ value: string; onChange: (v: string) => void; placeholder?: string }> = ({ value, onChange, placeholder = '입력' }) => (
  <div style={{ position: 'relative', flex: 1 }}>
    <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
      style={{ ...searchInputS, width: '100%', paddingRight: 46, boxSizing: 'border-box' }} />
    <div style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', display: 'flex', gap: 4, color: 'var(--text-muted)', pointerEvents: 'none' }}>
      <Search size={13} />
      <User size={13} />
    </div>
  </div>
);
