import { useState } from "react";
import { auth, db } from "./firebase";
import { doc, setDoc } from "firebase/firestore";

// ──────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────
type Page = "login" | "signup";

interface LoginForm {
  id: string;
  password: string;
}

interface SignupForm {
  name: string;
  school: string;
  id: string;
  password: string;
}

// ──────────────────────────────────────────────
// Firebase stub (replace with real firebase calls)
// ──────────────────────────────────────────────
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from "firebase/auth";

//login function
async function firebaseLogin(id: string, password: string) {
  return signInWithEmailAndPassword(auth, `${id}@school.app`, password);
}
async function firebaseSignup(form: SignupForm) {
  const cred = await createUserWithEmailAndPassword(
    auth,
    `${form.id}@school.app`,
    form.password
  );
  await setDoc(doc(db, "users", cred.user.uid), {
    name: form.name,
    school: form.school,
    id: form.id,
    role: "user",
    approved: false,
    createdAt: new Date(),
  });
}

// ──────────────────────────────────────────────
// Classroom photo (base64 cherry blossom classroom)
// Using a gradient placeholder since we can't embed external images
// ──────────────────────────────────────────────

// ──────────────────────────────────────────────
// Sub-components
// ──────────────────────────────────────────────
function InputField({
  label,
  type = "text",
  placeholder,
  value,
  onChange,
}: {
  label: string;
  type?: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const [show, setShow] = useState(false);
  const isPassword = type === "password";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <label style={styles.label}>{label}</label>
      <div style={{ position: "relative" }}>
        <input
          type={isPassword ? (show ? "text" : "password") : type}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          style={{ ...styles.input, paddingRight: isPassword ? 44 : 16 }}
          onFocus={(e) => {
            e.currentTarget.style.borderColor = "#7C6FF7";
            e.currentTarget.style.boxShadow = "0 0 0 3px rgba(124,111,247,0.15)";
          }}
          onBlur={(e) => {
            e.currentTarget.style.borderColor = "#E2E2E9";
            e.currentTarget.style.boxShadow = "none";
          }}
        />
        {isPassword && (
          <button
            onClick={() => setShow((s) => !s)}
            style={{
              position: "absolute",
              right: 12,
              top: "50%",
              transform: "translateY(-50%)",
              background: "none",
              border: "none",
              cursor: "pointer",
              color: "#9D9DB0",
              fontSize: 13,
              padding: 0,
            }}
          >
            {show ? "숨기기" : "보기"}
          </button>
        )}
      </div>
    </div>
  );
}

function Divider() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <div style={{ flex: 1, height: 1, background: "#E2E2E9" }} />
      <span style={{ color: "#9D9DB0", fontSize: 13 }}>또는</span>
      <div style={{ flex: 1, height: 1, background: "#E2E2E9" }} />
    </div>
  );
}

