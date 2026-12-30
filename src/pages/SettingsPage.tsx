import React, { useEffect, useState } from 'react';
import Select from '../components/ui/Select';
import { User, Monitor, School, KeyRound, Database, RotateCcw, ArrowRightLeft, CalendarRange } from 'lucide-react';
import { getAutoLaunch, setAutoLaunch, selectFolder, backupData, restoreData, openFolder, relaunchApp } from '../lib/storage';
import { getAutoLogin, setAutoLogin, applyAutoLoginPersistence } from '../lib/autoLogin';
import { auth, db } from '../firebase';
import { doc, updateDoc, getDoc } from 'firebase/firestore';
import { saveIdLock } from '../lib/idLock';
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth';
import {
  startHandover, cancelHandover, getMyPendingHandover,
  listClaimableHandovers, claimHandover, type HandoverRecord, type HandoverReason,
} from '../lib/handover';
import { normalizeSchool, gradeCountOf, isOfficeName } from '../lib/normalize';
import { SET_FILE, writeMine, loadOfficeSettings, resolvePeriod } from '../lib/officeReport';
import MonthDaySelect from '../components/MonthDaySelect';
import { toDateInput, todayDateInput } from '../lib/date';
import { loadTeacherRoster, upsertTeacherRosterEntry, deleteTeacherRosterEntry } from '../lib/teacherRoster';
import { loadSchoolStats, upsertSchoolStats, findSchoolStats } from '../lib/schoolStats';
import PageTitle from '../components/ui/PageTitle';
import ToggleSwitch from '../components/ui/ToggleSwitch';
import { Card, CardNote, CardFoot } from '../components/ui/Card';
import { FieldRow, fieldInput } from '../components/ui/FieldRow';
import Tabs from '../components/ui/Tabs';
import { BirthdaySettingRow } from '../components/home/BirthdaySettingRow';
import { useTour } from '../components/tour/TourOverlay';
import ActionButton from '../components/ui/ActionButton';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import RegionSelect from '../components/RegionSelect';
import TeacherRosterEditor from '../components/teacher/TeacherRosterEditor';
import StaffRosterEditor from '../components/teacher/StaffRosterEditor';
import Boksil3Import from '../components/Boksil3Import';
import { loadStaffRoster, saveStaffYear } from '../lib/staffRoster';
import { importRosterClasses } from '../lib/schoolFeed';
import { currentSchoolYear } from '../lib/schoolYear';
import { useSchoolLink } from '../hooks/useSchoolLink';
import { useUnsavedGuard } from '../hooks/useUnsavedGuard';
import { ZOOM_OPTIONS, DEFAULT_ZOOM, getSavedZoom, applyZoom } from '../hooks/useZoomControl';
import { useTheme, useMotion, type Theme, type Motion } from '../store/themeStore';
import type { UserProfile, TeacherRosterEntry, SchoolStats, StaffEntry } from '../types';

interface Props {
  profile: UserProfile;
  onProfileUpdate: (profile: UserProfile) => void;
  /** 교육청 계정: 처음 설정 창 다시 열기 */
  onOpenOfficeSetup?: () => void;
}


const defaultScheduledDate = () => { const d = new Date(); d.setDate(d.getDate() + 14); return toDateInput(d); };
const formatKoreanDate = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
};

