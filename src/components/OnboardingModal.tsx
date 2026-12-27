import React, { useEffect, useRef, useState } from 'react';
import { auth } from '../firebase';
import { loadTeacherRoster, upsertTeacherRosterEntry, deleteTeacherRosterEntry } from '../lib/teacherRoster';
import { gradeCountOf } from '../lib/normalize';
import { loadSchoolStats, upsertSchoolStats, findSchoolStats } from '../lib/schoolStats';
import TeacherRosterEditor from './teacher/TeacherRosterEditor';
import ActionButton from './ui/ActionButton';
import { useSchoolLink } from '../hooks/useSchoolLink';
import { importRosterClasses } from '../lib/schoolFeed';
import { useStudentImport } from '../hooks/useStudentImport';
import { readData } from '../lib/storage';
import { currentSchoolYear } from '../lib/schoolYear';
import { useTheme } from '../store/themeStore';
import { ZOOM_OPTIONS, DEFAULT_ZOOM, getSavedZoom, applyZoom } from '../hooks/useZoomControl';
import ImportPreviewModal from './student/ImportPreviewModal';
import ConfirmDialog from './ui/ConfirmDialog';
import { useTour } from './tour/TourOverlay';
import Select from './ui/Select';
import { BirthdaySettingRow } from './home/BirthdaySettingRow';
import type { TeacherRosterEntry } from '../types';
import LoadingPopup from './ui/LoadingPopup';

interface Props {
  /** 마지막 단계까지 마쳤을 때 (다시 띄우지 않도록 기록) */
  onDone: () => void;
  school: string;
  province?: string;
  region?: string;
}

const STEPS = ['학교 확인', '담임교사 명단', '학생 명단', '학생 수', '화면 고르기', '시작하기'];
const S_SCHOOL = 0, S_ROSTER = 1, S_STUDENTS = 2, S_STATS = 3, S_THEME = 4;