// ──────────────────────────────────────────────
// Login Panel
// ──────────────────────────────────────────────
function LoginPanel({ onGoSignup }: { onGoSignup: () => void }) {
  const [form, setForm] = useState<LoginForm>({ id: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const set = (key: keyof LoginForm) => (v: string) =>
    setForm((f) => ({ ...f, [key]: v }));

  const handleLogin = async () => {
    setError("");
    if (!form.id || !form.password) {
      setError("아이디와 비밀번호를 모두 입력해주세요.");
      return;
    }
    setLoading(true);
    try {
      await firebaseLogin(form.id, form.password);
      await new Promise((r) => setTimeout(r, 800)); // stub
    } catch {
      setError("아이디 또는 비밀번호가 올바르지 않습니다.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.formPanel}>
      <div style={{ marginBottom: 32 }}>
        <h1 style={styles.heading}>Welcome</h1>
        <p style={styles.subheading}>계정에 로그인하여 업무를 시작하세요</p>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <InputField
          label="아이디"
          placeholder="Example1234"
          value={form.id}
          onChange={set("id")}
        />
        <InputField
          label="비밀번호"
          type="password"
          placeholder="비밀번호를 입력하세요"
          value={form.password}
          onChange={set("password")}
        />
      </div>

      {error && <p style={styles.error}>{error}</p>}

      <button
        onClick={handleLogin}
        disabled={loading}
        style={{
          ...styles.primaryBtn,
          marginTop: 28,
          opacity: loading ? 0.7 : 1,
          cursor: loading ? "not-allowed" : "pointer",
        }}
        onMouseEnter={(e) => {
          if (!loading) e.currentTarget.style.background = "#6558E8";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = "#7C6FF7";
        }}
      >
        {loading ? "로그인 중..." : "로그인"}
      </button>

      <div style={{ marginTop: 24 }}>
        <Divider />
      </div>

      <p style={styles.switchText}>
        계정이 없으신가요?{" "}
        <span onClick={onGoSignup} style={styles.link}>
          회원가입
        </span>
      </p>
    </div>
  );
}

// ──────────────────────────────────────────────
// Signup Panel
// ──────────────────────────────────────────────
function SignupPanel({ onGoLogin }: { onGoLogin: () => void }) {
  const [form, setForm] = useState<SignupForm>({
    name: "",
    school: "",
    id: "",
    password: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const set = (key: keyof SignupForm) => (v: string) =>
    setForm((f) => ({ ...f, [key]: v }));

  const handleSignup = async () => {
    setError("");
    if (!form.name || !form.school || !form.id || !form.password) {
      setError("모든 항목을 입력해주세요.");
      return;
    }
    if (form.password.length < 6) {
      setError("비밀번호는 6자 이상이어야 합니다.");
      return;
    }
    setLoading(true);
    try {
      await firebaseSignup(form);
      // await saveUserProfile({ name: form.name, school: form.school });
      await new Promise((r) => setTimeout(r, 800)); // stub
      alert(`회원가입 완료! ${form.name} 선생님, 환영합니다 🎉`);
      onGoLogin();
    } catch (error) {
      console.error("회원가입 오류:", error);
      setError(`오류: ${(error as any).message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ ...styles.formPanel, maxWidth: 440 }}>
      <div style={{ marginBottom: 32 }}>
        <h1 style={styles.heading}>Hello!</h1>
        <p style={styles.subheading}>계정을 생성하여 업무를 시작하세요</p>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <InputField
          label="이름"
          placeholder="이름을 입력하세요"
          value={form.name}
          onChange={set("name")}
        />
        <InputField
          label="중학교명"
          placeholder="○○중학교"
          value={form.school}
          onChange={set("school")}
        />
        <InputField
          label="아이디"
          placeholder="Example1234"
          value={form.id}
          onChange={set("id")}
        />
        <InputField
          label="비밀번호"
          type="password"
          placeholder="비밀번호를 입력하세요"
          value={form.password}
          onChange={set("password")}
        />
      </div>

      {error && <p style={styles.error}>{error}</p>}

      <button
        onClick={handleSignup}
        disabled={loading}
        style={{
          ...styles.primaryBtn,
          marginTop: 28,
          opacity: loading ? 0.7 : 1,
          cursor: loading ? "not-allowed" : "pointer",
        }}
        onMouseEnter={(e) => {
          if (!loading) e.currentTarget.style.background = "#6558E8";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = "#7C6FF7";
        }}
      >
        {loading ? "처리 중..." : "회원가입"}
      </button>

      <div style={{ marginTop: 24 }}>
        <Divider />
      </div>

      <p style={styles.switchText}>
        계정이 있으신가요?{" "}
        <span onClick={onGoLogin} style={styles.link}>
          로그인
        </span>
      </p>
    </div>
  );
}

// ──────────────────────────────────────────────
// Left decorative panel (login page only)
// ──────────────────────────────────────────────
function LeftPanel() {
  return (
    <div style={styles.leftPanel}>
      {/* Decorative classroom illustration */}
      <div style={styles.imageCard}>
        <div style={styles.classroomIllustration}>
          {/* Window frames */}
          <div style={styles.windowGrid}>
            {[...Array(6)].map((_, i) => (
              <div key={i} style={styles.windowPane}>
                <div style={styles.cherryBlossomBlob} />
              </div>
            ))}
          </div>
          {/* Desk rows */}
          <div style={styles.desksArea}>
            {[...Array(3)].map((_, i) => (
              <div key={i} style={styles.deskRow}>
                <div style={styles.desk} />
                <div style={styles.desk} />
                <div style={{ ...styles.desk, opacity: 0.6 }} />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div style={{ marginTop: 28 }}>
        <h2 style={styles.leftTitle}>Empowering Your Future</h2>
        <p style={styles.leftBody}>
          Access scholarships and skills training programs designed to help you
          achieve your educational and career goals.
        </p>
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────
// Root
// ──────────────────────────────────────────────
export default function AuthPage() {
  const [page, setPage] = useState<Page>("login");

  if (page === "signup") {
    return (
      <div style={styles.pageCenter}>
        <SignupPanel onGoLogin={() => setPage("login")} />
      </div>
    );
  }

  return (
    <div style={styles.splitLayout}>
      <LeftPanel />
      <div style={styles.rightPanel}>
        <LoginPanel onGoSignup={() => setPage("signup")} />
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────
// Styles
// ──────────────────────────────────────────────
const ACCENT = "#7C6FF7";

const styles: Record<string, React.CSSProperties> = {
  // Layout
  splitLayout: {
    display: "flex",
    minHeight: "100vh",
    fontFamily: "'Noto Sans KR', 'Pretendard', sans-serif",
    background: "#fff",
  },
  leftPanel: {
    flex: "0 0 56%",
    background: "#EDEEF8",
    padding: "60px 64px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
  },
  rightPanel: {
    flex: 1,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "48px 32px",
  },
  pageCenter: {
    display: "flex",
    minHeight: "100vh",
    alignItems: "center",
    justifyContent: "center",
    fontFamily: "'Noto Sans KR', 'Pretendard', sans-serif",
    background: "#fff",
    padding: "48px 24px",
  },

  // Left panel decoration
  imageCard: {
    borderRadius: 20,
    overflow: "hidden",
    background: "#C8CBEA",
    height: 340,
    position: "relative",
  },
  classroomIllustration: {
    width: "100%",
    height: "100%",
    display: "flex",
    flexDirection: "column",
  },
  windowGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gridTemplateRows: "repeat(2, 1fr)",
    flex: "0 0 60%",
    gap: 4,
    padding: 12,
    background: "#B8B5D0",
  },
  windowPane: {
    background: "rgba(200,220,255,0.5)",
    borderRadius: 4,
    border: "2px solid #8880B0",
    position: "relative",
    overflow: "hidden",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  cherryBlossomBlob: {
    width: 60,
    height: 60,
    borderRadius: "50% 60% 40% 70%",
    background: "rgba(255,182,200,0.7)",
    filter: "blur(8px)",
  },
  desksArea: {
    flex: 1,
    background: "#7A5C4A",
    display: "flex",
    flexDirection: "column",
    justifyContent: "flex-end",
    gap: 8,
    padding: "12px 24px",
  },
  deskRow: {
    display: "flex",
    gap: 16,
  },
  desk: {
    flex: 1,
    height: 20,
    background: "#4A3728",
    borderRadius: 3,
    boxShadow: "0 3px 0 #2A1810",
  },
  leftTitle: {
    fontSize: 18,
    fontWeight: 700,
    color: "#1A1A2E",
    margin: "0 0 8px",
  },
  leftBody: {
    fontSize: 14,
    color: "#555570",
    lineHeight: 1.6,
    margin: 0,
    maxWidth: 420,
  },

  // Form
  formPanel: {
    width: "100%",
    maxWidth: 380,
  },
  heading: {
    fontSize: 32,
    fontWeight: 800,
    color: "#111128",
    margin: "0 0 6px",
    letterSpacing: "-0.5px",
  },
  subheading: {
    fontSize: 14,
    color: "#7070A0",
    margin: 0,
  },
  label: {
    fontSize: 14,
    fontWeight: 600,
    color: "#1A1A2E",
  },
  input: {
    width: "100%",
    padding: "12px 16px",
    border: "1.5px solid #E2E2E9",
    borderRadius: 10,
    fontSize: 14,
    color: "#1A1A2E",
    background: "#fff",
    outline: "none",
    transition: "border-color 0.2s, box-shadow 0.2s",
    boxSizing: "border-box",
  },
  primaryBtn: {
    width: "100%",
    padding: "14px",
    background: ACCENT,
    color: "#fff",
    border: "none",
    borderRadius: 10,
    fontSize: 15,
    fontWeight: 700,
    transition: "background 0.2s",
    letterSpacing: "0.5px",
  },
  error: {
    marginTop: 12,
    fontSize: 13,
    color: "#E05555",
    background: "#FFF0F0",
    border: "1px solid #FFCECE",
    borderRadius: 8,
    padding: "8px 12px",
  },
  switchText: {
    textAlign: "center",
    marginTop: 20,
    fontSize: 14,
    color: "#7070A0",
  },
  link: {
    color: ACCENT,
    fontWeight: 700,
    cursor: "pointer",
    textDecoration: "underline",
    textUnderlineOffset: 3,
  },
};
