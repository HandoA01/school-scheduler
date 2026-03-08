import { useState, useEffect } from "react";
import { auth, db } from "./firebase";
import { onAuthStateChanged, User, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import AuthPage from "./AuthPage";
import { Sidebar } from "./components/Sidebar";
import { HomePage } from "./pages/HomePage";
import { useScheduleStore } from "./store/scheduleStore";

const placeholderPages: Record<string, string> = {
  students: '학생명단',
  counseling: '상담',
  pg: 'P/G관리',
  network: '네트워크',
  donations: '후원물품',
  budget: '예산',
  others: '기타',
  settings: '설정',
  admin: '어드민',
};

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [activePage, setActivePage] = useState('home');
  const [profile, setProfile] = useState({ name: '', school: '' });
  const init = useScheduleStore((state) => state.init);

  useEffect(() => {
    signOut(auth);
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        // Firestore에서 프로필 불러오기
        const snap = await getDoc(doc(db, 'users', u.uid));
        if (snap.exists()) {
          const data = snap.data();
          setProfile({ name: data.name, school: data.school });
        }
        init(u.uid);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleLogout = () => signOut(auth);

  if (loading) return <div>로딩 중...</div>;
  if (!user) return <AuthPage />;

  return (
    <div className="app">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        teacherName={profile.name}
        schoolName={profile.school}
        onLogout={handleLogout}
      />
      <div className="main-content">
        {activePage === 'home' ? (
          <HomePage userId={user.uid} />
        ) : (
          <div className="placeholder-page">
            <h2>{placeholderPages[activePage]}</h2>
            <p>이 페이지는 준비 중입니다.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;