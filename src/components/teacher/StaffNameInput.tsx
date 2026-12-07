import React, { useEffect, useMemo, useRef, useState } from 'react';
import { auth } from '../../firebase';
import { loadTeacherRoster } from '../../lib/teacherRoster';
import { loadStaffRoster, staffOptions, type StaffOption } from '../../lib/staffRoster';
import { currentSchoolYear } from '../../lib/schoolYear';

// 교사 이름을 적는 자유 입력칸 (협의회 참석자, 가정방문 동행자).
// 쉼표로 나눈 마지막 단어를 이름이나 직책(교감, 담임, 2학년, 2-3)으로 설정의 교직원 명단에서 찾아 추천한다.
// 고르면 '교감 김OO'처럼 들어가고, 명단에 없는 사람(타학교 교사 등)은 그냥 글자 그대로 입력된다.
// 키보드: ↑/↓ 이동, 엔터 선택, Esc 닫기

interface Props {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  style?: React.CSSProperties;
}

const StaffNameInput: React.FC<Props> = ({ value, onChange, placeholder, style }) => {
  const [options, setOptions] = useState<StaffOption[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    Promise.all([loadTeacherRoster(uid), loadStaffRoster(uid)])
      .then(([hr, st]) => setOptions(staffOptions(hr, st, currentSchoolYear())))
      .catch(() => setOptions([]));
  }, []);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const cut = value.lastIndexOf(',') + 1;
  const token = value.slice(cut).trim();
  const results = useMemo(
    () => (token ? options.filter(o => o.keys.includes(token) && !value.includes(`${o.detail} ${o.name}`)).slice(0, 8) : []),
    [token, options, value],
  );
  useEffect(() => { setActive(0); }, [token]);

  const pick = (o: StaffOption) => {
    onChange(`${value.slice(0, cut)}${cut ? ' ' : ''}${o.detail} ${o.name}`);
    setOpen(false);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || !results.length) return;
    if (e.key === 'Escape') setOpen(false);
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive(i => (i + 1) % results.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(i => (i - 1 + results.length) % results.length); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(results[Math.min(active, results.length - 1)]); }
  };

  return (
    <div ref={wrapRef} style={{ position: 'relative', flex: 1, minWidth: 0, display: 'flex' }}>
      <input value={value} placeholder={placeholder} onKeyDown={onKeyDown}
        onChange={e => { onChange(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
        style={{ ...style, width: '100%' }} />
      {open && results.length > 0 && (
        <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, minWidth: 180, marginTop: 2, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, zIndex: 30, boxShadow: '0 4px 12px rgba(0,0,0,.1)', overflow: 'hidden' }}>
          {results.map((o, i) => (
            <div key={o.id} onMouseDown={e => { e.preventDefault(); pick(o); }} onMouseEnter={() => setActive(i)}
              style={{ padding: '7px 12px', fontSize: 11, cursor: 'pointer', display: 'flex', justifyContent: 'space-between', gap: 8, color: 'var(--text)',
                background: i === active ? 'var(--row-selected, #EBF2FF)' : 'var(--surface)' }}>
              <span style={{ fontWeight: 500 }}>{o.name}</span>
              <span style={{ color: '#2e7d32', fontSize: 10 }}>{o.detail}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default StaffNameInput;
