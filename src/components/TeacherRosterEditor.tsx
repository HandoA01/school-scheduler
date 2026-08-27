import React, { useState } from 'react';
import type { TeacherRosterEntry } from '../types';

// 학년도·학년·반별 담임교사 명단을 편집하는 공용 표.
// 학생세부정보의 담임교사 플라이아웃과 설정 화면에서 같이 쓴다.
// 명단은 학교(사용자) 공용이라 한 곳에서 고치면 다른 화면에도 바로 반영된다.

interface Props {
  roster: TeacherRosterEntry[];
  onUpsert: (year: number, grade: number, cls: number, teacher: string) => void;
  defaultYear?: number;
  /** 표 글자 크기 (플라이아웃은 크게, 설정은 기본) */
  fontSize?: number;
  /** 표와 추가칸을 가운데로 모은다 (온보딩처럼 가운데 정렬된 화면용) */
  centered?: boolean;
  /** 중복 학급처럼 알려줄 일이 있을 때. 없으면 표 아래에 문구로 보여준다 */
  onNotify?: (message: string) => void;
}

const thS = (fs: number): React.CSSProperties => ({
  padding: '4px 6px', background: '#F4F6FA', border: '1px solid #E7E7ED',
  fontSize: fs - 1.5, color: 'var(--text-muted)', fontWeight: 600, textAlign: 'center', whiteSpace: 'nowrap',
});
const tdS = (fs: number): React.CSSProperties => ({
  padding: '4px 6px', border: '1px solid #E7E7ED', fontSize: fs, textAlign: 'center', color: 'var(--text)',
});
const inputS = (fs: number): React.CSSProperties => ({
  border: '1px solid #E7E7ED', borderRadius: 6, background: '#fff', outline: 'none',
  fontFamily: 'inherit', color: 'var(--text)', fontSize: fs, padding: '4px 7px', boxSizing: 'border-box',
});
const addBtnS: React.CSSProperties = {
  padding: '4px 10px', cursor: 'pointer', border: '1px dashed #E7E7ED', borderRadius: 6,
  background: '#fff', color: 'var(--text-muted)', fontFamily: 'inherit',
};

const TeacherRosterEditor: React.FC<Props> = ({ roster, onUpsert, defaultYear, fontSize = 14, centered = false, onNotify }) => {
  const [warn, setWarn] = useState('');
  const [newGrade, setNewGrade] = useState('');
  const [newCls, setNewCls] = useState('');
  const [newYear, setNewYear] = useState('');
  const [extraYears, setExtraYears] = useState<number[]>([]);

  const rows = Array.from(new Set(roster.map(e => `${e.grade}-${e.cls}`)))
    .map(k => { const [g, c] = k.split('-').map(Number); return { grade: g, cls: c }; })
    .sort((a, b) => a.grade - b.grade || a.cls - b.cls);

  const baseYear = defaultYear ?? new Date().getFullYear();
  const years = Array.from(new Set([baseYear, ...roster.map(e => e.year), ...extraYears])).sort((a, b) => a - b);

  return (
    <div style={centered ? { display: 'flex', flexDirection: 'column', alignItems: 'center' } : undefined}>
      <table style={{ borderCollapse: 'collapse', fontSize }}>
        <thead>
          <tr>
            <th style={{ ...thS(fontSize), minWidth: 52 }} />
            {years.map(y => <th key={y} style={{ ...thS(fontSize), minWidth: 78 }}>{y}학년도</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={years.length + 1} style={{ ...tdS(fontSize), color: 'var(--text-muted)' }}>등록된 학급이 없습니다</td></tr>
          ) : rows.map(r => (
            <tr key={`${r.grade}-${r.cls}`}>
              <td style={{ ...tdS(fontSize), fontWeight: 700 }}>{r.grade}-{r.cls}</td>
              {years.map(y => {
                const t = roster.find(e => e.year === y && e.grade === r.grade && e.cls === r.cls)?.teacher ?? '';
                return (
                  <td key={y} style={tdS(fontSize)}>
                    <input key={`${y}-${r.grade}-${r.cls}-${t}`} defaultValue={t}
                      onBlur={e => { if (e.target.value !== t) onUpsert(y, r.grade, r.cls, e.target.value); }}
                      style={{ ...inputS(fontSize), width: 68, textAlign: 'center' }} />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <div style={{ display: 'flex', gap: 5, marginTop: 12, alignItems: 'center', flexWrap: 'wrap', justifyContent: centered ? 'center' : undefined }}>
        <input value={newGrade} onChange={e => setNewGrade(e.target.value)} placeholder="학년" style={{ ...inputS(fontSize), width: 52 }} />
        <input value={newCls} onChange={e => setNewCls(e.target.value)} placeholder="반" style={{ ...inputS(fontSize), width: 52 }} />
        <button type="button" onClick={() => {
          if (!newGrade || !newCls) return;
          const g = Number(newGrade), c = Number(newCls);
          // 이미 있는 학급을 다시 추가하면 담임 이름이 빈 값으로 덮어써지므로 막는다
          if (rows.some(r => r.grade === g && r.cls === c)) {
            const msg = `${g}-${c} 학급은 이미 등록돼 있습니다.`;
            if (onNotify) onNotify(msg); else { setWarn(msg); window.setTimeout(() => setWarn(''), 2500); }
            return;
          }
          onUpsert(baseYear, g, c, '');
          setNewGrade(''); setNewCls('');
        }} style={addBtnS}>+ 학급 추가</button>
      </div>
      <div style={{ display: 'flex', gap: 5, marginTop: 8, alignItems: 'center', justifyContent: centered ? 'center' : undefined }}>
        <input value={newYear} onChange={e => setNewYear(e.target.value)} placeholder="연도" style={{ ...inputS(fontSize), width: 68 }} />
        <button type="button" onClick={() => {
          const y = Number(newYear);
          if (!y) return;
          if (years.includes(y)) {
            const msg = `${y}학년도는 이미 있습니다.`;
            if (onNotify) onNotify(msg); else { setWarn(msg); window.setTimeout(() => setWarn(''), 2500); }
            return;
          }
          setExtraYears(p => [...p, y]);
          setNewYear('');
        }} style={addBtnS}>+ 연도 추가</button>
      </div>
      {warn && (
        <div style={{ marginTop: 8, fontSize: 12.5, color: '#d97706', textAlign: centered ? 'center' : 'left' }}>{warn}</div>
      )}
    </div>
  );
};

export default TeacherRosterEditor;
