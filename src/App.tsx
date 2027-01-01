import { useState, useEffect } from "react";
import { auth, db } from "./firebase";
import { onAuthStateChanged, User, signOut } from "firebase/auth";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import AuthPage from "./AuthPage";
import OnboardingModal from "./components/OnboardingModal";
import OfficeOnboardingModal from "./components/OfficeOnboardingModal";
import WhatsNewModal, { markWhatsNewSeen } from "./components/WhatsNewModal";
import { TourOverlay } from "./components/tour/TourOverlay";
import { OFFICE_TOUR_STEPS } from "./components/tour/tourSteps";
import { Sidebar } from "./components/Sidebar";
import { HomePage } from "./pages/HomePage";
import { ReportPage } from "./pages/ReportPage";
import StudentList from "./pages/StudentList";
import FocusStudentBright from "./pages/bright/FocusStudentBright";
import CounselingPage from "./pages/CounselingPage";
import HomeVisitPage from "./pages/HomeVisitPage";
import AdminPage from "./pages/AdminPage";
import OfficePage, { OFFICE_PAGES, type OfficePageId } from "./pages/OfficePage";
import ProgramManagePage from "./pages/ProgramManagePage";
import ResourceLinkagePage from "./pages/ResourceLinkagePage";
import SettingsPage from "./pages/SettingsPage";
import CouncilPage from "./pages/CouncilPage";
import CaseConferencePage from './pages/CaseConferencePage';
import RegionResourcePage from "./pages/RegionResourcePage";
import QuickLinksPage from "./pages/QuickLinksPage";
import ContactsPage from "./pages/ContactsPage";
import WelfareServiceStatusPage from "./pages/WelfareServiceStatusPage";
import StudentParticipationPage from "./pages/StudentParticipationPage";
import DutyPersonalPage from "./pages/DutyPersonalPage";
import BudgetPage from "./pages/BudgetPage";
import { useScheduleStore } from "./store/scheduleStore";
import { useNavGuard, isNavBlocked } from "./store/navGuardStore";
import ConfirmDialog, { discardProps } from "./components/ui/ConfirmDialog";
import { useZoomControl } from "./hooks/useZoomControl";
import { useSchoolStore } from "./store/schoolStore";
import "./store/uiModeStore";
import { useTheme, getSavedTheme } from "./store/themeStore";
import TopHeader from "./components/bright/TopHeader";
import { BRIGHT_PAGES } from "./pages/bright";
import { completeApprovedHandovers, activateDueHandovers } from "./lib/handover";
import { migrateWelfareServiceData } from "./lib/welfareServiceItems";
import type { UserProfile } from "./types";

const placeholderPages: Record<string, string> = {
  'professional-training':'연수·워크샵',
  'duty-training':        '개인참여 교육',
};

