import React, { useEffect, useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { OnboardingFrame } from './OnboardingModal';
import RegionSelect from './RegionSelect';
import CalendarPicker from './ui/CalendarPicker';
import ActionButton from './ui/ActionButton';
import { fieldInput } from './ui/FieldRow';
import { useTour } from './tour/TourOverlay';
import { isOfficeName, normalizeSchool } from '../lib/normalize';
import { SET_FILE, writeMine, loadOfficeSettings } from '../lib/officeReport';
import type { UserProfile } from '../types';

// 교육청 계정 처음 설정: 교육청 확인 → 보고 기간 → 시작하기(말풍선 안내)
// 교육청 계정엔 설정 화면이 없어서 이름·지역이 틀리면 여기서 바로 고친다
const STEPS = ['교육청 확인', '보고 기간', '시작하기'];

interface Props { profile: UserProfile; onProfileUpdate: (p: UserProfile) => void; onDone: () => void }

const OfficeOnboardingModal: React.FC<Props> = ({ profile, onProfileUpdate, onDone }) => {
  const [step, setStep] = useState(0);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile.school);
  const [province, setProvince] = useState(profile.province ?? '');
  const [region, setRegion] = useState(profile.region ?? '');
  const [period, setPeriod] = useState({ start: '', end: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { loadOfficeSettings(profile.uid, profile.school).then(s => setPeriod({ start: s.start, end: s.end })); }, [profile.uid]);

  const nameOk = isOfficeName(name) && !!province && !!region;
  const periodOk = !!period.start && !!period.end && period.start <= period.end;
  const canNext = step === 0 ? nameOk : step === 1 ? periodOk : true;
  const hint = step === 0
    ? (isOfficeName(name) ? '지역을 골라야 다음으로 넘어갈 수 있어요.' : "이름이 'OO교육지원청'이나 'OO교육청'으로 끝나야 해요.")
    : '시작일이 종료일보다 늦지 않게 골라 주세요.';

  const next = async () => {
    if (!canNext) return;
    setError(''); setSaving(true);
    try {
      if (step === 0) {
        const school = normalizeSchool(name);
        if (school !== profile.school || province !== profile.province || region !== profile.region) {
          const updates = { school, province, region };
          await updateDoc(doc(db, 'users', profile.uid), updates);
          onProfileUpdate({ ...profile, ...updates });
        }
      }
      if (step === 1) {
        const s = await loadOfficeSettings(profile.uid, normalizeSchool(name));
        await writeMine(SET_FILE, profile.uid, [{ ...s, ...period }]);
      }
      if (step === STEPS.length - 1) { onDone(); useTour.getState().start(); return; }
      setStep(s => s + 1);
    } catch {
      setError('저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.');
    } finally { setSaving(false); }
  };

  const title = (h: string, p: React.ReactNode) => (
    <div style={{ textAlign: 'center', marginBottom: 22 }}>
      <h3 style={{ fontSize: 17, fontWeight: 800, margin: '0 0 8px' }}>{h}</h3>
      <p style={{ fontSize: 10.5, color: 'var(--text-muted)', lineHeight: 1.7, margin: 0 }}>{p}</p>
    </div>
  );
  const center: React.CSSProperties = { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--sp-10)' };

  return (
    <OnboardingFrame steps={STEPS} step={step} canNext={canNext} hint={hint} saving={saving} onPrev={() => setStep(s => s - 1)} onNext={next}>
      {step === 0 && <>
        {title('우리 교육청이 맞는지 확인해주세요', <>보고서 기관명과 화면 위쪽에 이 이름이 나와요.<br />다르면 고치기를 눌러 바로 바꿀 수 있어요.</>)}
        <div style={center}>
          {!editing ? <>
            <div style={{ border: '1px solid var(--primary)', borderRadius: 'var(--r-12)', padding: '16px 28px', textAlign: 'center', minWidth: 360 }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>{normalizeSchool(name)}</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>{[province, region].filter(Boolean).join(' ') || '지역 미입력'}</div>
            </div>
            <ActionButton onClick={() => setEditing(true)}>고치기</ActionButton>
          </> : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-10)', width: 420 }}>
              <RegionSelect province={province} city={region} onChange={(p, c) => { setProvince(p); setRegion(c); }} selectStyle={fieldInput} />
              <input value={name} onChange={e => setName(e.target.value)} placeholder="OO교육지원청" style={fieldInput} />
              <div style={{ display: 'flex', justifyContent: 'center' }}><ActionButton onClick={() => setEditing(false)} disabled={!nameOk}>확인</ActionButton></div>
            </div>
          )}
          {error && <p style={{ fontSize: 11, color: 'var(--danger)', margin: 0 }}>{error}</p>}
        </div>
      </>}

      {step === 1 && <>
        {title('보고 기간을 정해주세요', <>이 기간 안의 활동만 집계 결과와 엑셀 보고서에 들어가요.<br />양식의 작성대상기간(1월 1일~12월 1일)으로 미리 채워 뒀어요. 나중에 집계 결과에서도 바꿀 수 있어요.</>)}
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 'var(--sp-10)' }}>
          <div style={{ width: 170 }}><CalendarPicker singleDate value={period.start} onChange={v => setPeriod(p => ({ ...p, start: v }))} style={fieldInput} /></div>~
          <div style={{ width: 170 }}><CalendarPicker singleDate value={period.end} onChange={v => setPeriod(p => ({ ...p, end: v }))} style={fieldInput} /></div>
        </div>
        {error && <p style={{ fontSize: 11, color: 'var(--danger)', textAlign: 'center' }}>{error}</p>}
      </>}

      {step === 2 && (
        <div style={{ padding: '26px 0 18px', textAlign: 'center' }}>
          <h3 style={{ fontSize: 17, fontWeight: 800, margin: '0 0 14px' }}>준비가 끝났습니다</h3>
          <p style={{ fontSize: 12, color: 'var(--text)', lineHeight: 1.9, margin: 0 }}>
            시작하기를 누르면 화면을 하나씩 돌아다니며<br />어디서 무엇을 하는지 말풍선으로 알려드릴게요.
          </p>
          <p style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 12 }}>안내는 언제든 끝낼 수 있고, 화면 위 사용법 보기로 다시 볼 수 있어요.</p>
        </div>
      )}
    </OnboardingFrame>
  );
};

export default OfficeOnboardingModal;
