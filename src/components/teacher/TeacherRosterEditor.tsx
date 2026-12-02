import React, { useState } from 'react';
import type { TeacherRosterEntry } from '../../types';

// 학년도·학년·반별 담임교사 명단을 편집하는 공용 표.
// 설정 화면과 처음 설정(온보딩)에서 같이 쓴다.
// 명단은 학교(사용자) 공용이라 한 곳에서 고치면 다른 화면에도 바로 반영된다.
// 드롭다운에서 고른 학년도를 학년별 열(3개씩 한 줄 — 초등은 1~3 / 4~6 두 줄)로 보여주고,
// 학년마다 '+ 추가'를 누르면 다음 반이 자동으로 생긴다.

interface Props {
  roster: TeacherRosterEntry[];
  onUpsert: (year: number, grade: number, cls: number, teacher: string) => Promise<void>;
  onDelete: (year: number, grade: number, cls: number) => void;
  defaultYear?: number;
  /** 학년 수 (초등 6, 중·고 3) */
  gradeCount?: number;
  /** 표 글자 크기 */
  fontSize?: number;
  /** 가운데 정렬된 화면용 (온보딩) */
  centered?: boolean;
  /** 있으면 '나이스에서 반 불러오기' 버튼을 보여 준다. 결과 문구를 돌려준다 */
  onImportClasses?: (year: number) => Promise<string>;
}

const cellS: React.CSSProperties = { padding: '4px 6px', border: '1px solid var(--border)', textAlign: 'center', color: 'var(--text)' };
const inputS = (fs: number): React.CSSProperties => ({
  border: '1px solid var(--border)', borderRadius: 6, background: 'var(--surface)', outline: 'none',
  fontFamily: 'inherit', color: 'var(--text)', fontSize: fs, padding: '4px 7px', boxSizing: 'border-box',
});
const addBtnS: React.CSSProperties = {
  padding: '4px 10px', cursor: 'pointer', border: '1px dashed var(--border)', borderRadius: 6,
  background: 'var(--surface)', color: 'var(--text-muted)', fontFamily: 'inherit', whiteSpace: 'nowrap',
};
const delBtnS: React.CSSProperties = {
  border: 'none', background: 'transparent', cursor: 'pointer', color: '#9aa3b2', padding: '0 2px', fontFamily: 'inherit', lineHeight: 1,
};

const TeacherRosterEditor: React.FC<Props> = ({ roster, onUpsert, onDelete, defaultYear, gradeCount = 3, fontSize = 11, centered = false, onImportClasses }) => {
  const baseYear = defaultYear ?? new Date().getFullYear();
  const [year, setYear] = useState(baseYear);
  const [importMsg, setImportMsg] = useState('');
  const [importing, setImporting] = useState(false);
  const importClasses = async () => {
    if (!onImportClasses) return;
    setImporting(true);
    setImportMsg(await onImportClasses(year).catch(() => '나이스에 연결하지 못했어요. 잠시 뒤 다시 눌러 주세요.'));
    setImporting(false);
  };

  // 다음 학년도 ~ 3년 전 + 명단에 이미 있는 연도를 드롭다운으로 고른다
  const years = Array.from(new Set([baseYear + 1, baseYear, baseYear - 1, baseYear - 2, baseYear - 3, ...roster.map(e => e.year)])).sort((a, b) => b - a);
  const maxGrade = Math.max(gradeCount, ...roster.map(e => e.grade));
  const gradeRows: number[][] = [];
  for (let g = 1; g <= maxGrade; g += 3) gradeRows.push([g, g + 1, g + 2].filter(x => x <= maxGrade));

  // 등록된 반이 없는 학년은 1반 칸을 빈 채로 보여준다 (이름을 적으면 그때 저장)
  const classesOf = (y: number, g: number) => {
    const list = roster.filter(e => e.year === y && e.grade === g).map(e => e.cls).sort((a, b) => a - b);
    return list.length ? Array.from(new Set(list)) : [1];
  };
  const isSaved = (y: number, g: number, c: number) => roster.some(e => e.year === y && e.grade === g && e.cls === c);

  const addClass = async (y: number, g: number) => {
    const list = classesOf(y, g);
    // 화면에만 보이던 1반도 같이 저장해야 추가한 반 옆에서 사라지지 않는다 (동시 쓰기 충돌 없게 순서대로)
    if (!isSaved(y, g, list[0])) await onUpsert(y, g, list[0], '');
    await onUpsert(y, g, list[list.length - 1] + 1, '');
  };

  const gradeTable = (y: number, g: number) => (
    <table key={g} style={{ borderCollapse: 'collapse', fontSize }}>
      <tbody>
        {classesOf(y, g).map(c => {
          const t = roster.find(e => e.year === y && e.grade === g && e.cls === c)?.teacher ?? '';
          return (
            <tr key={c}>
              <td style={{ ...cellS, fontWeight: 700, minWidth: 34 }}>{g}-{c}</td>
              <td style={cellS}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <input key={`${y}-${g}-${c}-${t}`} defaultValue={t}
                    onBlur={e => { if (e.target.value !== t) onUpsert(y, g, c, e.target.value); }}
                    style={{ ...inputS(fontSize), width: 68, textAlign: 'center' }} />
                  {isSaved(y, g, c) ? (
                    <button type="button" title="반 삭제" onClick={() => onDelete(y, g, c)} style={{ ...delBtnS, fontSize: fontSize + 2 }}>×</button>
                  ) : <span style={{ width: fontSize + 6 }} />}
                </div>
              </td>
            </tr>
          );
        })}
        <tr>
          <td style={cellS} colSpan={2}>
            <button type="button" onClick={() => addClass(y, g)} style={{ ...addBtnS, fontSize: fontSize - 1, width: '100%' }}>+ 추가</button>
          </td>
        </tr>
      </tbody>
    </table>
  );

  return (
    <div style={centered ? { display: 'inline-flex', flexDirection: 'column' } : undefined}>
      <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        {importMsg && <span style={{ fontSize: fontSize - 1, color: 'var(--text-muted)', marginRight: 'auto' }}>{importMsg}</span>}
        {onImportClasses && (
          <button type="button" onClick={importClasses} disabled={importing} style={{ ...addBtnS, fontSize: fontSize - 1, borderStyle: 'solid', color: 'var(--text)' }}>
            {importing ? '불러오는 중...' : '나이스에서 반 불러오기'}
          </button>
        )}
        <select value={year} onChange={e => { setYear(Number(e.target.value)); setImportMsg(''); }} style={{ ...inputS(fontSize), cursor: 'pointer' }}>
          {years.map(y => <option key={y} value={y}>{y} 학년도</option>)}
        </select>
      </div>

      {gradeRows.map(row => (
        <div key={row[0]} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', marginBottom: 10, justifyContent: centered ? 'center' : undefined }}>
          {row.map(g => gradeTable(year, g))}
        </div>
      ))}
    </div>
  );
};

export default TeacherRosterEditor;
