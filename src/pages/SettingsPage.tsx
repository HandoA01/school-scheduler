import React, { useEffect, useState } from 'react';
import { getAutoLaunch, setAutoLaunch, selectFolder, backupData, restoreData, openFolder } from '../lib/storage';
import { getAutoLogin, setAutoLogin, applyAutoLoginPersistence } from '../lib/autoLogin';
import { auth, db } from '../firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth';
import {
  startHandover, cancelHandover, getMyPendingHandover,
  listClaimableHandovers, claimHandover, type HandoverRecord, type HandoverReason,
} from '../lib/handover';
import { normalizeSchool, gradeCountOf } from '../lib/normalize';
import { toDateInput, todayDateInput } from '../lib/date';
import { loadTeacherRoster, upsertTeacherRosterEntry, deleteTeacherRosterEntry, addTeacherRosterClasses } from '../lib/teacherRoster';
import { loadSchoolStats, upsertSchoolStats, findSchoolStats } from '../lib/schoolStats';
import PageTitle from '../components/ui/PageTitle';
import ToggleSwitch from '../components/ui/ToggleSwitch';
import { BirthdaySettingRow } from '../components/home/BirthdaySettingRow';
import ActionButton from '../components/ui/ActionButton';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import RegionSelect from '../components/RegionSelect';
import TeacherRosterEditor from '../components/teacher/TeacherRosterEditor';
import StaffRosterEditor from '../components/teacher/StaffRosterEditor';
import { loadStaffRoster, saveStaffYear } from '../lib/staffRoster';
import { loadSchoolClasses } from '../lib/schoolFeed';
import { currentSchoolYear } from '../lib/schoolYear';
import { useSchoolLink } from '../hooks/useSchoolLink';
import { useUnsavedGuard } from '../hooks/useUnsavedGuard';
import { ZOOM_OPTIONS, DEFAULT_ZOOM, getSavedZoom, applyZoom } from '../hooks/useZoomControl';
import { useTheme, type Theme } from '../store/themeStore';
import type { UserProfile, TeacherRosterEntry, SchoolStats, StaffEntry } from '../types';

interface Props {
  profile: UserProfile;
  onProfileUpdate: (profile: UserProfile) => void;
}

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '9px 12px', border: '1px solid var(--border)', borderRadius: 8,
  fontSize: 11, color: 'var(--text)', fontFamily: 'inherit', boxSizing: 'border-box',
};
const labelStyle: React.CSSProperties = { fontSize: 10, fontWeight: 600, color: 'var(--text)', marginBottom: 6, display: 'block' };

const defaultScheduledDate = () => { const d = new Date(); d.setDate(d.getDate() + 14); return toDateInput(d); };
const formatKoreanDate = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
};

