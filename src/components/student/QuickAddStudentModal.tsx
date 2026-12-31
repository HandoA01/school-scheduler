import { useGradeCount } from '../../store/schoolStore';
import React, { useState } from 'react';
import { auth } from '../../firebase';
import { readData, writeData } from '../../lib/storage';
import { EMPTY_GRADE_INFO } from '../../constants/student';
import { EMPTY_NEW_STUDENT } from '../../pages/StudentDetail';
import { CheckCell, thL, tdL, type FullStudent } from '../../pages/studentDetail/common';
import ActionButton from '../ui/ActionButton';
import Modal from '../ui/Modal';
import ConfirmDialog, { discardProps } from '../ui/ConfirmDialog';
import Select from '../ui/Select';

// 상담기록·프로그램 출석부에서 명단에 없는 학생을 빠르게 추가하는 작은 팝업.
// 이름/학년/반/번호/성별/학생자격만 받고, 세부정보는 나중에 학생명단에서 채운다.

interface Props {
  initialName?: string;
  onClose: () => void;
  onCreated: (student: FullStudent) => void;
}

const WELFARE_COLS = ['생계', '의료', '주거', '교육', '한부모', '차상위', '학교장'] as const;
type WelfareKey = typeof WELFARE_COLS[number];

const iS: React.CSSProperties = {
  width: '100%', padding: '8px 10px', border: '1px solid var(--border)', borderRadius: 8,
  fontSize: 11, fontFamily: 'inherit', outline: 'none', background: 'var(--surface)', boxSizing: 'border-box',
};
const lS: React.CSSProperties = { fontSize: 10, fontWeight: 600, color: 'var(--text)', marginBottom: 6, display: 'block' };

