import React, { useEffect, useRef, useState } from 'react';
import { auth } from '../firebase';
import { loadTeacherRoster, upsertTeacherRosterEntry, deleteTeacherRosterEntry } from '../lib/teacherRoster';
import { gradeCountOf } from '../lib/normalize';
import { loadSchoolStats, upsertSchoolStats, findSchoolStats } from '../lib/schoolStats';
import TeacherRosterEditor from './teacher/TeacherRosterEditor';
import ActionButton from './ui/ActionButton';
import { useSchoolLink } from '../hooks/useSchoolLink';
import { importRosterClasses } from '../lib/schoolFeed';
import type { TeacherRosterEntry } from '../types';

interface Props {
  /** 마지막 단계까지 마쳤을 때 (다시 띄우지 않도록 기록) */
  onDone: () => void;
  school: string;
  province?: string;
  region?: string;
}

const STEPS = ['담임교사 명단', '학생 수', '시작하기'];
const thisYear = new Date().getFullYear();

const inputS: React.CSSProperties = {
  width: '100%', padding: '10px 12px', border: '1px solid var(--border)', borderRadius: 8,
  fontSize: 12, color: 'var(--text)', fontFamily: 'inherit', boxSizing: 'border-box',
  outline: 'none', textAlign: 'center',
};
const labelS: React.CSSProperties = {
  fontSize: 9.5, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 6, display: 'block', textAlign: 'center',
};

