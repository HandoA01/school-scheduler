import { useState, useEffect } from "react";
import { auth, db } from "./firebase";
import { onAuthStateChanged, User, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import AuthPage from "./AuthPage";
import { Sidebar } from "./components/Sidebar";
import { HomePage } from "./pages/HomePage";
import StudentList from "./pages/StudentList";
import CounselingPage from "./pages/CounselingPage";
import AdminPage from "./pages/AdminPage";
import ProgramManagePage from "./pages/ProgramManagePage";
import { useScheduleStore } from "./store/scheduleStore";

const placeholderPages: Record<string, string> = {
  pg: 'P/G관리', network: '네트워크', donations: '후원물품',
  budget: '예산', others: '기타', settings: '설정',
};

interface UserProfile {
  uid: string; name: string; school: string;
  id: string; role: string; approved: boolean;
}

function App() {
  const [user, setUser]         = useState<User | null>(null);
  const [loading, setLoading]   = useState(true);
  const [activePage, setActivePage] = useState('home');
  const [profile, setProfile]   = useState<UserProfile | null>(null);
  const init = useScheduleStore((state) => state.init);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        const snap = await getDoc(doc(db, 'users', u.uid));
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          setProfile(data);
          if (data.approved) init(u.uid);
        }
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleLogout = () => signOut(auth);

  if (loading) return <div>로딩 중...</div>;
  if (!user)   return <AuthPage />;

  if (!profile || !profile.approved) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', gap: 16, fontFamily: 'Noto Sans KR, sans-serif' }}>
        <h2 style={{ fontSize: 22, fontWeight: 700 }}>승인 대기 중</h2>
        <p style={{ color: '#868e96' }}>관리자의 승인을 기다리고 있습니다.</p>
        <button onClick={handleLogout} style={{ marginTop: 8, padding: '10px 24px', background: '#2A6EF0', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 14, fontWeight: 600 }}>
          로그아웃
        </button>
      </div>
    );
  }

  const renderPage = () => {
    switch (activePage) {
      case 'home':
        return (
          <HomePage
            userId={user.uid}
            schoolName={profile.school}
            teacherName={profile.name}
          />
        );
      case 'students':  return <StudentList />;
      case 'counseling': return <CounselingPage />;
      case 'program-manage':
        return <ProgramManagePage />;
      case 'admin':     return profile.role === 'admin' ? <AdminPage /> : null;
      default:
        return (
          <div className="placeholder-page">
            <h2>{placeholderPages[activePage]}</h2>
            <p>이 페이지는 준비 중입니다.</p>
          </div>
        );
    }
  };

  return (
    <div className="app-layout">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        teacherName={profile.name}
        schoolName={profile.school}
        onLogout={handleLogout}
      />
      <div className="app-content">{renderPage()}</div>
    </div>
  );
}

export default App;