const QuickAddStudentModal: React.FC<Props> = ({ initialName, onClose, onCreated }) => {
  const gradeCount = useGradeCount();
  const [name, setName] = useState(initialName?.trim() ?? '');
  const [grade, setGrade] = useState('1');
  const [cls, setCls] = useState('');
  const [num, setNum] = useState('');
  const [gender, setGender] = useState<'남' | '여'>('남');
  const [welfare, setWelfare] = useState<Record<WelfareKey, boolean>>(
    () => Object.fromEntries(WELFARE_COLS.map(k => [k, false])) as Record<WelfareKey, boolean>,
  );
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [showCloseWarn, setShowCloseWarn] = useState(false);

  const toggle = (k: WelfareKey) => setWelfare(p => ({ ...p, [k]: !p[k] }));

  const isDirty = name.trim() !== (initialName?.trim() ?? '') || grade !== '1' || !!cls || !!num
    || gender !== '남' || Object.values(welfare).some(Boolean);
  const handleClose = () => { if (isDirty) { setShowCloseWarn(true); return; } onClose(); };

  const save = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) { setErr('로그인 정보를 확인할 수 없습니다. 프로그램을 다시 실행해주세요.'); return; }
    if (!name.trim()) { setErr('이름을 입력해주세요.'); return; }
    setSaving(true);
    try {
      const all = await readData<FullStudent>('students.json');
      const g = Number(grade) || 1;
      const mine = (s: FullStudent) => s.userId === uid || s.userId === '' || !s.userId;
      if (all.some(s => mine(s) && s.name === name.trim() && String(s.grade) === String(g) && String(s.cls) === cls.trim())) {
        setErr('같은 학년·반에 같은 이름의 학생이 이미 있습니다.\n학생 검색에서 선택해주세요.');
        return;
      }
      const student: FullStudent = {
        ...EMPTY_NEW_STUDENT(),
        id: `s${Date.now()}`,
        name: name.trim(),
        gender,
        grade: String(g),
        cls: cls.trim(),
        num: num.trim() ? num.trim().padStart(2, '0') : '', // 불러오기와 같게 두 자리("7" -> "07")
        currentGrade: g,
        welfare_생계: welfare.생계, welfare_의료: welfare.의료, welfare_주거: welfare.주거, welfare_교육: welfare.교육,
        welfare_한부모: welfare.한부모, welfare_차상위: welfare.차상위, welfare_학교장: welfare.학교장,
        gradeData: { [g]: { ...EMPTY_GRADE_INFO, class: cls.trim() ? Number(cls) : null, number: num.trim() ? Number(num) : null } },
      };
      await writeData('students.json', [...all, { ...student, userId: uid }]);
      onCreated(student);
    } catch (e) {
      setErr(`저장 오류: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
    <Modal onClose={handleClose} title="학생 추가" barColor="var(--program)" maxWidth={460} sizing="max" headerActions={<>
      <ActionButton variant="primary" onClick={save} disabled={saving}>{saving ? '저장 중...' : '저장'}</ActionButton>
      <ActionButton variant="secondary" onClick={handleClose}>닫기</ActionButton>
    </>}>
      <div style={{ padding: '0 24px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ fontSize: 9.5, color: 'var(--text-muted)' }}>
          필수 정보만 입력합니다. 세부정보는 나중에 학생명단에서 이어서 입력하세요.
        </div>

        <div>
          <label style={lS}><span style={{ color: '#e11d48' }}>*</span> 이름</label>
          <input value={name} onChange={e => { setName(e.target.value); setErr(''); }} placeholder="학생 이름" style={iS} autoFocus />
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <div style={{ width: 92 }}>
            <label style={lS}>학년</label>
            <Select value={grade} onChange={setGrade} options={Array.from({ length: gradeCount }, (_, i) => String(i + 1)).map(n => ({ value: n, label: `${n}학년` }))} />
          </div>
          <div style={{ flex: 1 }}>
            <label style={lS}>반</label>
            <input value={cls} onChange={e => setCls(e.target.value.replace(/\D/g, ''))} placeholder="반" style={iS} inputMode="numeric" />
          </div>
          <div style={{ flex: 1 }}>
            <label style={lS}>번호</label>
            <input value={num} onChange={e => setNum(e.target.value.replace(/\D/g, ''))} placeholder="번호" style={iS} inputMode="numeric" />
          </div>
        </div>

        <div>
          <label style={lS}>성별</label>
          <div style={{ display: 'flex', border: '1px solid var(--border)', borderRadius: 8, overflow: 'hidden', width: 140 }}>
            {(['남', '여'] as const).map(gd => (
              <button key={gd} type="button" onClick={() => setGender(gd)}
                style={{ flex: 1, padding: '8px 0', border: 'none', cursor: 'pointer', fontSize: 11, fontFamily: 'inherit',
                  background: gender === gd ? 'var(--primary)' : 'var(--surface)', color: gender === gd ? 'var(--surface)' : 'var(--text)' }}>
                {gd}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label style={lS}>학생자격</label>
          <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
            <thead>
              <tr>{WELFARE_COLS.map(c => <th key={c} style={{ ...thL, padding: '4px 2px' }}>{c}</th>)}</tr>
            </thead>
            <tbody>
              <tr>{WELFARE_COLS.map(c => (
                <td key={c} style={{ ...tdL, padding: '6px 2px' }}>
                  <CheckCell checked={welfare[c]} editable onToggle={() => toggle(c)} />
                </td>
              ))}</tr>
            </tbody>
          </table>
        </div>

        {err && <div style={{ fontSize: 10, color: 'var(--danger)', whiteSpace: 'pre-line' }}>{err}</div>}
      </div>
    </Modal>
    <ConfirmDialog open={showCloseWarn} title="학생 추가" barColor="var(--program)" {...discardProps('닫기')}
      onConfirm={() => { setShowCloseWarn(false); onClose(); }}
      onCancel={() => setShowCloseWarn(false)} />
    </>
  );
};

export default QuickAddStudentModal;
