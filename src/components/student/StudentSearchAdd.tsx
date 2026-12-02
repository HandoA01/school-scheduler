import React, { useMemo, useRef, useState, useEffect } from 'react';
import { Search, UserPlus } from 'lucide-react';
import type { FullStudent } from '../../pages/studentDetail/common';
import QuickAddStudentModal from './QuickAddStudentModal';

// 학생 이름 검색 입력칸(돋보기) + 결과 드롭다운 + 옆에 학생 추가(UserPlus) 버튼.
// 프로그램 참여자 목록의 검색 UI를 공용화한 것. 추가 버튼은 빠른 추가 팝업을 연다.
// 키보드: ↑/↓로 결과 이동(처음엔 첫 결과), 엔터로 추가, Esc로 닫기

// badge: 학생이 아닌 항목(예: 담임교사)의 오른쪽 설명. 없으면 '학년-반'
export type StudentLike = { id: string; name: string; grade: string; cls: string; num?: string; badge?: string; pickDetail?: string };

interface Props {
  students: StudentLike[];
  excludeIds?: string[];                 // 이미 선택된 학생 (결과에서 제외)
  onPick: (student: StudentLike) => void; // 결과 클릭 시
  onCreated?: (student: FullStudent) => void; // 빠른 추가로 새로 만든 학생 (부모 목록에 병합용)
  placeholder?: string;
  disabled?: boolean;
  initialQuery?: string;                 // 이미 정해진 학생이 있을 때 검색칸에 이름을 채워 둔다
}

const StudentSearchAdd: React.FC<Props> = ({ students, excludeIds = [], onPick, onCreated, placeholder = '이름 검색...', disabled, initialQuery = '' }) => {
  const [query, setQuery] = useState(initialQuery);
  const [open, setOpen] = useState(false);
  const [quickAdd, setQuickAdd] = useState(false);
  // 이 창에서 방금 추가한 학생 - 부모 목록이 갱신되기 전까지 검색에 함께 노출
  const [extra, setExtra] = useState<StudentLike[]>([]);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0); // 방향키로 고른 결과

  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const pool = useMemo(() => [...students, ...extra], [students, extra]);
  const results = useMemo(() => {
    const q = query.trim();
    if (!q) return [];
    return pool.filter(s => s.name?.includes(q) && !excludeIds.includes(s.id)).slice(0, 8);
  }, [query, pool, excludeIds]);

  useEffect(() => { setActive(0); }, [query]);

  const pick = (s: StudentLike) => { onPick(s); setQuery(''); setOpen(false); };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') { setOpen(false); return; }
    if (!open || results.length === 0) {
      if (e.key === 'ArrowDown' && results.length) { e.preventDefault(); setOpen(true); }
      return;
    }
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(i => (i + 1) % results.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(i => (i - 1 + results.length) % results.length); }
    else if (e.key === 'Enter') {
      // 한글 조합 중 엔터도 그대로 추가한다. 추가하면 검색칸이 비어 결과가 없어지므로 엔터가 한 번 더 와도 두 번 추가되지 않는다
      e.preventDefault();
      pick(results[Math.min(active, results.length - 1)]);
    }
  };

  return (
    <div ref={wrapRef} style={{ display: 'flex', gap: 6, position: 'relative' }}>
      <div style={{ position: 'relative', flex: 1 }}>
        <Search size={12} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
        <input value={query} disabled={disabled}
          onChange={e => { setQuery(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={onKeyDown}
          placeholder={placeholder}
          style={{ width: '100%', background: 'var(--surface-th)', border: '1px solid var(--surface-th)', borderRadius: 6, padding: '8px 12px 8px 30px', fontSize: 11, color: 'var(--text)', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
        {open && results.length > 0 && (
          <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, marginTop: 2, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, zIndex: 30, boxShadow: '0 4px 12px rgba(0,0,0,.1)', overflow: 'hidden' }}>
            {results.map((s, i) => (
              <div key={s.id} onClick={() => pick(s)} onMouseEnter={() => setActive(i)}
                style={{ padding: '7px 12px', fontSize: 11, cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text)',
                  background: i === active ? 'var(--row-selected, #EBF2FF)' : 'var(--surface)' }}>
                <span style={{ fontWeight: 500 }}>{s.name}</span>
                <span style={{ color: s.badge ? '#2e7d32' : 'var(--text-muted)', fontSize: 10 }}>{s.badge ?? `${s.grade}-${s.cls}`}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <button type="button" onClick={() => setQuickAdd(true)} disabled={disabled} title="명단에 없는 학생 추가"
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 34, flexShrink: 0, border: '1px solid var(--border)', borderRadius: 7, background: 'var(--surface)', color: 'var(--primary)', cursor: disabled ? 'default' : 'pointer' }}>
        <UserPlus size={16} />
      </button>

      {quickAdd && (
        <QuickAddStudentModal
          initialName={query}
          onClose={() => setQuickAdd(false)}
          onCreated={s => { setExtra(p => [...p, s]); onCreated?.(s); onPick(s); setQuery(''); setOpen(false); setQuickAdd(false); }}
        />
      )}
    </div>
  );
};

export default StudentSearchAdd;