const SettingsPage: React.FC<Props> = ({ profile, onProfileUpdate }) => {
  const [autoLaunch, setAutoLaunchState] = useState(false);
  const [loading, setLoading] = useState(true);
  const [autoLogin, setAutoLoginState] = useState(getAutoLogin);
  const [zoom, setZoom] = useState(getSavedZoom);
  const { theme, setTheme } = useTheme();

  const [name, setName]         = useState(profile.name ?? '');
  const [province, setProvince] = useState(profile.province ?? '');
  const [region, setRegion]     = useState(profile.region ?? '');
  const [school, setSchool]     = useState(profile.school ?? '');
  const [email, setEmail]   = useState(profile.email ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved]   = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword]         = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwError, setPwError]   = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwSaved, setPwSaved]   = useState(false);

  // 개인정보/비밀번호 입력 중이면 사이드바 이동 시 확인 팝업
  useUnsavedGuard(
    name !== (profile.name ?? '') || province !== (profile.province ?? '') || region !== (profile.region ?? '')
    || school !== (profile.school ?? '') || email !== (profile.email ?? '')
    || !!currentPassword || !!newPassword || !!confirmPassword,
  );

  const [backupBusy, setBackupBusy]     = useState(false);
  const [backupMsg, setBackupMsg]       = useState('');
  const [lastBackupPath, setLastBackupPath] = useState('');
  const [restoreBusy, setRestoreBusy]   = useState(false);
  const [restoreMsg, setRestoreMsg]     = useState('');
  const [showGuide, setShowGuide]       = useState(false);

  const [myHandover, setMyHandover]         = useState<HandoverRecord | null>(null);
  const [claimable, setClaimable]           = useState<HandoverRecord[]>([]);
  const [handoverLoading, setHandoverLoading] = useState(true);
  const [handoverBusy, setHandoverBusy]     = useState(false);

  const [showHandoverForm, setShowHandoverForm] = useState(false);
  const [reason, setReason]             = useState<HandoverReason | ''>('');
  const [successorName, setSuccessorName] = useState('');
  const [scheduledDate, setScheduledDate] = useState(defaultScheduledDate());
  const [formError, setFormError]       = useState('');

  const [teacherRoster, setTeacherRoster] = useState<TeacherRosterEntry[]>([]);
  const [tab, setTab] = useState<'general' | 'staff'>('general');
  const [staffRoster, setStaffRoster] = useState<StaffEntry[] | null>(null); // 불러오기 전엔 null (표는 불러온 뒤 그린다)
  const [staffSaved, setStaffSaved] = useState(false);
  const schoolLink = useSchoolLink(auth.currentUser?.uid ?? '', profile.school ?? '', profile.province, profile.region);

  // 연도별 학생 수 - 실적 보고서 비율 계산에 쓰는 참고값
  const nowYear = new Date().getFullYear();
  const [schoolStats, setSchoolStats] = useState<SchoolStats[]>([]);
  const [statYear, setStatYear] = useState(nowYear);
  const [statTotal, setStatTotal] = useState('');
  const [statMale, setStatMale] = useState('');
  const [statFemale, setStatFemale] = useState('');
  const [statSaving, setStatSaving] = useState(false);
  const [statSaved, setStatSaved] = useState(false);

  useEffect(() => {
    getAutoLaunch().then(v => { setAutoLaunchState(v); setLoading(false); });
    const uid = auth.currentUser?.uid;
    if (uid) loadTeacherRoster(uid).then(setTeacherRoster);
    if (uid) loadSchoolStats(uid).then(setSchoolStats);
    if (uid) loadStaffRoster(uid).then(setStaffRoster).catch(() => setStaffRoster([]));
  }, []);

  useEffect(() => {
    const cur = findSchoolStats(schoolStats, statYear);
    setStatTotal(cur ? String(cur.total) : '');
    setStatMale(cur ? String(cur.male) : '');
    setStatFemale(cur ? String(cur.female) : '');
    setStatSaved(false);
  }, [schoolStats, statYear]);

  const handleSaveSchoolStats = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setStatSaving(true);
    setStatSaved(false);
    try {
      setSchoolStats(await upsertSchoolStats(uid, statYear, parseInt(statTotal, 10) || 0, parseInt(statMale, 10) || 0, parseInt(statFemale, 10) || 0));
      setStatSaved(true);
    } finally { setStatSaving(false); }
  };

  // 명단은 칸마다 따로 저장돼서 저장 버튼을 하나로 묶기 어렵다. 대신 저장된 순간을 보여준다.
  const [rosterSaved, setRosterSaved] = useState(false);

  const handleTeacherRosterUpsert = async (year: number, grade: number, cls: number, teacher: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setTeacherRoster(await upsertTeacherRosterEntry(uid, year, grade, cls, teacher));
    setRosterSaved(true);
    window.setTimeout(() => setRosterSaved(false), 2000);
  };
  // 나이스 학급정보의 학년·반 중 명단에 없는 반만 빈 칸으로 추가 (교사 이름은 나이스에 없음)
  const handleImportClasses = async (year: number): Promise<string> => {
    const uid = auth.currentUser?.uid;
    if (!uid) return '';
    if (!schoolLink.link) return schoolLink.status === 'loading' ? '학교를 찾는 중이에요. 잠시 뒤 다시 눌러 주세요.' : '나이스에서 학교를 찾지 못했어요. 일반 탭의 학교명·지역을 확인해 주세요.';
    const classes = await loadSchoolClasses(schoolLink.link, year);
    if (!classes.length) return `나이스에 ${year}학년도 반 정보가 아직 없어요.`;
    const { roster, added } = await addTeacherRosterClasses(uid, year, classes);
    setTeacherRoster(roster);
    return added ? `${classes.length}개 반 중 ${added}개 반을 추가했어요. 이름만 입력해 주세요.` : `${classes.length}개 반이 이미 모두 있어요.`;
  };

  const handleStaffSave = async (year: number, rows: { role: string; name: string }[]) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setStaffRoster(await saveStaffYear(uid, year, rows));
    setStaffSaved(true);
    window.setTimeout(() => setStaffSaved(false), 2000);
  };

  const handleTeacherRosterDelete = async (year: number, grade: number, cls: number) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setTeacherRoster(await deleteTeacherRosterEntry(uid, year, grade, cls));
  };

  // 지금 로그인된 세션에도 바로 반영된다. 끄면 앱을 닫는 순간 로그인이 풀린다.
  const toggleAutoLogin = async (next: boolean) => {
    setAutoLoginState(next);
    setAutoLogin(next);
    try { await applyAutoLoginPersistence(next); }
    catch { /* 지속성 전환 실패해도 저장된 선택값은 다음 로그인에 적용된다 */ }
  };

  const loadHandoverState = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setHandoverLoading(true);
    const [mine, list] = await Promise.all([
      getMyPendingHandover(uid),
      listClaimableHandovers(normalizeSchool(profile.school), profile.region ?? ''),
    ]);
    setMyHandover(mine);
    setClaimable(list.filter(h => h.fromUid !== uid));
    setHandoverLoading(false);
  };

  useEffect(() => { loadHandoverState(); }, [profile.school, profile.region]);

  const handleSubmitHandover = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    if (!reason) { setFormError('상태(퇴사/인사이동)를 선택해주세요.'); return; }
    if (!scheduledDate) { setFormError('인수인계 예정일을 선택해주세요.'); return; }
    if (scheduledDate < todayDateInput()) { setFormError('예정일은 오늘 이후로 선택해주세요.'); return; }
    setFormError('');
    setHandoverBusy(true);
    await startHandover(
      uid, profile.name, normalizeSchool(profile.school), profile.region ?? '', profile.id, reason,
      new Date(scheduledDate).toISOString(), successorName.trim() || undefined,
    );
    setShowHandoverForm(false);
    setReason('');
    setSuccessorName('');
    setScheduledDate(defaultScheduledDate());
    await loadHandoverState();
    setHandoverBusy(false);
  };

  const [confirmAction, setConfirmAction] = useState<{ message: string; run: () => void } | null>(null);

  const handleCancelHandover = () => {
    if (!myHandover) return;
    setConfirmAction({
      message: '인수인계를 취소하고 내 데이터를 다시 보이게 할까요?',
      run: async () => {
        setHandoverBusy(true);
        await cancelHandover(myHandover.id);
        await loadHandoverState();
        setHandoverBusy(false);
      },
    });
  };

  const handleClaim = (h: HandoverRecord) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setConfirmAction({
      message: `${h.fromName} 선생님의 데이터를 인수받으시겠어요?\n관리자 승인 후 자동으로 반영됩니다.`,
      run: async () => {
        setHandoverBusy(true);
        await claimHandover(h.id, uid, profile.name);
        await loadHandoverState();
        setHandoverBusy(false);
      },
    });
  };

  const toggle = async (next: boolean) => {
    setAutoLaunchState(next);
    const applied = await setAutoLaunch(next);
    setAutoLaunchState(applied);
  };

  const handleSaveProfile = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setSaving(true);
    setSaved(false);
    const updates = { name, province, region, school: normalizeSchool(school), email };
    await updateDoc(doc(db, 'users', uid), updates);
    // 지역 공유자원은 지역(province+region)에 귀속된다. 프로필 지역을 바꾸면 보이는 지역 풀만
    // 바뀔 뿐, 기존 기록을 새 지역으로 끌고 오지 않는다 (예전엔 옮겨서 다른 지역 자료가 통째로 이동하는 버그가 있었음).
    onProfileUpdate({ ...profile, ...updates });
    setSaving(false);
    setSaved(true);
  };

  const handleChangePassword = async () => {
    setPwError('');
    setPwSaved(false);
    if (!currentPassword || !newPassword || !confirmPassword) { setPwError('모든 항목을 입력해주세요.'); return; }
    if (newPassword.length < 6) { setPwError('새 비밀번호는 6자 이상이어야 합니다.'); return; }
    if (newPassword !== confirmPassword) { setPwError('새 비밀번호가 일치하지 않습니다.'); return; }
    const user = auth.currentUser;
    if (!user || !user.email) { setPwError('로그인 정보를 확인할 수 없습니다.'); return; }
    setPwSaving(true);
    try {
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, credential);
      await updatePassword(user, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwSaved(true);
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') setPwError('현재 비밀번호가 올바르지 않습니다.');
      else setPwError('비밀번호 변경에 실패했습니다. 다시 시도해주세요.');
    } finally {
      setPwSaving(false);
    }
  };

  const handleBackup = async () => {
    setBackupMsg('');
    const dest = await selectFolder('백업할 위치 선택 (예: USB, 외장하드)');
    if (!dest) return;
    setBackupBusy(true);
    const result = await backupData(dest);
    setBackupBusy(false);
    if (result.success && result.path) {
      setLastBackupPath(result.path);
      setBackupMsg(`백업이 완료됐어요.\n${result.path}`);
    } else {
      setLastBackupPath('');
      setBackupMsg(`백업 실패: ${result.error ?? '알 수 없는 오류'}`);
    }
  };

  const handleRestore = async () => {
    setRestoreMsg('');
    const source = await selectFolder('복원할 백업 폴더 선택');
    if (!source) return;
    setConfirmAction({
      message: '현재 이 컴퓨터의 데이터를 선택한 백업 폴더의 내용으로 덮어씁니다.\n계속할까요?',
      run: async () => {
        setRestoreBusy(true);
        const result = await restoreData(source);
        setRestoreBusy(false);
        if (result.success) {
          setRestoreMsg('복원이 완료됐어요. 앱을 다시 시작해주세요.');
        } else {
          setRestoreMsg(`복원 실패: ${result.error ?? '알 수 없는 오류'}`);
        }
      },
    });
  };

  return (
    <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%' }}>
      <PageTitle title="설정" breadcrumb={['설정']} />

      <div className="home-tabs" style={{ borderBottom: '1px solid var(--border)', marginTop: 12 }}>
        {([['general', '일반'], ['staff', '교직원']] as const).map(([key, label]) => (
          <button key={key} className={`home-tab-btn ${tab === key ? 'active' : ''}`} onClick={() => setTab(key)}>
            <span className="tab-label">{label}</span>
          </button>
        ))}
      </div>

      {tab === 'staff' && (
      <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap', marginTop: 16, maxWidth: 1500 }}>
        <div style={{ flex: '1 1 520px', minWidth: 0 }}>
      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 10px)', boxShadow: 'var(--shadow-card, none)', padding: '16px 18px', marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>담임교사 명단</span>
          <span style={{ fontSize: 9, color: 'var(--text-muted)', background: 'var(--surface-th)', border: '1px solid var(--border)', borderRadius: 10, padding: '1px 8px' }}>자동 저장</span>
          {rosterSaved && <span style={{ fontSize: 9.5, color: '#16a34a', fontWeight: 600 }}>저장되었습니다</span>}
        </div>
        <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 14 }}>
          학년도·학년·반별 담임교사를 등록해두면, 학생세부정보에서 학년·반을 입력할 때 담임교사가 자동으로 채워집니다.
          이미 등록된 학생도 세부정보를 열면 비어 있던 담임교사 칸이 명단 값으로 자동 반영됩니다. 이름을 입력하고 칸을 벗어나면 바로 저장됩니다. 나이스는 학년·반 목록만 주고 교사 이름은 주지 않아서, 반은 불러오고 이름은 직접 입력해 주세요.
        </div>
        <TeacherRosterEditor roster={teacherRoster} onUpsert={handleTeacherRosterUpsert} onDelete={handleTeacherRosterDelete}
          defaultYear={currentSchoolYear()} gradeCount={gradeCountOf(profile.school ?? '')} onImportClasses={handleImportClasses} />
      </div>

        </div>
        <div style={{ flex: '0 1 420px', minWidth: 0 }}>
      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 10px)', boxShadow: 'var(--shadow-card, none)', padding: '16px 18px', marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>교직원 명단</span>
          <span style={{ fontSize: 9, color: 'var(--text-muted)', background: 'var(--surface-th)', border: '1px solid var(--border)', borderRadius: 10, padding: '1px 8px' }}>자동 저장</span>
          {staffSaved && <span style={{ fontSize: 9.5, color: '#16a34a', fontWeight: 600 }}>저장되었습니다</span>}
        </div>
        <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 14 }}>
          교장·교감 등 담임 외 교직원의 성함을 적어 두면 상담기록에서 이름으로 검색할 수 있고, 고르면 대상상세에 직책이 들어갑니다.
          없는 직책은 '+ 직책 추가'로 넣고, 직책 이름도 바로 고칠 수 있습니다.
        </div>
        {staffRoster && <StaffRosterEditor roster={staffRoster} onSave={handleStaffSave} defaultYear={currentSchoolYear()} />}
      </div>
        </div>
      </div>
      )}

      {tab === 'general' && (<>
      {/* 화면이 넓으면 카드가 여러 열로 나뉜다. columnWidth 라서 열 수는 폭에 따라 자동으로 정해진다 */}
      <div style={{ columnWidth: 470, columnGap: 16, maxWidth: 1500, marginTop: 16 }}>

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 10px)', boxShadow: 'var(--shadow-card, none)', padding: '16px 18px', marginBottom: 16, breakInside: 'avoid' }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)', marginBottom: 14 }}>개인정보 변경</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label style={labelStyle}>이름</label>
            <input style={inputStyle} value={name} onChange={e => { setName(e.target.value); setSaved(false); }} />
          </div>
          <div style={{ display: 'flex', gap: 12 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <label style={labelStyle}>지역</label>
              <RegionSelect
                province={province}
                city={region}
                onChange={(p, c) => { setProvince(p); setRegion(c); setSaved(false); }}
                selectStyle={inputStyle}
              />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <label style={labelStyle}>학교명</label>
              <input style={inputStyle} value={school} onChange={e => { setSchool(e.target.value); setSaved(false); }} />
            </div>
          </div>
          <div>
            <label style={labelStyle}>이메일</label>
            <input style={inputStyle} type="email" value={email} onChange={e => { setEmail(e.target.value); setSaved(false); }} />
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 16 }}>
          <ActionButton variant="primary" onClick={handleSaveProfile} disabled={saving}>
            {saving ? '저장 중...' : '저장'}
          </ActionButton>
          {saved && <span style={{ fontSize: 10, color: 'var(--accent-green)', fontWeight: 600 }}>저장되었습니다</span>}
        </div>
      </div>

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 10px)', boxShadow: 'var(--shadow-card, none)', padding: '16px 18px', marginBottom: 16, breakInside: 'avoid' }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)', marginBottom: 4 }}>학생 수</div>
        <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 14, lineHeight: 1.6 }}>
          실적 보고서에서 참여율 같은 비율을 계산할 때 쓰는 참고값입니다. 학생 명단에 전교생을 모두 등록하지 않아도 정확한 비율이 나옵니다.
          학년도마다 따로 저장됩니다.
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ width: 110 }}>
            <label style={labelStyle}>학년도</label>
            <select value={statYear} onChange={e => setStatYear(Number(e.target.value))} style={{ ...inputStyle, cursor: 'pointer' }}>
              {[nowYear + 1, nowYear, nowYear - 1, nowYear - 2].map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          <div style={{ width: 110 }}>
            <label style={labelStyle}>남학생 수</label>
            <input value={statMale} inputMode="numeric" placeholder="0"
              onChange={e => { setStatMale(e.target.value); const sum = (parseInt(e.target.value, 10) || 0) + (parseInt(statFemale, 10) || 0); if (sum > 0) setStatTotal(String(sum)); }}
              style={inputStyle} />
          </div>
          <div style={{ width: 110 }}>
            <label style={labelStyle}>여학생 수</label>
            <input value={statFemale} inputMode="numeric" placeholder="0"
              onChange={e => { setStatFemale(e.target.value); const sum = (parseInt(statMale, 10) || 0) + (parseInt(e.target.value, 10) || 0); if (sum > 0) setStatTotal(String(sum)); }}
              style={inputStyle} />
          </div>
          <div style={{ width: 120 }}>
            <label style={labelStyle}>전교생 수</label>
            <input value={statTotal} inputMode="numeric" placeholder="0"
              onChange={e => setStatTotal(e.target.value)} style={{ ...inputStyle, fontWeight: 700 }} />
          </div>
          <ActionButton variant="primary" onClick={handleSaveSchoolStats} disabled={statSaving}>
            {statSaving ? '저장 중...' : '저장'}
          </ActionButton>
          {statSaved && <span style={{ fontSize: 10, color: '#16a34a', paddingBottom: 9 }}>저장되었습니다</span>}
        </div>
      </div>

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 10px)', boxShadow: 'var(--shadow-card, none)', padding: '16px 18px', marginBottom: 16, breakInside: 'avoid' }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)', marginBottom: 14 }}>비밀번호 변경</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label style={labelStyle}>현재 비밀번호</label>
            <input style={inputStyle} type="password" value={currentPassword}
              onChange={e => { setCurrentPassword(e.target.value); setPwSaved(false); }} />
          </div>
          <div>
            <label style={labelStyle}>새 비밀번호</label>
            <input style={inputStyle} type="password" placeholder="6자 이상 입력하세요" value={newPassword}
              onChange={e => { setNewPassword(e.target.value); setPwSaved(false); }} />
          </div>
          <div>
            <label style={labelStyle}>새 비밀번호 확인</label>
            <input style={inputStyle} type="password" value={confirmPassword}
              onChange={e => { setConfirmPassword(e.target.value); setPwSaved(false); }} />
          </div>
        </div>
        {pwError && <div style={{ fontSize: 10, color: 'var(--danger)', marginTop: 10 }}>{pwError}</div>}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 16 }}>
          <ActionButton variant="primary" onClick={handleChangePassword} disabled={pwSaving}>
            {pwSaving ? '변경 중...' : '비밀번호 변경'}
          </ActionButton>
          {pwSaved && <span style={{ fontSize: 10, color: 'var(--accent-green)', fontWeight: 600 }}>변경되었습니다</span>}
        </div>
      </div>

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 10px)', boxShadow: 'var(--shadow-card, none)', padding: '16px 18px', marginBottom: 16, breakInside: 'avoid' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>데이터 백업 / 복원</div>
          <span onClick={() => setShowGuide(p => !p)} style={{ fontSize: 9.5, color: 'var(--primary)', fontWeight: 600, cursor: 'pointer' }}>
            {showGuide ? '가이드 닫기' : '안내 보기'}
          </span>
        </div>
        <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 14 }}>
          학생/상담/프로그램/일정 등 이 컴퓨터에 저장된 모든 데이터를 USB나 외장하드로 백업하거나, 백업 파일로 복원합니다.
        </div>

        {showGuide && (
          <div style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 8, padding: '12px 14px', marginBottom: 14, fontSize: 10, color: 'var(--text)', lineHeight: 1.7 }}>
            <div style={{ fontWeight: 600, marginBottom: 6 }}>새 컴퓨터로 옮기는 방법</div>
            <div>1. 기존 컴퓨터에서 아래 <b>백업</b> 버튼을 눌러 USB나 외장하드를 백업 위치로 선택합니다.</div>
            <div>2. USB를 새 컴퓨터에 연결하고, 새 컴퓨터에 이 프로그램을 설치·실행합니다.</div>
            <div>3. 새 컴퓨터의 설정 화면에서 <b>복원</b> 버튼을 눌러 USB 안의 백업 폴더(boksil-data-백업-날짜)를 선택합니다.</div>
            <div>4. 복원이 끝나면 프로그램을 다시 시작하면 데이터가 그대로 옮겨져 있습니다.</div>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <ActionButton variant="primary" onClick={handleBackup} disabled={backupBusy}>
                {backupBusy ? '백업 중...' : '백업'}
              </ActionButton>
              {lastBackupPath && (
                <ActionButton variant="secondary" onClick={() => openFolder(lastBackupPath)}>폴더 열기</ActionButton>
              )}
            </div>
            {backupMsg && <div style={{ fontSize: 9.5, color: 'var(--text-muted)', marginTop: 8, whiteSpace: 'pre-wrap' }}>{backupMsg}</div>}
          </div>
          <div>
            <ActionButton variant="warning" onClick={handleRestore} disabled={restoreBusy}>
              {restoreBusy ? '복원 중...' : '복원'}
            </ActionButton>
            {restoreMsg && <div style={{ fontSize: 9.5, color: 'var(--text-muted)', marginTop: 8, whiteSpace: 'pre-wrap' }}>{restoreMsg}</div>}
          </div>
        </div>
      </div>

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 10px)', boxShadow: 'var(--shadow-card, none)', padding: '16px 18px', marginBottom: 16, breakInside: 'avoid' }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)', marginBottom: 4 }}>인수인계</div>
        <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 14 }}>같은 컴퓨터를 다음 담당자에게 넘길 때, 내가 입력한 데이터를 관리자 승인을 거쳐 이관합니다.</div>

        {handoverLoading ? (
          <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>불러오는 중...</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              {myHandover ? (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 8, padding: '10px 12px' }}>
                  <span style={{ fontSize: 10, color: 'var(--text)' }}>
                    {myHandover.status === 'scheduled'
                      ? `${formatKoreanDate(myHandover.scheduledAt!)}에 인수인계 예약됨 — 그 전까지는 평소처럼 데이터를 사용할 수 있어요.`
                      : '인수인계 대기 중 — 아직 아무도 받지 않았어요.'}
                  </span>
                  <ActionButton variant="warning" onClick={handleCancelHandover} disabled={handoverBusy}>취소</ActionButton>
                </div>
              ) : showHandoverForm ? (
                <div style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 8, padding: '12px' }}>
                  <div style={{ fontSize: 9.5, color: 'var(--text-muted)', marginBottom: 12 }}>
                    인수인계는 보통 2주~한 달 정도 걸려요. 예정일을 여유 있게 잡아두면 그 전까지는 평소처럼 데이터를 계속 사용할 수 있고, 예정일이 되면 자동으로 화면에서 숨겨져 인계 절차가 시작됩니다. 오늘 날짜를 선택하면 지금 바로 시작돼요.
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div>
                      <label style={labelStyle}>상태</label>
                      <div style={{ display: 'flex', gap: 8 }}>
                        {(['퇴사', '인사이동'] as HandoverReason[]).map(r => (
                          <ActionButton key={r} variant={reason === r ? 'primary' : 'secondary'} onClick={() => { setReason(r); setFormError(''); }}>
                            {r}
                          </ActionButton>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label style={labelStyle}>인수인계 예정일</label>
                      <input type="date" style={inputStyle} min={todayDateInput()} value={scheduledDate}
                        onChange={e => { setScheduledDate(e.target.value); setFormError(''); }} />
                    </div>
                    <div>
                      <label style={labelStyle}>후임자 이름 (선택)</label>
                      <input style={inputStyle} value={successorName} onChange={e => setSuccessorName(e.target.value)} placeholder="아직 모르면 비워두세요" />
                    </div>
                    {formError && <div style={{ fontSize: 10, color: 'var(--danger)' }}>{formError}</div>}
                    <div style={{ display: 'flex', gap: 8 }}>
                      <ActionButton variant="primary" onClick={handleSubmitHandover} disabled={handoverBusy}>요청 제출</ActionButton>
                      <ActionButton variant="secondary" onClick={() => { setShowHandoverForm(false); setReason(''); setSuccessorName(''); setScheduledDate(defaultScheduledDate()); setFormError(''); }} disabled={handoverBusy}>취소</ActionButton>
                    </div>
                  </div>
                </div>
              ) : (
                <ActionButton variant="primary" onClick={() => setShowHandoverForm(true)} disabled={handoverBusy}>인수인계</ActionButton>
              )}
            </div>

            <div>
              <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text)', marginBottom: 8 }}>받을 수 있는 인수인계</div>
              {claimable.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {claimable.map(h => (
                    <div key={h.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 8, padding: '10px 12px' }}>
                      <span style={{ fontSize: 10, color: 'var(--text)' }}>{h.fromName} 선생님으로부터 ({h.reason})</span>
                      <ActionButton variant="primary" onClick={() => handleClaim(h)} disabled={handoverBusy}>인수인계 받기</ActionButton>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>같은 학교({profile.school})에서 대기 중인 인수인계가 없습니다.</div>
              )}
            </div>
          </div>
        )}
      </div>

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 10px)', boxShadow: 'var(--shadow-card, none)', padding: '16px 18px', marginBottom: 16, breakInside: 'avoid' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>PC 시작 시 자동 실행</div>
            <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>컴퓨터를 켜면 이 프로그램이 자동으로 실행됩니다.</div>
          </div>
          <ToggleSwitch checked={autoLaunch} onChange={toggle} disabled={loading} />
        </div>
      </div>

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 10px)', boxShadow: 'var(--shadow-card, none)', padding: '16px 18px', marginBottom: 16, breakInside: 'avoid' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>자동로그인</div>
            <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>
              끄면 프로그램을 종료할 때 로그인이 풀려, 다음 실행 시 다시 로그인해야 합니다.
            </div>
          </div>
          <ToggleSwitch checked={autoLogin} onChange={toggleAutoLogin} />
        </div>
      </div>

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 10px)', boxShadow: 'var(--shadow-card, none)', padding: '16px 18px', marginBottom: 16, breakInside: 'avoid' }}>
        <BirthdaySettingRow />
      </div>

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 10px)', boxShadow: 'var(--shadow-card, none)', padding: '16px 18px', marginBottom: 16, breakInside: 'avoid' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>디자인</div>
            <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>화면 색과 모양을 고릅니다. 입력한 내용과 기능은 같습니다.</div>
          </div>
          <select value={theme} onChange={e => setTheme(e.target.value as Theme)}
            style={{ ...inputStyle, width: 'auto', cursor: 'pointer' }}>
            <option value="default">기본</option>
            <option value="bright">컬러</option>
          </select>
        </div>
      </div>

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 10px)', boxShadow: 'var(--shadow-card, none)', padding: '16px 18px', marginBottom: 16, breakInside: 'avoid' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>화면 배율</div>
            <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>글자와 화면 크기를 조절합니다. 고른 배율은 다음 실행 때도 유지됩니다.</div>
          </div>
          <select value={zoom} onChange={e => { const z = Number(e.target.value); setZoom(z); applyZoom(z); }}
            style={{ ...inputStyle, width: 'auto', cursor: 'pointer' }}>
            {ZOOM_OPTIONS.map(z => <option key={z} value={z}>{Math.round(z * 100)}%{z === DEFAULT_ZOOM ? ' (기본)' : ''}</option>)}
          </select>
        </div>
      </div>

      </div>
      </>)}

      <ConfirmDialog open={!!confirmAction} title="설정" message={confirmAction?.message ?? ''}
        onConfirm={() => { confirmAction?.run(); setConfirmAction(null); }}
        onCancel={() => setConfirmAction(null)} />
    </div>
  );
};

export default SettingsPage;
