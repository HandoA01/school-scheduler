import React, { useEffect, useState } from 'react';
import { auth } from '../firebase';
import { loadTeacherRoster, upsertTeacherRosterEntry } from '../lib/teacherRoster';
import { loadSchoolStats, upsertSchoolStats, findSchoolStats } from '../lib/schoolStats';
import TeacherRosterEditor from './TeacherRosterEditor';
import ActionButton from './ActionButton';
import type { TeacherRosterEntry } from '../types';

interface Props {
  /** 마지막 단계까지 마쳤을 때 (다시 띄우지 않도록 기록) */
  onDone: () => void;
}

const STEPS = ['담임교사 명단', '학생 수', '시작하기'];

const cardS: React.CSSProperties = {
  background: '#fff', borderRadius: 16, width: '100%', maxWidth: 760,
  maxHeight: '86vh', overflowY: 'auto', boxShadow: '0 24px 64px rgba(0,0,0,0.25)',
  display: 'flex', flexDirection: 'column',
};
const inputS: React.CSSProperties = {
  width: '100%', padding: '9px 12px', border: '1px solid #E7E7ED', borderRadius: 8,
  fontSize: 14, color: 'var(--text)', fontFamily: 'inherit', boxSizing: 'border-box', outline: 'none',
};
const labelS: React.CSSProperties = { fontSize: 13, fontWeight: 600, color: 'var(--text)', marginBottom: 6, display: 'block' };

const thisYear = new Date().getFullYear();

const OnboardingModal: React.FC<Props> = ({ onDone }) => {
  const [step, setStep] = useState(0);
  const [roster, setRoster] = useState<TeacherRosterEntry[]>([]);
  const [year, setYear] = useState(thisYear);
  const [total, setTotal] = useState('');
  const [male, setMale] = useState('');
  const [female, setFemale] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    loadTeacherRoster(uid).then(setRoster);
    loadSchoolStats(uid).then(list => {
      const cur = findSchoolStats(list, thisYear);
      if (cur) { setTotal(String(cur.total)); setMale(String(cur.male)); setFemale(String(cur.female)); }
    });
  }, []);

  const handleUpsertRoster = async (y: number, grade: number, cls: number, teacher: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setRoster(await upsertTeacherRosterEntry(uid, y, grade, cls, teacher));
  };

  // 남+여를 적으면 전교생은 자동으로 채워둔다 (직접 고쳐도 됨)
  const autoTotal = (m: string, f: string) => {
    const sum = (parseInt(m, 10) || 0) + (parseInt(f, 10) || 0);
    if (sum > 0) setTotal(String(sum));
  };

  const saveStats = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return true;
    if (!total && !male && !female) return true;  // 비워두면 건너뛴 것으로 본다
    setSaving(true);
    try {
      await upsertSchoolStats(uid, year, parseInt(total, 10) || 0, parseInt(male, 10) || 0, parseInt(female, 10) || 0);
      return true;
    } finally { setSaving(false); }
  };

  const next = async () => {
    if (step === 1 && !(await saveStats())) return;
    if (step === STEPS.length - 1) { onDone(); return; }
    setStep(s => s + 1);
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div style={cardS}>
        {/* 단계 표시 */}
        <div style={{ padding: '20px 24px 0' }}>
          <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
            {STEPS.map((s, i) => (
              <div key={s} style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 5 }}>
                <div style={{ height: 4, borderRadius: 2, background: i <= step ? '#2A6EF0' : '#E7E7ED' }} />
                <span style={{ fontSize: 11.5, fontWeight: i === step ? 700 : 400, color: i <= step ? '#2A6EF0' : 'var(--text-muted)' }}>{s}</span>
              </div>
            ))}
          </div>
        </div>

        <div style={{ padding: '4px 24px 20px', flex: 1 }}>
          {step === 0 && (
            <>
              <h3 style={{ fontSize: 18, fontWeight: 800, margin: '8px 0 6px' }}>담임교사 명단부터 등록해주세요</h3>
              <p style={{ fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.7, margin: '0 0 14px' }}>
                학년도·학년·반별 담임교사를 먼저 등록해두면, 학생 명단을 엑셀로 불러올 때 담임교사가 자동으로 채워집니다.<br />
                지금 건너뛰면 학생마다 세부정보를 열어 직접 입력해야 합니다. 나중에 설정에서도 등록할 수 있습니다.
              </p>
              <TeacherRosterEditor roster={roster} onUpsert={handleUpsertRoster} defaultYear={thisYear} />
            </>
          )}

          {step === 1 && (
            <>
              <h3 style={{ fontSize: 18, fontWeight: 800, margin: '8px 0 6px' }}>학생 수를 알려주세요</h3>
              <p style={{ fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.7, margin: '0 0 16px' }}>
                실적 보고서에서 참여율 같은 비율을 계산할 때 쓰는 참고값입니다.<br />
                학생 명단에 전교생을 모두 등록하지 않아도 정확한 비율이 나옵니다. 연도별로 따로 보관합니다.
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: '110px 1fr 1fr 1fr', gap: 12, alignItems: 'end' }}>
                <div>
                  <label style={labelS}>학년도</label>
                  <select value={year} onChange={e => setYear(Number(e.target.value))} style={{ ...inputS, cursor: 'pointer' }}>
                    {[thisYear + 1, thisYear, thisYear - 1, thisYear - 2].map(y => <option key={y} value={y}>{y}</option>)}
                  </select>
                </div>
                <div>
                  <label style={labelS}>남학생 수</label>
                  <input value={male} onChange={e => { setMale(e.target.value); autoTotal(e.target.value, female); }}
                    inputMode="numeric" placeholder="0" style={inputS} />
                </div>
                <div>
                  <label style={labelS}>여학생 수</label>
                  <input value={female} onChange={e => { setFemale(e.target.value); autoTotal(male, e.target.value); }}
                    inputMode="numeric" placeholder="0" style={inputS} />
                </div>
                <div>
                  <label style={labelS}>전교생 수</label>
                  <input value={total} onChange={e => setTotal(e.target.value)} inputMode="numeric" placeholder="0" style={inputS} />
                </div>
              </div>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 10 }}>
                남·여를 입력하면 전교생 수가 자동으로 더해집니다. 직접 고쳐도 됩니다. 비워두면 저장하지 않습니다.
              </p>
            </>
          )}

          {step === 2 && (
            <div style={{ padding: '28px 0 12px', textAlign: 'center' }}>
              <div style={{ fontSize: 40, lineHeight: 1, marginBottom: 14 }}>🐾</div>
              <h3 style={{ fontSize: 18, fontWeight: 800, margin: '0 0 12px' }}>준비가 끝났습니다</h3>
              <p style={{ fontSize: 14.5, color: 'var(--text)', lineHeight: 1.8, margin: 0 }}>
                심사보장 결정관리 학생명단 자료(추천),<br />
                교육복지 수급자 관리를 넣어 편하게 관리해주세요
              </p>
            </div>
          )}
        </div>

        {/* 아래 버튼 */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '14px 24px', borderTop: '1px solid #E7E7ED' }}>
          <button onClick={onDone}
            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', padding: 0 }}>
            나중에 하기
          </button>
          <div style={{ display: 'flex', gap: 8 }}>
            {step > 0 && step < STEPS.length - 1 && (
              <ActionButton variant="secondary" onClick={() => setStep(s => s - 1)}>이전</ActionButton>
            )}
            <ActionButton variant="primary" onClick={next} disabled={saving}>
              {step === STEPS.length - 1 ? '시작하기' : saving ? '저장 중...' : '다음'}
            </ActionButton>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OnboardingModal;