function App() {
  const [user, setUser]             = useState<User | null>(null);
  const [loading, setLoading]       = useState(true);
  const [activePage, setActivePage] = useState('home');
  const [profile, setProfile]       = useState<UserProfile | null>(null);
  // 학년 선택지(초등 6 / 중·고 3)를 쓰는 모든 화면이 같은 학교 정보를 보도록 저장소에 반영
  useEffect(() => { useSchoolStore.getState().setSchool(profile?.school ?? ''); }, [profile?.school]);
  const [homeVisitOpenId, setHomeVisitOpenId] = useState<string | null>(null);
  const goToHomeVisit = (recordId: string) => { setHomeVisitOpenId(recordId); setActivePage('students-visit'); };

  // 저장 안 한 편집이 있는 화면(학생세부정보·프로그램 상세 등)에서 사이드바로 이동하면 확인 팝업
  const [pendingPage, setPendingPage] = useState<string | null>(null);
  // 교육청 계정은 설정 화면이 없어서 처음 설정 창을 다시 열어 교육청·보고 기간을 고친다
  const [officeSetup, setOfficeSetup] = useState(false);
  const navigate = (page: string) => {
    if (page === activePage) return;
    if (isNavBlocked()) { setPendingPage(page); return; }
    setActivePage(page);
  };
  const loadSchedules = useScheduleStore((state) => state.loadSchedules);
  useZoomControl();
  const theme = useTheme((s) => s.theme);
  // 교육청 계정은 컬러 모드로만 본다. 저장된 선택은 그대로 두어, 같은 PC에서 학교 계정으로 바꾸면 원래 디자인으로 돌아간다
  const officeAccount = profile?.orgType === 'office';
  useEffect(() => { useTheme.setState({ theme: officeAccount ? 'bright' : getSavedTheme() }); }, [officeAccount]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        const snap = await getDoc(doc(db, 'users', u.uid));
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          if (data.approved) {
            const expired = data.role !== 'admin' && !!data.expiresAt && new Date(data.expiresAt).getTime() < Date.now();
            if (expired) {
              try { await updateDoc(doc(db, 'users', u.uid), { approved: false }); } catch { /* 규칙이 아직 안 맞아도 로그인 자체는 안 깨지도록 무시 */ }
              setProfile({ ...data, approved: false });
            } else {
              setProfile(data);
              // 어드민에서 볼 마지막 접속 시각 (자동로그인이면 앱을 켤 때마다 갱신)
              updateDoc(doc(db, 'users', u.uid), { lastLoginAt: new Date().toISOString() }).catch(() => { /* 기록 실패해도 로그인은 그대로 */ });
              loadSchedules(u.uid);
              completeApprovedHandovers(u.uid);
              activateDueHandovers(u.uid);
              migrateWelfareServiceData(u.uid);
            }
          } else {
            setProfile(data);
          }
        }
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // 승인 후 첫 접속에만 온보딩을 띄운다. 완료 시각을 계정에 남겨 다시 뜨지 않게 한다.
  const finishOnboarding = async () => {
    markWhatsNewSeen(); // 막 가입한 사람에게는 "새로워진 점"이 필요 없다
    const now = new Date().toISOString();
    setProfile(prev => prev ? { ...prev, onboardedAt: now } : prev);
    const uid = auth.currentUser?.uid;
    if (uid) { try { await updateDoc(doc(db, 'users', uid), { onboardedAt: now }); } catch { /* 기록 실패해도 이번 세션은 넘어간다 */ } }
  };

  // 로그아웃하면 보던 페이지를 메인보드로 (교육청 계정 → 학교 계정으로 바꿔 로그인할 때 교육청 메뉴가 남지 않게)
  const handleLogout = () => { setActivePage('home'); signOut(auth); };

  if (loading) return <div>로딩 중...</div>;
  if (!user)   return <AuthPage />;

  if (!profile || !profile.approved) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', gap: 16, fontFamily: 'Noto Sans KR, sans-serif' }}>
        <h2 style={{ fontSize: 21, fontWeight: 700 }}>승인 대기 중</h2>
        <p style={{ color: '#868e96' }}>관리자의 승인을 기다리고 있습니다.</p>
        <button onClick={handleLogout} style={{ marginTop: 8, padding: '10px 24px', background: 'var(--primary)', color: 'var(--on-primary)', border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>
          로그아웃
        </button>
      </div>
    );
  }
  // 교육청 계정은 실적관리 메뉴 3개만 (학교용 온보딩·새로워진 점 없이 첫 접속에 말풍선 안내)
  const isOffice = profile.orgType === 'office';
  const OFFICE_SHARED_PAGES = new Set(['settings', 'resources-region-pool', 'resources-links', 'resources-contacts']);
  const page = isOffice && !(activePage in OFFICE_PAGES) && !OFFICE_SHARED_PAGES.has(activePage) ? 'office-act' : activePage;

  const renderPage = () => {
    // 처음 설정(보고 기간 저장)이 끝난 뒤에 띄워야 저장한 값을 읽는다
    if (isOffice) {
      if (!profile.onboardedAt || officeSetup) return null;
      if (page === 'settings') return <SettingsPage profile={profile} onProfileUpdate={setProfile} onOpenOfficeSetup={() => setOfficeSetup(true)} />;
      if (page === 'resources-region-pool') return <RegionResourcePage profile={profile} />;
      if (page === 'resources-links') return <QuickLinksPage profile={profile} />;
      if (page === 'resources-contacts') return <ContactsPage profile={profile} />;
      return <OfficePage profile={profile} page={page as OfficePageId} />;
    }
    // 컬러 디자인 전용 페이지가 있으면 그걸 쓴다 (pages/bright/index.tsx)
    const brightPage = theme === 'bright' ? BRIGHT_PAGES[activePage] : undefined;
    if (brightPage) return brightPage({ profile, navigate, goToHomeVisit, homeVisitOpenId, clearHomeVisitOpenId: () => setHomeVisitOpenId(null) });
    switch (activePage) {
      case 'home':
        return (
          <HomePage
            userId={user.uid}
            schoolName={profile.school}
            teacherName={profile.name}
            province={profile.province}
            city={profile.region}
          />
        );

      // 학생관리
      case 'students':
      case 'students-info':
        return <StudentList onNavigateToHomeVisit={goToHomeVisit} school={profile.school} />;
      case 'students-focus':
        // 기본 디자인도 컬러와 같은 화면을 쓴다 (상자 제목만 기본 규격 세로바)
        return <FocusStudentBright onNavigateToHomeVisit={goToHomeVisit} />;
      case 'students-counsel':
        return <CounselingPage />;
      case 'resources-link':
        return <ResourceLinkagePage />;
      case 'students-visit':
        return <HomeVisitPage openRecordId={homeVisitOpenId} onOpened={() => setHomeVisitOpenId(null)} />;
      case 'resources-service-status':
        return <WelfareServiceStatusPage />;

      // 협의회
      case 'stats-report':
        return <ReportPage schoolName={profile.school} teacherName={profile.name} />;
      case 'stats-council':
        return <CouncilPage />;
      case 'stats-case':
        return <CaseConferencePage />;
      case 'resources-region-pool':
        return <RegionResourcePage profile={profile} />;
      case 'resources-links':
        return <QuickLinksPage profile={profile} />;
      case 'resources-contacts':
        return <ContactsPage profile={profile} />;

      // 프로그램
      case 'program':
      case 'program-manage':
        return <ProgramManagePage key="program-manage" initialView="overview" />;
      case 'program-detail':
        // 닫으면 컬러 모드처럼 사업 총괄표 메뉴로 넘어간다
        return <ProgramManagePage key="program-detail" initialView="detail" onExitDetail={() => navigate('program-manage')} />;
      case 'program-participation':
        return <StudentParticipationPage />;
      case 'program-budget':
        return <BudgetPage />;

      // 복무
      case 'duty-personal':
        return <DutyPersonalPage />;

      // 어드민
      case 'admin':
        return profile.role === 'admin' ? <AdminPage /> : null;

      // 설정
      case 'settings':
        return <SettingsPage profile={profile} onProfileUpdate={setProfile} />;

      // 준비중 페이지
      default:
        return (
          <div className="placeholder-page">
            <h2>{placeholderPages[activePage] ?? activePage}</h2>
            <p>이 페이지는 준비 중입니다.</p>
          </div>
        );
    }
  };


  const layout = (
    <div className="app-layout">
      <Sidebar
        activePage={page}
        onNavigate={navigate}
        teacherName={profile.name}
        schoolName={profile.school}
        onLogout={handleLogout}
        isAdmin={profile.role === 'admin'}
        office={isOffice}
      />
      <div className="app-content">{renderPage()}</div>
      <ConfirmDialog open={pendingPage !== null} title="알림" {...discardProps('이동')}
        onConfirm={() => { useNavGuard.getState().clearAll(); if (pendingPage) setActivePage(pendingPage); setPendingPage(null); }}
        onCancel={() => setPendingPage(null)} />
      <TourOverlay navigate={navigate} steps={isOffice ? OFFICE_TOUR_STEPS : undefined} />
      {profile.onboardedAt && !isOffice && <WhatsNewModal />}
      {(!profile.onboardedAt || officeSetup) && isOffice && <OfficeOnboardingModal profile={profile} onProfileUpdate={setProfile} onDone={() => { setOfficeSetup(false); finishOnboarding(); }} />}
      {!profile.onboardedAt && !isOffice && <OnboardingModal onDone={finishOnboarding} school={profile.school} province={profile.province} region={profile.region} />}
    </div>
  );

  // 컬러 디자인은 레퍼런스처럼 상단 헤더 아래에 사이드바와 본문을 둔다.
  // 테마를 바꿔도 화면 구조(감싸는 div)는 그대로 두어야 열려 있던 온보딩·입력 중인 화면이 처음으로 돌아가지 않는다
  return (
    <div className="app-shell">
      {theme === 'bright' && <TopHeader schoolName={profile.school} teacherName={profile.name} onOpenSettings={() => navigate('settings')} page={page} office={isOffice} />}
      {layout}
    </div>
  );
}

export default App;