import React, { useMemo, useState } from 'react';
import type { Student } from '../../types';
import type { JoinType, ProgramRecord } from '../../constants/program';
import { Select } from '../ui/Select';
import ActionButton from '../ui/ActionButton';
import ConfirmDialog from '../ui/ConfirmDialog';
import { byGradeClsNumName } from '../../lib/sortOrder';

// 참여자 명단 위 줄 (#765): 참여 방식 · (학급이면) 반 고르기 · 정렬. 기본·컬러 모드 참여자 명단이 같이 쓴다.
// 네트워크 프로그램은 참여 방식을 안 보여 준다(부르는 쪽에서 showJoin=false)

export type SortMode = 'grade' | 'name' | 'added';
const SORT_OPTIONS: { value: SortMode; label: string }[] = [
  { value: 'grade', label: '학년·반·번호순' }, { value: 'name', label: '이름순' }, { value: 'added', label: '추가한 순' },
];
const JOIN_OPTIONS: { value: JoinType; label: string }[] = [
  { value: 'fixed', label: '같은 학생 계속' }, { value: 'class', label: '학급' }, { value: 'school', label: '전교생' },
];

// 명단(ids 순서 = 추가한 순)에 있는 학생을 고른 정렬로
export function sortParticipants(students: Student[], ids: string[], mode: SortMode): Student[] {
  const byId = new Map(students.map(s => [s.id, s]));
  const list = ids.map(id => byId.get(id)).filter((s): s is Student => !!s);
  if (mode === 'name') return list.sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  if (mode === 'grade') return list.sort(byGradeClsNumName(s => ({ grade: String(s.grade), cls: String(s.cls), num: String(s.num ?? ''), name: s.name })));
  return list;
}

export function useParticipantSort() { return useState<SortMode>('grade'); }

const classKey = (s: Pick<Student, 'grade' | 'cls'>) => `${Number(s.grade)}-${Number(s.cls)}`;

interface Props {
  p: ProgramRecord;
  students: Student[];
  onPatch: (patch: Partial<ProgramRecord>) => void;
  sort: SortMode;
  onSort: (m: SortMode) => void;
  showJoin?: boolean;
}

const chip = (on: boolean): React.CSSProperties => ({
  padding: 'var(--sp-4) var(--sp-10)', borderRadius: 'var(--r-8)', fontSize: 'var(--fs-10)', fontFamily: 'inherit', cursor: 'pointer',
  border: `1px solid ${on ? 'var(--primary)' : 'var(--border)'}`, background: on ? 'var(--primary-tint)' : 'var(--surface)',
  color: on ? 'var(--primary)' : 'var(--text)', fontWeight: on ? 700 : 400,
});
const note: React.CSSProperties = { fontSize: 'var(--fs-10)', color: 'var(--text-muted)', lineHeight: 1.5 };