const SettingsPage: React.FC<Props> = ({ profile, onProfileUpdate, onOpenOfficeSetup }) => {
  // 교육청 계정은 학교용 항목(교직원 탭·학생 수·생일)을 빼고 보고 기간을 둔다
  const office = profile.orgType === 'office';
  const [period, setPeriod] = useState<{ start: string; end: string } | null>(null);
  useEffect(() => { if (office) loadOfficeSettings(profile.uid, profile.school).then(s => setPeriod({ start: s.start, end: s.end })); }, [office, profile.uid]); // eslint-disable-line react-hooks/exhaustive-deps
  const changePeriod = async (k: 'start' | 'end', v: string) => {
    if (!period) return;
    const next = { ...period, [k]: v };
    setPeriod(next);
    const s = await loadOfficeSettings(profile.uid, profile.school);
    await writeMine(SET_FILE, profile.uid, [{ ...s, ...next }]);
  };
  const [autoLaunch, setAutoLaunchState] = useState(false);
  const [loading, setLoading] = useState(true);
  const [autoLogin, setAutoLoginState] = useState(getAutoLogin);
  const [zoom, setZoom] = useState(getSavedZoom);
  const { theme, setTheme } = useTheme();
  const { motion, setMotion } = useMotion();

  const [name, setName]         = useState(profile.name ?? '');
  const [province, setProvince] = useState(profile.province ?? '');
  const [region, setRegion]     = useState(profile.region ?? '');
  const [school, setSchool]     = useState(profile.school ?? '');
  const [email, setEmail]   = useState(profile.email ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved]   = useState(false);
  const [profileError, setProfileError] = useState('');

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
  const schoolLink = useSchoolLink(auth.currentUser?.uid ?? '', office ? '' : profile.school ?? '', profile.province, profile.region); // 교육청은 나이스 학교가 아니라 찾지 않음

  // 연도별 학생 수 - 실적 보고서 비율 계산에 쓰는 참고값
  const nowYear = currentSchoolYear(); // 학생 수는 학년도별 (실적표가 학년도로 찾는다)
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
  const handleImportClasses = async (year: number): Promise<string> => {
    const uid = auth.currentUser?.uid;
    if (!uid) return '';
    const { roster, msg } = await importRosterClasses(uid, schoolLink, year);
    if (roster) setTeacherRoster(roster);
    return msg;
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
    try {
      await startHandover(
        uid, profile.name, normalizeSchool(profile.school), profile.region ?? '', profile.id ?? '', reason,
        new Date(scheduledDate).toISOString(), successorName.trim() || undefined,
      );
    } catch {
      setFormError('요청을 보내지 못했어요. 인터넷 연결을 확인하고 다시 시도해주세요.');
      setHandoverBusy(false);
      return;
    }
    setShowHandoverForm(false);
    setReason('');
    setSuccessorName('');
    setScheduledDate(defaultScheduledDate());
    await loadHandoverState();
    setHandoverBusy(false);
  };

  const [confirmAction, setConfirmAction] = useState<{ message: string; run: () => void } | null>(null);
  const [restartMsg, setRestartMsg] = useState<string | null>(null);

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
    if (office && !isOfficeName(school)) { setProfileError("교육청명은 'OO교육지원청'이나 'OO교육청'으로 끝나야 해요."); return; }
    setProfileError('');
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
      // 아이디 문서의 이메일 잠금도 새 비밀번호로 (lib/idLock) — 다음에도 아이디로 로그인되게
      const myId = (await getDoc(doc(db, 'users', user.uid))).data()?.id as string | undefined;
      if (myId) await saveIdLock(myId, user.email, newPassword);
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
      message: '지금 이 컴퓨터의 데이터를 고른 백업 폴더의 내용으로 바꿉니다.\n지금 데이터는 문서 폴더에 따로 복사해 두니, 잘못 골랐으면 그걸로 다시 복원하면 돼요.\n계속할까요?',
      run: async () => {
        setRestoreBusy(true);
        const result = await restoreData(source);
        setRestoreBusy(false);
        // 성공·실패 모두 큰 창으로 알리고, 확인을 누르면 다시 시작한다 (복원 뒤에는 다시 시작해야 저장된다)
        if (result.success) {
          setRestartMsg(`복원했어요.\n복원 전 데이터는 아래 폴더에 따로 두었어요.\n${result.safetyPath ?? ''}\n\n[다시 시작]을 누르면 복실이가 다시 켜져요.`);
        } else if (result.safetyPath) {
          setRestartMsg(`복원하다가 멈췄어요.\n${result.error ?? ''}\n\n[다시 시작]을 누르면 복실이가 다시 켜져요.`);
        } else {
          setRestoreMsg(`복원 실패: ${result.error ?? '알 수 없는 오류'}`);
        }
      },
    });
  };

  return (
    <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%' }}>
      <PageTitle title="설정" breadcrumb={['설정']} />

      <div>
        {!office && <Tabs tabs={[['general', '일반'], ['staff', '교직원']] as const} value={tab} onChange={setTab} />}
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

      {tab === 'general' && (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 16, marginTop: 16, alignItems: 'stretch' }}>

      <Card icon={<User size={16} />} title="기본정보">
        <FieldRow label="이름"><input style={fieldInput} value={name} onChange={e => { setName(e.target.value); setSaved(false); }} /></FieldRow>
        <FieldRow label="지역">
          <RegionSelect province={province} city={region} onChange={(p, c) => { setProvince(p); setRegion(c); setSaved(false); }} selectStyle={fieldInput} />
        </FieldRow>
        <FieldRow label={office ? '교육청명' : '학교명'}><input style={fieldInput} value={school} onChange={e => { setSchool(e.target.value); setSaved(false); }} /></FieldRow>
        <FieldRow label="이메일"><input style={fieldInput} type="email" value={email} onChange={e => { setEmail(e.target.value); setSaved(false); }} /></FieldRow>
        {profileError && <div style={{ fontSize: 10, color: 'var(--danger)' }}>{profileError}</div>}
        <CardFoot>
          {saved && <span style={{ fontSize: 10, color: 'var(--accent-green)', fontWeight: 600 }}>저장되었습니다</span>}
          <ActionButton variant="primary" onClick={handleSaveProfile} disabled={saving}>{saving ? '저장 중...' : '저장'}</ActionButton>
        </CardFoot>
      </Card>

      <Card icon={<Monitor size={16} />} title="화면·실행 환경">
        {!office && <FieldRow label="디자인">{/* 교육청 계정은 컬러 모드 고정 */}
          <Select<Theme> value={theme} onChange={setTheme} style={fieldInput}
            options={[{ value: 'default', label: '기본' }, { value: 'bright', label: '컬러' }]} />
        </FieldRow>}
        <FieldRow label="움직임" hint="버튼을 누르거나 창이 열릴 때 말랑하게 움직여요.">
          <Select<Motion> value={motion} onChange={setMotion} style={fieldInput}
            options={[{ value: 'soft', label: '살짝 말랑' }, { value: 'bouncy', label: '확실히 띠용' }, { value: 'off', label: '끄기' }]} />
        </FieldRow>
        <FieldRow label="화면 배율">
          <Select value={zoom} onChange={z => { setZoom(z); applyZoom(z); }} style={fieldInput}
            options={ZOOM_OPTIONS.map(z => ({ value: z, label: `${Math.round(z * 100)}%${z === DEFAULT_ZOOM ? ' (기본)' : ''}` }))} />
        </FieldRow>
        <FieldRow label="PC 시작 시 실행" hint="컴퓨터를 켜면 이 프로그램이 자동으로 실행됩니다.">
          <ToggleSwitch showState checked={autoLaunch} onChange={toggle} disabled={loading} />
        </FieldRow>
        <FieldRow label="자동로그인" hint="끄면 프로그램을 닫을 때 로그인이 풀립니다.">
          <ToggleSwitch showState checked={autoLogin} onChange={toggleAutoLogin} />
        </FieldRow>
        {!office && <FieldRow label="생일 표시" hint="지원 대상(일반 외)·사례관리 학생의 생일을 달력과 할 일 창에 보여 줍니다.">
          <BirthdaySettingRow bare />
        </FieldRow>}
        <FieldRow label="사용법 안내" hint="화면을 돌아다니며 어디서 무엇을 하는지 말풍선으로 다시 알려 줍니다.">
          <ActionButton variant="secondary" onClick={() => useTour.getState().start()}>다시 보기</ActionButton>
        </FieldRow>
        {office && onOpenOfficeSetup && <FieldRow label="처음 설정" hint="교육청 확인과 보고 기간을 처음 설정 창에서 다시 정합니다.">
          <ActionButton variant="secondary" onClick={onOpenOfficeSetup}>다시 보기</ActionButton>
        </FieldRow>}
      </Card>

      {office && period && (
      <Card icon={<CalendarRange size={16} />} title="보고 기간">
        <FieldRow label="시작"><MonthDaySelect value={period.start} onChange={v => changePeriod('start', v)} /></FieldRow>
        <FieldRow label="끝"><MonthDaySelect value={period.end} onChange={v => changePeriod('end', v)} /></FieldRow>
        <CardNote>월·일만 정하면 해마다 그 해 날짜로 바뀌어요. 끝이 시작보다 앞이면(3월 1일~2월 말일 등) 다음 해까지예요. 2월 말일은 윤년이면 29일로 알아서 바뀌어요. 바꾸면 바로 저장돼요.<br />
          지금 적용: <b>{resolvePeriod(period.start, period.end).start} ~ {resolvePeriod(period.start, period.end).end}</b></CardNote>
      </Card>
      )}

      {!office && (
      <Card icon={<School size={16} />} title="학생 수">
        <FieldRow label="학년도">
          <Select value={statYear} onChange={setStatYear} style={fieldInput}
            options={[nowYear + 1, nowYear, nowYear - 1, nowYear - 2].map(y => ({ value: y, label: String(y) }))} />
        </FieldRow>
        <FieldRow label="남학생 수">
          <input value={statMale} inputMode="numeric" placeholder="0" style={fieldInput}
            onChange={e => { setStatMale(e.target.value); const sum = (parseInt(e.target.value, 10) || 0) + (parseInt(statFemale, 10) || 0); if (sum > 0) setStatTotal(String(sum)); }} />
        </FieldRow>
        <FieldRow label="여학생 수">
          <input value={statFemale} inputMode="numeric" placeholder="0" style={fieldInput}
            onChange={e => { setStatFemale(e.target.value); const sum = (parseInt(statMale, 10) || 0) + (parseInt(e.target.value, 10) || 0); if (sum > 0) setStatTotal(String(sum)); }} />
        </FieldRow>
        <FieldRow label="전교생 수">
          <input value={statTotal} inputMode="numeric" placeholder="0" onChange={e => setStatTotal(e.target.value)} style={{ ...fieldInput, fontWeight: 700 }} />
        </FieldRow>
        <CardNote>실적 보고서에서 참여율 같은 비율을 계산할 때 쓰는 참고값이에요. 학년도마다 따로 저장됩니다.</CardNote>
        <CardFoot>
          {statSaved && <span style={{ fontSize: 10, color: 'var(--accent-green)', fontWeight: 600 }}>저장되었습니다</span>}
          <ActionButton variant="primary" onClick={handleSaveSchoolStats} disabled={statSaving}>{statSaving ? '저장 중...' : '저장'}</ActionButton>
        </CardFoot>
      </Card>
      )}

      <Card icon={<KeyRound size={16} />} title="비밀번호 변경">
        <FieldRow label="현재 비밀번호">
          <input style={fieldInput} type="password" value={currentPassword} onChange={e => { setCurrentPassword(e.target.value); setPwSaved(false); }} />
        </FieldRow>
        <FieldRow label="새 비밀번호">
          <input style={fieldInput} type="password" placeholder="6자 이상" value={newPassword} onChange={e => { setNewPassword(e.target.value); setPwSaved(false); }} />
        </FieldRow>
        <FieldRow label="비밀번호 확인">
          <input style={fieldInput} type="password" value={confirmPassword} onChange={e => { setConfirmPassword(e.target.value); setPwSaved(false); }} />
        </FieldRow>
        {pwError && <div style={{ fontSize: 10, color: 'var(--danger)' }}>{pwError}</div>}
        <CardFoot>
          {pwSaved && <span style={{ fontSize: 10, color: 'var(--accent-green)', fontWeight: 600 }}>변경되었습니다</span>}
          <ActionButton variant="primary" onClick={handleChangePassword} disabled={pwSaving}>{pwSaving ? '변경 중...' : '비밀번호 변경'}</ActionButton>
        </CardFoot>
      </Card>

      <Card icon={<Database size={16} />} title="데이터 백업 및 복원"
        extra={<span onClick={() => setShowGuide(p => !p)} style={{ fontSize: 10, color: 'var(--primary)', fontWeight: 600, cursor: 'pointer' }}>{showGuide ? '가이드 닫기' : '안내 보기'}</span>}>
        <CardNote>이 컴퓨터에 저장된 모든 데이터(학생·상담·프로그램·일정 등)를 USB나 외장하드로 백업하거나, 백업 폴더로 복원합니다.</CardNote>
        {showGuide && (
          <div style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 'var(--r-8)', padding: '12px 14px', fontSize: 10, color: 'var(--text)', lineHeight: 1.7 }}>
            <div style={{ fontWeight: 600, marginBottom: 6 }}>새 컴퓨터로 옮기는 방법</div>
            <div>1. 기존 컴퓨터에서 <b>지금 백업하기</b>를 눌러 USB나 외장하드를 백업 위치로 선택합니다.</div>
            <div>2. USB를 새 컴퓨터에 연결하고, 새 컴퓨터에 이 프로그램을 설치·실행합니다.</div>
            <div>3. 새 컴퓨터의 설정 화면에서 <b>복원하기</b>를 눌러 USB 안의 백업 폴더(boksil-data-백업-날짜)를 선택합니다.</div>
            <div>4. 복원이 끝나면 [다시 시작]을 눌러요. 복실이가 다시 켜지면 데이터가 그대로 옮겨져 있습니다. 복원 전 데이터는 문서 폴더의 boksil-data-복원전-날짜 폴더에 따로 남아요.</div>
          </div>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <ActionButton variant="primary" onClick={handleBackup} disabled={backupBusy} style={{ justifyContent: 'center' }}>
            <Database size={13} />{backupBusy ? '백업 중...' : '지금 백업하기'}
          </ActionButton>
          <ActionButton variant="secondary" onClick={handleRestore} disabled={restoreBusy} style={{ justifyContent: 'center' }}>
            <RotateCcw size={13} />{restoreBusy ? '복원 중...' : '복원하기'}
          </ActionButton>
        </div>
        {backupMsg && (
          <div style={{ fontSize: 9.5, color: 'var(--text-muted)', whiteSpace: 'pre-wrap' }}>
            {backupMsg}
            {lastBackupPath && <span onClick={() => openFolder(lastBackupPath)} style={{ marginLeft: 6, color: 'var(--primary)', fontWeight: 600, cursor: 'pointer' }}>폴더 열기</span>}
          </div>
        )}
        {restoreMsg && <div style={{ fontSize: 9.5, color: 'var(--text-muted)', whiteSpace: 'pre-wrap' }}>{restoreMsg}</div>}
        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text)' }}>이전 복실이 자료 불러오기</div>
          <CardNote>이전 복실이(복실이3)에서 쓰던 엑셀 파일(상담일지·협의회·자원연계 시트)을 한 번에 가져와요. 가정방문은 가정방문 기록으로, 사례회의는 사례회의 기록으로 따로 들어가요. 가져오기 전에 미리보기에서 확인하고 뺄 줄은 체크를 끌 수 있고, 이미 있는 기록은 건너뛰어요. 한셀 파일은 .xlsx로 저장한 뒤 올려 주세요.</CardNote>
          <Boksil3Import style={{ justifyContent: 'center' }} />
        </div>
      </Card>

      <Card icon={<ArrowRightLeft size={16} />} title="인수인계">
        <CardNote>같은 컴퓨터를 다음 담당자에게 넘길 때, 내가 입력한 데이터를 관리자 승인을 거쳐 이관합니다.</CardNote>
        {handoverLoading ? (
          <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>불러오는 중...</div>
        ) : (<>
          {myHandover ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 'var(--r-8)', padding: '10px 12px' }}>
              <span style={{ fontSize: 10, color: 'var(--text)' }}>
                {myHandover.status === 'scheduled'
                  ? `${formatKoreanDate(myHandover.scheduledAt!)}에 인수인계 예약됨 — 그 전까지는 평소처럼 데이터를 사용할 수 있어요.`
                  : '인수인계 대기 중 — 아직 아무도 받지 않았어요.'}
              </span>
              <ActionButton variant="warning" onClick={handleCancelHandover} disabled={handoverBusy}>취소</ActionButton>
            </div>
          ) : showHandoverForm ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 'var(--r-8)', padding: 12 }}>
              <div style={{ fontSize: 9.5, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                인수인계는 보통 2주~한 달 정도 걸려요. 예정일 전까지는 평소처럼 데이터를 쓸 수 있고, 예정일이 되면 화면에서 숨겨져 인계 절차가 시작됩니다. 오늘 날짜를 고르면 바로 시작돼요.
              </div>
              <FieldRow label="상태">
                <div style={{ display: 'flex', gap: 6 }}>
                  {(['퇴사', '인사이동'] as HandoverReason[]).map(r => (
                    <ActionButton key={r} variant={reason === r ? 'primary' : 'secondary'} onClick={() => { setReason(r); setFormError(''); }}>{r}</ActionButton>
                  ))}
                </div>
              </FieldRow>
              <FieldRow label="예정일">
                <input type="date" style={fieldInput} min={todayDateInput()} value={scheduledDate} onChange={e => { setScheduledDate(e.target.value); setFormError(''); }} />
              </FieldRow>
              <FieldRow label="후임자 (선택)">
                <input style={fieldInput} value={successorName} onChange={e => setSuccessorName(e.target.value)} placeholder="모르면 비워두세요" />
              </FieldRow>
              {formError && <div style={{ fontSize: 10, color: 'var(--danger)' }}>{formError}</div>}
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <ActionButton variant="secondary" onClick={() => { setShowHandoverForm(false); setReason(''); setSuccessorName(''); setScheduledDate(defaultScheduledDate()); setFormError(''); }} disabled={handoverBusy}>취소</ActionButton>
                <ActionButton variant="primary" onClick={handleSubmitHandover} disabled={handoverBusy}>요청 제출</ActionButton>
              </div>
            </div>
          ) : (
            <div><ActionButton variant="primary" onClick={() => setShowHandoverForm(true)} disabled={handoverBusy}>인수인계 요청</ActionButton></div>
          )}
          <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text)', marginTop: 4 }}>받을 수 있는 인수인계</div>
          {claimable.length > 0 ? claimable.map(h => (
            <div key={h.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 'var(--r-8)', padding: '10px 12px' }}>
              <span style={{ fontSize: 10, color: 'var(--text)' }}>{h.fromName} 선생님으로부터 ({h.reason})</span>
              {h.status === 'scheduled'
                ? <span style={{ fontSize: 10, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{formatKoreanDate(h.scheduledAt!)}부터 받을 수 있어요</span>
                : <ActionButton variant="primary" onClick={() => handleClaim(h)} disabled={handoverBusy}>인수인계 받기</ActionButton>}
            </div>
          )) : (
            <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>같은 {office ? '기관' : '학교'}({profile.school})에서 대기 중인 인수인계가 없습니다.</div>
          )}
        </>)}
      </Card>

      </div>
      )}

      {/* 복원 뒤: 닫을 수 없고 다시 시작만 (바깥을 눌러도 다시 시작) */}
      <ConfirmDialog open={restartMsg !== null} title="데이터 복원" message={restartMsg ?? ''} hideCancel confirmVariant="primary" confirmLabel="다시 시작"
        onConfirm={() => { relaunchApp(); }} />
      <ConfirmDialog open={!!confirmAction} title="설정" message={confirmAction?.message ?? ''}
        onConfirm={() => { confirmAction?.run(); setConfirmAction(null); }}
        onCancel={() => setConfirmAction(null)} />
    </div>
  );
};

export default SettingsPage;