const THEMES = [
  { value: 'default' as const, title: '기본', desc: '차분하고 전문적인 화면' },
  { value: 'bright' as const, title: '컬러', desc: '색이 많은 밝고 산뜻한 화면' },
];
// 학년도(3월 시작): 2월에 처음 설정해도 실적표가 찾는 학년도로 저장되게 (설정 화면과 같은 기준)
const thisYear = currentSchoolYear();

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

  // 학생 명단 엑셀 불러오기 (학생목록과 같은 기능)
  const [studentCount, setStudentCount] = useState(0);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const studentFileRef = useRef<HTMLInputElement>(null);
  const countStudents = async () => {
    const all = await readData<{ userId?: string }>('students.json');
    setStudentCount(all.filter(s => s.userId === uid0 || s.userId === '').length);
  };
  useEffect(() => { countStudents(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const studentImport = useStudentImport(countStudents, setImportMsg);

  // 화면 고르기: 누르는 즉시 바뀌어서 직접 보고 고를 수 있다 (설정에서 언제든 다시 바꿈)
  const { theme, setTheme } = useTheme();
  const [zoom, setZoom] = useState(getSavedZoom);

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
  const schoolPending = schoolLink.status === 'loading' || schoolLink.status === 'choose';
  const canNext = step === S_SCHOOL ? !schoolPending : step === S_ROSTER ? rosterFilled : step === S_STATS ? statsFilled : true;
  const hint = step === S_SCHOOL
    ? (schoolLink.status === 'choose' ? '아래에서 학교를 골라야 다음으로 넘어갈 수 있습니다.' : '학교를 찾는 중입니다.')
    : step === S_ROSTER
      ? '담임교사를 한 명 이상 등록해야 다음으로 넘어갈 수 있습니다.'
      : '전교생 수를 입력해야 다음으로 넘어갈 수 있습니다.';

  const next = async () => {
    if (!canNext) return;
    if (step === S_STATS) {
      const uid = auth.currentUser?.uid;
      if (uid) {
        setSaving(true);
        try { await upsertSchoolStats(uid, year, parseInt(total, 10) || 0, parseInt(male, 10) || 0, parseInt(female, 10) || 0); }
        finally { setSaving(false); }
      }
    }
    if (step === STEPS.length - 1) { onDone(); useTour.getState().start(); return; }
    setStep(s => s + 1);
  };

  return (
    <>
    <OnboardingFrame steps={STEPS} step={step} canNext={canNext} hint={hint} saving={saving} onPrev={() => setStep(s => s - 1)} onNext={next}>
          {step === S_SCHOOL && (
            <>
              <div style={{ textAlign: 'center', marginBottom: 22 }}>
                <h3 style={{ fontSize: 17, fontWeight: 800, margin: '0 0 8px' }}>우리 학교가 맞는지 확인해주세요</h3>
                <p style={{ fontSize: 10.5, color: 'var(--text-muted)', lineHeight: 1.7, margin: 0 }}>
                  나이스에서 학교를 찾아 연결해두면 학사일정이 달력에 뜨고, 학년·반을 자동으로 불러옵니다.
                </p>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                {schoolLink.status === 'loading' && <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>나이스에서 '{school}'을(를) 찾고 있어요…</p>}
                {schoolLink.status === 'ready' && schoolLink.link && (
                  <div style={{ border: '1px solid var(--primary)', borderRadius: 'var(--r-12)', padding: '16px 28px', textAlign: 'center', minWidth: 360 }}>
                    <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>{schoolLink.link.schoolName}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>{schoolLink.link.address || schoolLink.link.region}</div>
                  </div>
                )}
                {schoolLink.status === 'choose' && schoolLink.candidates.map(c => (
                  <button key={c.schoolCode} type="button" onClick={() => schoolLink.choose(c)}
                    style={{ border: '1px solid var(--border)', borderRadius: 'var(--r-10)', background: 'var(--surface)', padding: '10px 20px', minWidth: 360, cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit' }}>
                    <b style={{ fontSize: 13, color: 'var(--text)' }}>{c.schoolName}</b>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)', marginLeft: 8 }}>{c.address || c.region}</span>
                  </button>
                ))}
                {(schoolLink.status === 'notfound' || schoolLink.status === 'error') && (
                  <>
                    <p style={{ fontSize: 12, color: 'var(--text)', margin: 0 }}>
                      {schoolLink.status === 'error' ? '나이스에 연결하지 못했어요.' : `나이스에서 '${school}'을(를) 찾지 못했어요.`}
                    </p>
                    <ActionButton variant="secondary" onClick={schoolLink.retry}>다시 찾기</ActionButton>
                  </>
                )}
                <p style={{ fontSize: 9.5, color: 'var(--text-muted)', marginTop: 10, textAlign: 'center', lineHeight: 1.7 }}>
                  다른 학교라면 나중에 설정 &gt; 일반에서 학교명·지역을 고치면 다시 찾습니다.<br />
                  연결이 안 돼도 계속할 수 있어요. 학사일정과 반 불러오기만 쓸 수 없습니다.
                </p>
              </div>
            </>
          )}

          {step === S_ROSTER && (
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

          {step === S_STUDENTS && (
            <>
              <div style={{ textAlign: 'center', marginBottom: 22 }}>
                <h3 style={{ fontSize: 17, fontWeight: 800, margin: '0 0 8px' }}>학생 명단을 불러와주세요</h3>
                <p style={{ fontSize: 10.5, color: 'var(--text-muted)', lineHeight: 1.7, margin: 0 }}>
                  교육복지 대상 학생 신청서 엑셀을 고르면, 저장하기 전에 어떻게 읽었는지 먼저 보여드려요.<br />
                  지금 없으면 건너뛰고 나중에 학생관리 &gt; 학생현황 및 조회에서 불러와도 됩니다.
                </p>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                <input ref={studentFileRef} type="file" accept=".xlsx,.xls" style={{ display: 'none' }} onChange={studentImport.onFileChange} />
                <ActionButton variant="primary" onClick={() => studentFileRef.current?.click()}>엑셀 파일 고르기</ActionButton>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>지금 등록된 학생 <b style={{ color: 'var(--primary)' }}>{studentCount}</b>명</span>
              </div>
              <div style={{ maxWidth: 460, margin: '26px auto 0', border: '1px solid var(--border)', borderRadius: 'var(--r-12)', padding: '14px 18px' }}>
                <BirthdaySettingRow />
                <p style={{ fontSize: 9.5, color: 'var(--text-muted)', margin: '8px 0 0', lineHeight: 1.6 }}>
                  생일은 학생 명단의 주민등록번호 앞자리에서 읽어옵니다.
                </p>
              </div>
            </>
          )}

          {step === S_STATS && (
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
                    <Select value={year} onChange={setYear} options={[thisYear + 1, thisYear, thisYear - 1, thisYear - 2].map(y => ({ value: y, label: String(y) }))} />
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

          {step === S_THEME && (
            <>
              <div style={{ textAlign: 'center', marginBottom: 22 }}>
                <h3 style={{ fontSize: 17, fontWeight: 800, margin: '0 0 8px' }}>보기 편한 화면을 골라주세요</h3>
                <p style={{ fontSize: 10.5, color: 'var(--text-muted)', lineHeight: 1.7, margin: 0 }}>
                  누르면 바로 바뀌어요. 설정 &gt; 일반에서 언제든 다시 바꿀 수 있습니다.
                </p>
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 14 }}>
                {THEMES.map(t => (
                  <button key={t.value} type="button" onClick={() => setTheme(t.value)}
                    style={{
                      width: 260, padding: '12px 12px 16px', cursor: 'pointer', fontFamily: 'inherit', background: 'var(--surface)',
                      border: `2px solid ${theme === t.value ? 'var(--primary)' : 'var(--border)'}`, borderRadius: 'var(--r-12)',
                    }}>
                    {/* 두 디자인을 나란히 비교하는 작은 화면 그림 (색은 styles/themePreview.css) */}
                    <div className={`tp tp-${t.value}`} aria-hidden>
                      {t.value === 'bright' && <div className="tp-head" />}
                      <div className="tp-body">
                        <div className="tp-side"><i className="on" /><i /><i /><i /><i /></div>
                        <div className="tp-main">
                          <div className="tp-title">{t.value === 'default' && <b />}<i /></div>
                          <div className="tp-tiles"><i /><i /><i /></div>
                          <div className="tp-card"><i /><i /><i /><i /></div>
                        </div>
                      </div>
                    </div>
                    <div style={{ fontSize: 15, fontWeight: 800, color: theme === t.value ? 'var(--primary)' : 'var(--text)', marginTop: 12 }}>{t.title}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>{t.desc}</div>
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, marginTop: 24 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>글자·화면 크기</span>
                <Select value={zoom} onChange={z => { setZoom(z); applyZoom(z); }} style={{ ...inputS, width: 140 }}
                  options={ZOOM_OPTIONS.map(z => ({ value: z, label: `${Math.round(z * 100)}%${z === DEFAULT_ZOOM ? ' (기본)' : ''}` }))} />
              </div>
            </>
          )}

          {step === STEPS.length - 1 && (
            <>
              <div style={{ padding: '26px 0 18px', textAlign: 'center' }}>
                <h3 style={{ fontSize: 17, fontWeight: 800, margin: '0 0 14px' }}>준비가 끝났습니다</h3>
                <p style={{ fontSize: 12, color: 'var(--text)', lineHeight: 1.9, margin: 0 }}>
                  시작하기를 누르면 화면을 하나씩 돌아다니며<br />
                  어디서 무엇을 하는지 말풍선으로 알려드릴게요.
                </p>
                <p style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 12 }}>
                  안내는 언제든 끝낼 수 있고, 설정 &gt; 일반에서 다시 볼 수 있어요.
                </p>
              </div>
            </>
          )}
    </OnboardingFrame>
    {studentImport.preview && (
      <ImportPreviewModal data={studentImport.preview} onConfirm={studentImport.confirm} onCancel={studentImport.cancel} confirming={studentImport.importing} />
    )}
    <LoadingPopup open={studentImport.busy} message={studentImport.busyMessage} />
    <ConfirmDialog open={importMsg !== null} title="학생 명단" hideCancel confirmVariant="primary"
      message={importMsg ?? ''} onConfirm={() => setImportMsg(null)} />
    </>
  );
};

// 처음 설정 창 틀(단계 표시 + 본문 + 이전/다음). 학교용·교육청용(OfficeOnboardingModal)이 같이 쓴다
export const OnboardingFrame: React.FC<{
  steps: string[]; step: number; canNext: boolean; hint: string; saving?: boolean;
  onPrev: () => void; onNext: () => void; children: React.ReactNode;
}> = ({ steps: STEPS, step, canNext, hint, saving, onPrev, onNext: next, children }) => (
  <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div style={{
        background: 'var(--surface)', borderRadius: 'var(--r-18)', width: '100%', maxWidth: 860, maxHeight: '88vh',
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
                    width: 22, height: 22, borderRadius: 'var(--r-12)', fontSize: 9, fontWeight: 700, // 22px 칸이라 12px면 원
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    background: i <= step ? 'var(--primary)' : 'var(--gray-100)', color: i <= step ? 'var(--surface)' : 'var(--text-faint)',
                  }}>{i + 1}</span>
                  <span style={{ fontSize: 9.5, fontWeight: i === step ? 700 : 500, color: i <= step ? 'var(--text)' : 'var(--text-muted)' }}>{s}</span>
                </div>
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* 본문 - 담임교사 명단이 길어져도 여기만 스크롤된다 */}
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '24px 32px 26px' }}>
          {children}
        </div>

        {/* 아래 버튼 */}
        <div style={{ borderTop: '1px solid #F1F2F6', padding: '14px 32px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
          {!canNext && (
            <span style={{ fontSize: 9.5, color: '#d97706', marginRight: 'auto' }}>{hint}</span>
          )}
          <div style={{ display: 'flex', gap: 8, marginLeft: canNext ? 'auto' : 0, marginRight: 'auto' }}>
            {step > 0 && (
              <ActionButton variant="secondary" onClick={onPrev}>이전</ActionButton>
            )}
            <ActionButton variant="primary" onClick={next} disabled={!canNext || saving}>
              {step === STEPS.length - 1 ? '시작하기' : saving ? '저장 중...' : '다음'}
            </ActionButton>
          </div>
        </div>
      </div>
    </div>
);

export default OnboardingModal;
