import { useState } from "react";
import { auth, db } from "./firebase";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateEmail,
} from "firebase/auth";
import { doc, setDoc, getDoc } from "firebase/firestore";
import { normalizeSchool, isOfficeName } from "./lib/normalize";
import { unlockEmail, saveIdLock, type IdLock } from "./lib/idLock";
import { getAutoLogin, setAutoLogin, applyAutoLoginPersistence } from "./lib/autoLogin";
import boksilLogo from "./assets/boksil_logo.svg";
import ConfirmDialog from "./components/ui/ConfirmDialog";
import RegionSelect from "./components/RegionSelect";

type Page = "login" | "signup" | "reset";
interface LoginForm { id: string; password: string; }
interface SignupForm { name: string; province: string; city: string; school: string; id: string; email: string; password: string; }

// 구버전(아이디@school.app 가짜 이메일) 계정으로 로그인 성공 시, 비밀번호 찾기가 실제로 동작하도록
// Auth 계정 이메일을 가입 당시 저장해둔 실제 이메일로 전환하고 아이디→이메일 매핑을 만들어둔다.
async function migrateLegacyEmail(id: string, password: string) {
  try {
    const user = auth.currentUser;
    if (!user) return;
    const profileSnap = await getDoc(doc(db, "users", user.uid));
    const realEmail = profileSnap.exists() ? (profileSnap.data() as { email?: string }).email : undefined;
    if (!realEmail) return;
    await updateEmail(user, realEmail);
    await saveIdLock(id, realEmail, password);
  } catch {
    // 전환 실패해도 이번 로그인 자체는 이미 성공했으니 무시 (다음 로그인 때 다시 시도됨)
  }
}

// 아이디 문서의 이메일은 비밀번호로 잠가 둔다(lib/idLock). 잠금이 안 풀리면(비밀번호가 틀렸거나 앱 밖에서 바꿨으면) 이 오류
const LOCKED = "id-lock-mismatch";
async function firebaseLogin(id: string, password: string) {
  // 이메일로도 로그인할 수 있다 (비밀번호 찾기로 바꾼 뒤 첫 로그인). 로그인되면 아이디 문서를 새 비밀번호로 다시 잠근다
  if (id.includes("@")) {
    const cred = await signInWithEmailAndPassword(auth, id, password);
    try {
      const profile = await getDoc(doc(db, "users", cred.user.uid));
      const myId = profile.exists() ? (profile.data() as { id?: string }).id : undefined;
      if (myId) await saveIdLock(myId, id, password);
    } catch { /* 로그인은 이미 됐다 */ }
    return cred;
  }
  const mapSnap = await getDoc(doc(db, "usernames", id));
  if (mapSnap.exists()) {
    const data = mapSnap.data() as Partial<IdLock> & { email?: string };
    if (data.email) {
      // 예전 문서(이메일이 그대로 보임): 로그인하고 바로 잠근다
      const cred = await signInWithEmailAndPassword(auth, data.email, password);
      await saveIdLock(id, data.email, password);
      return cred;
    }
    const email = data.enc ? await unlockEmail(data as IdLock, password) : null;
    if (!email) throw new Error(LOCKED);
    return signInWithEmailAndPassword(auth, email, password);
  }
  // usernames 매핑이 없는 구버전 계정: 예전 방식으로 로그인 후 실제 이메일로 전환
  const cred = await signInWithEmailAndPassword(auth, `${id}@school.app`, password);
  await migrateLegacyEmail(id, password);
  return cred;
}
async function firebaseSignup(form: SignupForm, uid: string) {
  await setDoc(doc(db, "users", uid), {
    uid, name: form.name, province: form.province, region: form.city, school: normalizeSchool(form.school), id: form.id,
    email: form.email, role: "user", approved: false, ...(isOfficeName(form.school) && { orgType: "office" }),
    createdAt: new Date().toISOString(),
  });
  await saveIdLock(form.id, form.email, form.password);
}