const OnboardingModal: React.FC<Props> = ({ onDone, school, province, region }) => {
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

  // 나이스에서 학교를 찾으면, 올해 명단이 비어 있을 때 한 번만 학년·반을 빈 칸으로 채워 둔다
  const uid0 = auth.currentUser?.uid ?? '';
  const schoolLink = useSchoolLink(uid0, school, province, region);
  const autoFilled = useRef(false);
  useEffect(() => {
    if (autoFilled.current || !uid0 || !schoolLink.link) return;
    autoFilled.current = true;
    loadTeacherRoster(uid0).then(list => {
      if (list.some(e => e.year === thisYear)) return;
      return importRosterClasses(uid0, schoolLink, thisYear).then(r => { if (r.roster) setRoster(r.roster); });
    }).catch(() => { /* 나이스 연결 실패해도 직접 추가하면 된다 */ });
  }, [uid0, schoolLink]);
  const handleImportClasses = async (y: number) => {
    const r = await importRosterClasses(uid0, schoolLink, y);
    if (r.roster) setRoster(r.roster);
    return r.msg;
  };

  const handleUpsertRoster = async (y: number, grade: number, cls: number, teacher: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setRoster(await upsertTeacherRosterEntry(uid, y, grade, cls, teacher));
  };
  const handleDeleteRoster = async (y: number, grade: number, cls: number) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setRoster(await deleteTeacherRosterEntry(uid, y, grade, cls));
  };

  // 남+여를 적으면 전교생은 자동으로 채워둔다 (직접 고쳐도 됨)
  const autoTotal = (m: string, f: string) => {
    const sum = (parseInt(m, 10) || 0) + (parseInt(f, 10) || 0);
    if (sum > 0) setTotal(String(sum));
  };

  // 입력을 마쳐야 다음으로 넘어갈 수 있다
  const rosterFilled = roster.some(e => e.teacher.trim() !== '');
  const statsFilled = (parseInt(total, 10) || 0) > 0;
  const canNext = step === 0 ? rosterFilled : step === 1 ? statsFilled : true;
  const hint = step === 0
    ? '담임교사를 한 명 이상 등록해야 다음으로 넘어갈 수 있습니다.'
    : '전교생 수를 입력해야 다음으로 넘어갈 수 있습니다.';

  const next = async () => {
    if (!canNext) return;
    if (step === 1) {
      const uid = auth.currentUser?.uid;
      if (uid) {
        setSaving(true);
        try { await upsertSchoolStats(uid, year, parseInt(total, 10) || 0, parseInt(male, 10) || 0, parseInt(female, 10) || 0); }
        finally { setSaving(false); }
      }
    }
    if (step === STEPS.length - 1) { onDone(); return; }
    setStep(s => s + 1);
  };

  return (
    <>
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div style={{
        background: 'var(--surface)', borderRadius: 18, width: '100%', maxWidth: 860, maxHeight: '88vh',
        boxShadow: '0 24px 70px rgba(0,0,0,0.28)', display: 'flex', flexDirection: 'column', overflow: 'hidden',
      }}>
        {/* 머리말 + 단계 */}
        <div style={{ padding: '26px 32px 18px', borderBottom: '1px solid #F1F2F6', textAlign: 'center' }}>
          <div style={{ fontSize: 9.5, fontWeight: 700, color: 'var(--primary)', letterSpacing: 1 }}>처음 설정</div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 12 }}>
            {STEPS.map((s, i) => (
              <React.Fragment key={s}>
                {i > 0 && <div style={{ width: 28, height: 1.5, background: i <= step ? 'var(--primary)' : 'var(--border)' }} />}
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{
                    width: 22, height: 22, borderRadius: '50%', fontSize: 9, fontWeight: 700,
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    background: i <= step ? 'var(--primary)' : '#EDEFF3', color: i <= step ? 'var(--surface)' : '#9aa3b2',
                  }}>{i + 1}</span>
                  <span style={{ fontSize: 9.5, fontWeight: i === step ? 700 : 500, color: i <= step ? 'var(--text)' : 'var(--text-muted)' }}>{s}</span>
                </div>
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* 본문 - 담임교사 명단이 길어져도 여기만 스크롤된다 */}
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '24px 32px 26px' }}>
          {step === 0 && (
            <>
              <div style={{ textAlign: 'center', marginBottom: 18 }}>
                <h3 style={{ fontSize: 17, fontWeight: 800, margin: '0 0 8px' }}>담임교사 명단부터 등록해주세요</h3>
                <p style={{ fontSize: 10.5, color: 'var(--text-muted)', lineHeight: 1.7, margin: 0 }}>
                  먼저 등록해두면 학생 명단을 엑셀로 불러올 때 담임교사가 자동으로 채워집니다.<br />
                  나중에 등록하면 학생마다 세부정보를 열어 직접 입력해야 합니다.
                </p>
              </div>
              {/* 내용 크기만큼만 차지하게 해서, 표가 커져도 그 기준으로 가운데에 놓이게 한다 */}
              <div style={{ display: 'flex', justifyContent: 'center', overflowX: 'auto' }}>
                <div style={{ display: 'inline-block', minWidth: 0 }}>
                  <TeacherRosterEditor roster={roster} onUpsert={handleUpsertRoster} onDelete={handleDeleteRoster}
                    defaultYear={thisYear} gradeCount={gradeCountOf(school)} centered onImportClasses={handleImportClasses} />
                </div>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <div style={{ textAlign: 'center', marginBottom: 22 }}>
                <h3 style={{ fontSize: 17, fontWeight: 800, margin: '0 0 8px' }}>학생 수를 알려주세요</h3>
                <p style={{ fontSize: 10.5, color: 'var(--text-muted)', lineHeight: 1.7, margin: 0 }}>
                  실적 보고서에서 참여율 같은 비율을 계산할 때 쓰는 참고값입니다.<br />
                  학생 명단에 전교생을 모두 등록하지 않아도 정확한 비율이 나옵니다.
                </p>
              </div>
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '120px 130px 130px 140px', gap: 12 }}>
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
                    <input value={total} onChange={e => setTotal(e.target.value)} inputMode="numeric" placeholder="0"
                      style={{ ...inputS, fontWeight: 700, borderColor: statsFilled ? 'var(--primary)' : 'var(--border)' }} />
                  </div>
                </div>
              </div>
              <p style={{ fontSize: 9.5, color: 'var(--text-muted)', marginTop: 14, textAlign: 'center' }}>
                남·여를 입력하면 전교생 수가 자동으로 더해집니다. 직접 고쳐도 됩니다.
              </p>
            </>
          )}

          {step === 2 && (
            <div style={{ padding: '26px 0 18px', textAlign: 'center' }}>
              <div style={{ fontSize: 41, lineHeight: 1, marginBottom: 16 }}>🐾</div>
              <h3 style={{ fontSize: 17, fontWeight: 800, margin: '0 0 14px' }}>준비가 끝났습니다</h3>
              <p style={{ fontSize: 12, color: 'var(--text)', lineHeight: 1.9, margin: 0 }}>
                심사보장 결정관리 학생명단 자료(추천),<br />
                교육복지 수급자 관리를 넣어 편하게 관리해주세요
              </p>
            </div>
          )}
        </div>

        {/* 아래 버튼 */}
        <div style={{ borderTop: '1px solid #F1F2F6', padding: '14px 32px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
          {!canNext && (
            <span style={{ fontSize: 9.5, color: '#d97706', marginRight: 'auto' }}>{hint}</span>
          )}
          <div style={{ display: 'flex', gap: 8, marginLeft: canNext ? 'auto' : 0, marginRight: 'auto' }}>
            {step > 0 && (
              <ActionButton variant="secondary" onClick={() => setStep(s => s - 1)}>이전</ActionButton>
            )}
            <ActionButton variant="primary" onClick={next} disabled={!canNext || saving}>
              {step === STEPS.length - 1 ? '시작하기' : saving ? '저장 중...' : '다음'}
            </ActionButton>
          </div>
        </div>
      </div>
    </div>
    </>
  );
};

export default OnboardingModal;