const JoinTypeBar: React.FC<Props> = ({ p, students, onPatch, sort, onSort, showJoin = true }) => {
  const join = showJoin ? p.joinType ?? 'fixed' : 'fixed';
  const [askSchool, setAskSchool] = useState(false);
  // 전교생으로 바꾸면 학생 명단은 안 쓰니 비운다 (학생이 있으면 한 번 묻는다)
  const pickJoin = (v: JoinType) => {
    if (v === 'school' && p.participantStudentIds.length) setAskSchool(true);
    else onPatch({ joinType: v });
  };
  const picked = p.joinClasses ?? [];
  const enrolled = useMemo(() => students.filter(s => s.enrolled !== false && Number(s.grade) && Number(s.cls)), [students]);
  // 학생 목록에 있는 반만 보여 준다 (학년별로 한 줄)
  const grades = useMemo(() => {
    const m = new Map<number, Set<number>>();
    enrolled.forEach(s => { const g = Number(s.grade); if (!m.has(g)) m.set(g, new Set()); m.get(g)!.add(Number(s.cls)); });
    return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([g, cs]) => ({ g, cls: [...cs].sort((a, b) => a - b) }));
  }, [enrolled]);
  // 고른 반 학생 중 아직 명단에 없는 학생
  const toAdd = enrolled.filter(s => picked.includes(classKey(s)) && !p.participantStudentIds.includes(s.id));

  const toggle = (key: string) => onPatch({ joinClasses: picked.includes(key) ? picked.filter(k => k !== key) : [...picked, key] });
  const toggleGrade = (g: number, cls: number[]) => {
    const keys = cls.map(c => `${g}-${c}`);
    const all = keys.every(k => picked.includes(k));
    onPatch({ joinClasses: all ? picked.filter(k => !keys.includes(k)) : [...new Set([...picked, ...keys])] });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-8)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-8)', flexWrap: 'wrap' }}>
        {showJoin && <>
          <span style={{ fontSize: 'var(--fs-11)', fontWeight: 600, color: 'var(--text)' }}>참여 방식</span>
          <Select variant="sm" value={join} options={JOIN_OPTIONS} onChange={pickJoin} style={{ width: 120 }} />
        </>}
        {join !== 'school' && <>
          <span style={{ fontSize: 'var(--fs-11)', fontWeight: 600, color: 'var(--text)', marginLeft: showJoin ? 'auto' : undefined }}>정렬</span>
          <Select variant="sm" value={sort} options={SORT_OPTIONS} onChange={onSort} style={{ width: 120 }} />
        </>}
      </div>

      {join === 'school' && (
        <div style={note}>
          전교생 대상 프로그램이라 참여 학생을 따로 넣지 않아요. 연 실적표에서는 전체대상 프로그램으로 세고, 참여자는 설정 &gt; 학생 수의 전교생 수로 한 번만 세요. 강사·보호자 같은 성인은 그대로 넣을 수 있어요.
        </div>
      )}

      {join === 'class' && (
        grades.length === 0
          ? <div style={note}>학생현황에 반이 정해진 학생이 없어요. 학생 불러오기에서 반편성 명단이나 학급 명부를 먼저 올려 주세요.</div>
          : <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-6)' }}>
              {grades.map(({ g, cls }) => (
                <div key={g} style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-4)', flexWrap: 'wrap' }}>
                  <button type="button" title={`${g}학년 반 모두 고르기`} onClick={() => toggleGrade(g, cls)} style={{ ...chip(cls.every(c => picked.includes(`${g}-${c}`))), fontWeight: 700 }}>{g}학년</button>
                  {cls.map(c => <button key={c} type="button" onClick={() => toggle(`${g}-${c}`)} style={chip(picked.includes(`${g}-${c}`))}>{c}반</button>)}
                </div>
              ))}
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-8)' }}>
                <ActionButton variant="primary" disabled={toAdd.length === 0} onClick={() => onPatch({ participantStudentIds: [...new Set([...p.participantStudentIds, ...toAdd.map(s => s.id)])] })}>
                  {toAdd.length ? `고른 반 학생 ${toAdd.length}명 넣기` : '고른 반 학생 넣기'}
                </ActionButton>
                <span style={note}>{picked.length === 0 ? '반을 눌러 골라요.' : toAdd.length === 0 ? '고른 반 학생이 모두 명단에 있어요.' : '전학 온 학생도 다시 누르면 더해져요. 빼는 건 명단에서 한 명씩.'}</span>
              </div>
            </div>
      )}
      <ConfirmDialog open={askSchool} title="참여 방식" message={`명단에 있는 학생 ${p.participantStudentIds.length}명을 빼고 전교생으로 바꿀까요?`} confirmLabel="바꾸기"
        onConfirm={() => { setAskSchool(false); onPatch({ joinType: 'school', participantStudentIds: [] }); }} onCancel={() => setAskSchool(false)} />
    </div>
  );
};

export default JoinTypeBar;