function InputField({ label, type = "text", placeholder, value, onChange, onEnter }: {
  label: string; type?: string; placeholder: string; value: string; onChange: (v: string) => void; onEnter?: () => void;
}) {
  const [show, setShow] = useState(false);
  const isPassword = type === "password";
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <label style={s.label}>{label}</label>
      <div style={{ position: "relative" }}>
        <input
          type={isPassword ? (show ? "text" : "password") : type}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") onEnter?.(); }}
          style={{ ...s.input, paddingRight: isPassword ? 60 : 16 }}
          onFocus={(e) => { e.currentTarget.style.borderColor = "var(--primary)"; e.currentTarget.style.boxShadow = "0 0 0 3px rgba(42,110,240,0.12)"; }}
          onBlur={(e) => { e.currentTarget.style.borderColor = "#E2E2EC"; e.currentTarget.style.boxShadow = "none"; }}
        />
        {isPassword && (
          <button onClick={() => setShow(p => !p)}
            style={{ position: "absolute", right: 14, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "var(--text-faint)", fontSize: 15, fontWeight: 600, padding: 0, fontFamily: "inherit" }}>
            {show ? "숨기기" : "보기"}
          </button>
        )}
      </div>
    </div>
  );
}

/* ── 왼쪽 패널 ── */
function LeftPanel() {
  const features = ["학생 현황 및 사례관리", "프로그램 및 예산관리", "네트워크 운영현황", "월별 실적 보고서 자동화"];
  return (
    <div style={s.left}>
      {/* 반투명 원 장식 */}
      <div style={{ position: "absolute", top: -110, left: "34%", width: 580, height: 580, borderRadius: "50%", background: "rgba(255,255,255,0.10)", pointerEvents: "none" }} />
      <div style={{ position: "absolute", bottom: -90, left: -105, width: 290, height: 290, borderRadius: "50%", background: "rgba(255,255,255,0.08)", pointerEvents: "none" }} />

      {/* 복실이 로고 - 기능 목록 오른쪽 아래 */}
      <img src={boksilLogo} alt="복실이" style={s.logo} />

      {/* 상단: 제목 (목록 위 남은 공간 중 중앙보다 절반만큼 위쪽에 배치) */}
      <div style={{ position: "relative", zIndex: 1, flex: 1, display: "flex", flexDirection: "column" }}>
        <div style={{ flexGrow: 1 }} />
        <h1 style={s.leftTitle}>복실이<br />학생관리 시스템</h1>
        <p style={s.leftSub}>
          업무를 더 스마트하게.<br />
          학생 현황부터 예산 업무까지<br />
          한 화면에서 관리하세요.
        </p>
        <div style={{ flexGrow: 3 }} />
      </div>

      {/* 하단: 기능 목록 */}
      <div style={{ position: "relative", zIndex: 1 }}>
        <ul style={s.featureList}>
          {features.map(f => (
            <li key={f} style={s.featureItem}>• {f}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/* ── 로그인 실패 안내 모달 ── */
function LoginFailModal({ onClose }: { onClose: () => void }) {
  return (
    <div style={s.modalOverlay}>
      <div style={s.modalCard}>
        <h3 style={s.modalTitle}>로그인할 수 없어요</h3>
        <p style={s.modalBody}>
          아이디와 비밀번호를 다시 확인해주세요.<br />
          비밀번호 찾기로 비밀번호를 바꾸셨다면, 이번 한 번은 아이디 칸에 가입한 이메일을 넣어 로그인해주세요.<br />
          회원가입 후 방금 관리자 승인을 받으셨다면, 프로그램을 완전히 종료했다가 다시 실행한 뒤 로그인해주세요.
        </p>
        <button onClick={onClose} style={s.primaryBtn}>확인</button>
      </div>
    </div>
  );
}

/* ── 로그인 폼 ── */
function LoginPanel({ onGoSignup, onGoReset }: { onGoSignup: () => void; onGoReset: () => void }) {
  const [form, setForm] = useState<LoginForm>({ id: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [autoLogin, setAutoLoginState] = useState(getAutoLogin);
  const [showFailModal, setShowFailModal] = useState(false);
  const set = (k: keyof LoginForm) => (v: string) => setForm(f => ({ ...f, [k]: v }));

  const toggleAutoLogin = () => {
    const next = !autoLogin;
    setAutoLoginState(next);
    setAutoLogin(next);
  };

  const handleLogin = async () => {
    setError("");
    if (!form.id || !form.password) { setError("아이디와 비밀번호를 모두 입력해주세요."); return; }
    setLoading(true);
    try {
      // 지속성은 로그인 전에 정해둬야 이번 로그인부터 적용된다
      await applyAutoLoginPersistence(autoLogin);
      await firebaseLogin(form.id, form.password);
    }
    catch { setShowFailModal(true); }
    finally { setLoading(false); }
  };

  return (
    <div style={s.formWrap}>
      <h2 style={s.formTitle}>Welcome</h2>
      <p style={s.formSub}>계정에 로그인하여 업무를 시작하세요</p>
      <div style={{ display: "flex", flexDirection: "column", gap: 20, marginTop: 36 }}>
        <InputField label="아이디" placeholder="Example1234" value={form.id} onChange={set("id")} onEnter={handleLogin} />
        <InputField label="비밀번호" type="password" placeholder="Example1234" value={form.password} onChange={set("password")} onEnter={handleLogin} />
      </div>
      {error && <p style={s.error}>{error}</p>}
      <button onClick={handleLogin} disabled={loading}
        style={{ ...s.primaryBtn, marginTop: 32, opacity: loading ? 0.75 : 1 }}
        onMouseEnter={e => { if (!loading) e.currentTarget.style.background = "var(--primary-hover)"; }}
        onMouseLeave={e => { e.currentTarget.style.background = "var(--primary)"; }}>
        {loading ? "로그인 중..." : "로그인"}
      </button>

      {/* 자동로그인 - 체크 시 앱을 껐다 켜도 로그인 유지 */}
      <label style={s.autoLoginRow}>
        <input type="checkbox" checked={autoLogin} onChange={toggleAutoLogin} style={s.checkbox} />
        <span style={s.autoLoginText}>자동로그인</span>
      </label>

      <div style={s.dividerRow}>
        <div style={s.dividerLine} /><span style={s.dividerText}>또는</span><div style={s.dividerLine} />
      </div>
      <div style={s.switchGrid}>
        <span style={s.switchLabel}>계정이 없으신가요?</span>
        <span onClick={onGoSignup} style={s.link}>회원가입</span>
        <span style={s.switchLabel}>비밀번호를 잊으셨나요?</span>
        <span onClick={onGoReset} style={s.link}>비밀번호 찾기</span>
      </div>
      {showFailModal && <LoginFailModal onClose={() => setShowFailModal(false)} />}
    </div>
  );
}

/* ── 회원가입 폼 ── */
function SignupPanel({ onGoLogin }: { onGoLogin: () => void }) {
  const [form, setForm] = useState<SignupForm>({ name: "", province: "", city: "", school: "", id: "", email: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [signupDone, setSignupDone] = useState(false);
  const set = (k: keyof SignupForm) => (v: string) => setForm(f => ({ ...f, [k]: v }));

  const handleSignup = async () => {
    setError("");
    if (!form.name || !form.province || !form.city || !form.school || !form.id || !form.email || !form.password) { setError("모든 항목을 입력해주세요."); return; }
    if (!form.email.includes("@")) { setError("올바른 이메일 형식으로 입력해주세요."); return; }
    if (form.password.length < 6) { setError("비밀번호는 6자 이상이어야 합니다."); return; }
    setLoading(true);
    try {
      const idTaken = await getDoc(doc(db, "usernames", form.id));
      if (idTaken.exists()) { setError("이미 사용 중인 아이디입니다."); setLoading(false); return; }
      const cred = await createUserWithEmailAndPassword(auth, form.email, form.password);
      await firebaseSignup(form, cred.user.uid);
      setSignupDone(true);
    } catch (err) { setError(`오류: ${(err as any).message}`); }
    finally { setLoading(false); }
  };

  return (
    <div style={s.formWrap}>
      <h2 style={s.formTitle}>Hello!</h2>
      <p style={s.formSub}>계정을 생성하여 업무를 시작하세요</p>
      <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 36 }}>
        <InputField label="이름" placeholder="이름을 입력하세요" value={form.name} onChange={set("name")} />
        <div style={{ display: "flex", gap: 16 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <label style={s.label}>지역</label>
            <div style={{ marginTop: 8 }}>
              <RegionSelect
                province={form.province}
                city={form.city}
                onChange={(province, city) => setForm(f => ({ ...f, province, city }))}
                selectStyle={s.input}
              />
            </div>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <InputField label="학교명 (교육청은 OO교육지원청)" placeholder="OOO학교"value={form.school} onChange={set("school")} />
          </div>
        </div>
        <InputField label="아이디" placeholder="Example1234" value={form.id} onChange={set("id")} />
        <InputField label="이메일" type="email" placeholder="example@email.com" value={form.email} onChange={set("email")} />
        <InputField label="비밀번호" type="password" placeholder="6자 이상 입력하세요" value={form.password} onChange={set("password")} />
      </div>
      {error && <p style={s.error}>{error}</p>}
      <button onClick={handleSignup} disabled={loading}
        style={{ ...s.primaryBtn, marginTop: 28, opacity: loading ? 0.75 : 1 }}
        onMouseEnter={e => { if (!loading) e.currentTarget.style.background = "var(--primary-hover)"; }}
        onMouseLeave={e => { e.currentTarget.style.background = "var(--primary)"; }}>
        {loading ? "처리 중..." : "회원가입"}
      </button>
      <div style={s.dividerRow}>
        <div style={s.dividerLine} /><span style={s.dividerText}>또는</span><div style={s.dividerLine} />
      </div>
      <p style={s.switchText}>계정이 있으신가요?&nbsp;<span onClick={onGoLogin} style={s.link}>로그인</span></p>
      <ConfirmDialog open={signupDone} title="회원가입" confirmVariant="primary" hideCancel
        message={`회원가입 완료! ${form.name} 선생님, 환영합니다 🎉\n관리자 승인 후 이용 가능합니다.`}
        onConfirm={() => { setSignupDone(false); onGoLogin(); }} />
    </div>
  );
}

/* ── 비밀번호 찾기 ── */
// 보낸 주소를 확인할 수 있게 앞 글자만 보여준다: teacher@gmail.com → t******@gmail.com
const maskEmail = (e: string) => {
  const [local, domain] = e.split("@");
  return `${local.slice(0, 1)}${"*".repeat(Math.max(local.length - 1, 1))}@${domain}`;
};

function ResetPanel({ onGoLogin }: { onGoLogin: () => void }) {
  const [input, setInput] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const handleReset = async () => {
    setError("");
    const value = input.trim();
    if (!value) { setError("아이디 또는 이메일을 입력해주세요."); return; }
    setLoading(true);
    try {
      // @가 없으면 아이디로 보고, 가입 때 만든 아이디→이메일 매핑에서 이메일을 찾는다
      // 이메일을 잠가 둔 아이디(lib/idLock)는 비밀번호 없이 이메일을 알 수 없어 이메일로 받는다
      let email = value;
      if (!value.includes("@")) {
        const snap = await getDoc(doc(db, "usernames", value));
        const found = snap.exists() ? (snap.data() as { email?: string }).email : undefined;
        if (!found) { setError(snap.exists() ? "보안을 위해 아이디로는 찾을 수 없어요. 가입할 때 등록한 이메일을 입력해주세요." : "등록된 이메일을 찾을 수 없는 아이디예요. 이메일로 입력하시거나 관리자에게 문의해주세요."); return; }
        email = found;
      }
      await sendPasswordResetEmail(auth, email);
      setSentTo(maskEmail(email));
      setSuccess(true);
    }
    catch { setError("등록되지 않은 아이디·이메일이거나 오류가 발생했습니다."); }
    finally { setLoading(false); }
  };

  return (
    <div style={s.formWrap}>
      <h2 style={s.formTitle}>비밀번호 찾기</h2>
      <p style={s.formSub}>아이디나 이메일을 넣으면 가입 때 등록한 이메일로 재설정 링크를 보내드려요</p>
      {success ? (
        <div style={{ textAlign: "center", padding: "48px 0" }}>
          <div style={{ fontSize: 51, marginBottom: 16 }}>📧</div>
          <p style={{ fontSize: 18, fontWeight: 700, color: "var(--dark)", marginBottom: 8 }}>이메일을 확인해주세요</p>
          <p style={{ fontSize: 16, color: "var(--text-faint)", marginBottom: 28 }}>{sentTo} 로 비밀번호 재설정 링크를 보냈어요<br />메일이 없으면 스팸함도 확인해주세요</p>
          <button onClick={onGoLogin} style={{ ...s.primaryBtn, cursor: "pointer" }}>로그인으로 돌아가기</button>
        </div>
      ) : (
        <>
          <div style={{ marginTop: 36 }}>
            <InputField label="아이디 또는 이메일" type="text" placeholder="아이디 또는 가입 시 등록한 이메일" value={input} onChange={setInput} />
          </div>
          {error && <p style={s.error}>{error}</p>}
          <button onClick={handleReset} disabled={loading}
            style={{ ...s.primaryBtn, marginTop: 28, opacity: loading ? 0.75 : 1 }}
            onMouseEnter={e => { if (!loading) e.currentTarget.style.background = "var(--primary-hover)"; }}
            onMouseLeave={e => { e.currentTarget.style.background = "var(--primary)"; }}>
            {loading ? "전송 중..." : "재설정 링크 보내기"}
          </button>
          <div style={s.dividerRow}>
            <div style={s.dividerLine} /><span style={s.dividerText}>또는</span><div style={s.dividerLine} />
          </div>
          <p style={s.switchText}><span onClick={onGoLogin} style={s.link}>로그인으로 돌아가기</span></p>
        </>
      )}
    </div>
  );
}

/* ── 메인 ── */
export default function AuthPage() {
  const [page, setPage] = useState<Page>("login");

  const content = () => {
    if (page === "signup") return <SignupPanel onGoLogin={() => setPage("login")} />;
    if (page === "reset")  return <ResetPanel  onGoLogin={() => setPage("login")} />;
    return <LoginPanel onGoSignup={() => setPage("signup")} onGoReset={() => setPage("reset")} />;
  };

  return (
    <div style={s.layout}>
      <LeftPanel />
      <div style={s.right}>
        {content()}
        {/* 회원가입은 입력칸이 많아 폼 오른쪽이 비므로 로고로 채운다 */}
        {page === "signup" && <img src={boksilLogo} alt="복실이" style={s.signupLogo} />}
      </div>
    </div>
  );
}

/* ── 스타일 ── */
const s: Record<string, React.CSSProperties> = {
  layout: {
    display: "flex",
    minHeight: "100vh",
    fontFamily: "'Noto Sans KR', 'Apple SD Gothic Neo', sans-serif",
  },

  /* 왼쪽 - 이미지와 동일한 파란 배경 */
  left: {
    flex: "0 0 38%",
    background: "var(--primary)",
    padding: "60px 52px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    position: "relative",
    overflow: "hidden",
  },
  leftTitle: {
    fontSize: 57,
    fontWeight: 800,
    color: 'var(--on-primary)',
    lineHeight: 1.25,
    margin: "0 0 28px",
    letterSpacing: "-0.5px",
  },
  leftSub: {
    fontSize: 21,
    color: "rgba(255,255,255,0.78)",
    lineHeight: 1.85,
    margin: 0,
  },
  logo: {
    position: "absolute" as const,
    right: 24,
    bottom: 48,
    width: "min(340px, 52%)",
    height: "auto",
    pointerEvents: "none" as const,
    userSelect: "none" as const,
  },
  featureList: {
    listStyle: "none",
    padding: 0,
    margin: 0,
    display: "flex",
    flexDirection: "column" as const,
    gap: 10,
  },
  featureItem: {
    fontSize: 18,
    color: "rgba(255,255,255,0.82)",
    lineHeight: 1.5,
  },

  /* 오른쪽 - 이미지와 동일한 밝은 회색 배경, 카드 없음 */
  right: {
    flex: 1,
    background: "#EBEBF0",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "48px 32px",
    position: "relative",
    overflow: "hidden",
  },
  signupLogo: {
    position: "absolute" as const,
    right: 24,
    bottom: 32,
    // 폼(최대 630px)이 가운데 있으므로 남는 여백 안에서만 커지게 해 버튼을 가리지 않는다
    width: "max(0px, min(280px, calc((100% - 690px) / 2)))",
    height: "auto",
    pointerEvents: "none" as const,
    userSelect: "none" as const,
  },
  formWrap: {
    width: "100%",
    maxWidth: 630,
  },
  formTitle: {
    fontSize: 33,
    fontWeight: 800,
    color: "var(--dark)",
    margin: "0 0 6px",
    letterSpacing: "-0.3px",
  },
  formSub: {
    fontSize: 16.5,
    color: "#888899",
    margin: 0,
  },

  /* 인풋 - 흰 배경, 둥근 모서리 */
  label: {
    fontSize: 16,
    fontWeight: 600,
    color: "#3A3A55",
  },
  input: {
    width: "100%",
    padding: "13px 16px",
    border: "1.5px solid #E2E2EC",
    borderRadius: 10,
    fontSize: 17,
    color: "var(--dark)",
    background: "var(--surface)",
    outline: "none",
    transition: "border-color 0.18s, box-shadow 0.18s",
    boxSizing: "border-box" as const,
    fontFamily: "inherit",
  },

  /* 버튼 - 이미지와 동일한 파란색 */
  primaryBtn: {
    width: "100%",
    padding: "14px",
    background: "var(--primary)",
    color: 'var(--on-primary)',
    border: "none",
    borderRadius: 10,
    fontSize: 18,
    fontWeight: 700,
    cursor: "pointer",
    transition: "background 0.18s",
    fontFamily: "inherit",
  },

  error: {
    marginTop: 12,
    fontSize: 16,
    color: "#D94F4F",
    background: "#FFF0F0",
    border: "1px solid #FFD5D5",
    borderRadius: 8,
    padding: "8px 12px",
  },
  autoLoginRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 16,
    cursor: "pointer",
    userSelect: "none" as const,
  },
  checkbox: {
    width: 17,
    height: 17,
    accentColor: "var(--primary)",
    cursor: "pointer",
    margin: 0,
  },
  autoLoginText: {
    fontSize: 16,
    color: "#3A3A55",
    fontWeight: 500,
  },
  switchGrid: {
    display: "grid",
    // auto auto 여야 트랙이 내용 폭만 차지해 justifyContent로 전체를 가운데 둘 수 있다.
    // 1fr을 쓰면 남는 폭을 모두 먹어 좌우로 벌어진다.
    gridTemplateColumns: "auto auto",
    columnGap: 40,
    rowGap: 14,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 20,
  },
  switchLabel: {
    fontSize: 16,
    color: "#888899",
    textAlign: "right" as const,
  },
  dividerRow: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    margin: "24px 0 0",
  },
  dividerLine: { flex: 1, height: 1, background: "#D8D8E4" },
  dividerText: { fontSize: 15, color: "#B0B0C4", whiteSpace: "nowrap" as const },
  switchText: {
    textAlign: "center" as const,
    marginTop: 16,
    fontSize: 16,
    color: "#888899",
  },
  link: {
    color: "var(--primary)",
    fontWeight: 700,
    fontSize: 16,
    cursor: "pointer",
  },

  /* 로그인 실패 안내 모달 */
  modalOverlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,0.55)",
    zIndex: 2000,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    background: "var(--surface)",
    borderRadius: 16,
    width: "100%",
    maxWidth: 400,
    padding: "28px 28px 24px",
    boxShadow: "0 24px 64px rgba(0,0,0,0.3)",
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 800,
    color: "var(--dark)",
    margin: "0 0 12px",
  },
  modalBody: {
    fontSize: 15.5,
    color: "#5A5A70",
    lineHeight: 1.7,
    margin: "0 0 22px",
  },
};