import { useState, useEffect } from "react";
import {
  Search,
  UserPlus,
  Home,
  BookOpen,
  Printer,
  Grid,
  Edit2,
} from "lucide-react";
import { collection, onSnapshot, addDoc } from "firebase/firestore";
import { auth, db } from "../firebase";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Student {
  id: string;
  name: string;
  grade: number | null;
  class: number | null;
  number: number | null;
  gender: "남" | "여" | null;
  photoUrl?: string;
  householdQualification: string;
  caseManagement: boolean;
  contact: string;
  memo: string;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function StudentPhoto({ name }: { name: string }) {
  return (
    <div className="student-photo">
      <span className="student-photo-initial">{name[0]}</span>
    </div>
  );
}

interface ToggleProps {
  checked: boolean;
  onChange: (v: boolean) => void;
}

function Toggle({ checked, onChange }: ToggleProps) {
  return (
    <button
      className={`toggle ${checked ? "toggle--on" : ""}`}
      onClick={() => onChange(!checked)}
      aria-checked={checked}
      role="switch"
    >
      <span className="toggle-thumb" />
    </button>
  );
}

interface StudentCardProps {
  student: Student;
  onToggleCaseManagement: (id: string) => void;
}

function StudentCard({ student, onToggleCaseManagement }: StudentCardProps) {
  return (
    <article className="student-card">
      <div className="card-top">
        <StudentPhoto name={student.name} />
        <div className="card-info">
          <div className="card-info-header">
            <span className="student-name">{student.name}</span>
            <button className="btn-edit">
              <Edit2 size={13} />
              수정
            </button>
          </div>
          <dl className="info-grid">
            <div><dt>학년</dt><dd>{student.grade ?? "N"}</dd></div>
            <div><dt>반</dt><dd>{student.class ?? "N"}</dd></div>
            <div><dt>번호</dt><dd>{student.number ?? "N"}</dd></div>
            <div><dt>성별</dt><dd>{student.gender ?? "N"}</dd></div>
          </dl>
        </div>
      </div>

      <div className="card-divider" />

      <div className="card-bottom">
        <div className="card-meta-row">
          <span className="meta-label">가구자격</span>
          <span className="meta-value">{student.householdQualification}</span>
          <span className="meta-label">사례관리</span>
          <Toggle
            checked={student.caseManagement}
            onChange={() => onToggleCaseManagement(student.id)}
          />
        </div>
        <div className="card-meta-row">
          <span className="meta-label">연락처</span>
          <span className="meta-value">{student.contact}</span>
        </div>
        <div className="memo-row">
          <span className="meta-label">메모</span>
          <textarea
            className="memo-textarea"
            placeholder="메모 없음"
            defaultValue={student.memo}
            rows={3}
          />
        </div>
      </div>
    </article>
  );
}

// ─── Action buttons ───────────────────────────────────────────────────────────

const ACTION_BUTTONS = [
  { label: "신규입력", Icon: UserPlus },
  { label: "가정방문", Icon: Home },
  { label: "사례관리", Icon: BookOpen },
  { label: "프린터", Icon: Printer },
  { label: "한셀", Icon: Grid },
];

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function StudentList() {
  const [students, setStudents] = useState<Student[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ── Firestore 실시간 구독 ──────────────────────────────────────────────────
  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      setError("로그인 정보를 찾을 수 없습니다.");
      setLoading(false);
      return;
    }

    const ref = collection(db, "users", uid, "students");

    const unsubscribe = onSnapshot(
      ref,
      (snapshot) => {
        const insertMockAndReturn = async () => {
          await addDoc(ref, {
            name: "홍길동",
            grade: 1,
            class: 1,
            number: 1,
            gender: "남",
            householdQualification: "교육급여수급자",
            caseManagement: false,
            contact: "010-0000-0000",
            memo: "",
          });
        };

        if (snapshot.empty) {
          insertMockAndReturn();
          return;
        }

        const data: Student[] = snapshot.docs.map((doc) => {
          const d = doc.data();
          return {
            id: doc.id,
            name: d.name ?? "",
            grade: d.grade ?? null,
            class: d.class ?? null,
            number: d.number ?? null,
            gender: d.gender ?? null,
            photoUrl: d.photoUrl,
            householdQualification: d.householdQualification ?? "",
            caseManagement: d.caseManagement ?? false,
            contact: d.contact ?? "",
            memo: d.memo ?? "",
          };
        });
        setStudents(data);
        setLoading(false);
      },
      (err) => {
        console.error(err);
        setError("학생 데이터를 불러오는 중 오류가 발생했습니다.");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  // ── 사례관리 토글 (로컬 UI 반영만 — DB 연결은 수정 기능 구현 시 추가) ──
  const handleToggle = (id: string) => {
    setStudents((prev) =>
      prev.map((s) =>
        s.id === id ? { ...s, caseManagement: !s.caseManagement } : s
      )
    );
  };

  const filtered = students.filter((s) => s.name.includes(query));

  // ─── Render states ────────────────────────────────────────────────────────

  const renderBody = () => {
    if (loading) return <p className="status-msg">불러오는 중...</p>;
    if (error)   return <p className="status-msg error">{error}</p>;
    if (filtered.length === 0)
      return <p className="status-msg">검색 결과가 없습니다.</p>;

    return filtered.map((student) => (
      <StudentCard
        key={student.id}
        student={student}
        onToggleCaseManagement={handleToggle}
      />
    ));
  };

  return (
    <>
      <style>{CSS}</style>

      <div className="sl-root">
        {/* ── Header ── */}
        <header className="sl-header">
          <div className="header-title-block">
            <h1 className="header-title">학생명단 상세 정보</h1>
            <div className="header-divider" />
          </div>

          <div className="header-controls">
            <div className="search-wrap">
              <Search size={16} className="search-icon" />
              <input
                className="search-input"
                type="text"
                placeholder="이름 검색"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <div className="action-btns">
              {ACTION_BUTTONS.map(({ label, Icon }) => (
                <button key={label} className="action-btn">
                  <Icon size={18} />
                  {label}
                </button>
              ))}
            </div>
          </div>
        </header>

        {/* ── Grid ── */}
        <main className="sl-grid">
          {renderBody()}
        </main>
      </div>
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const CSS = `
  .sl-root {
    display: flex;
    flex-direction: column;
    height: 100%;
    background: #f4f5f7;
    font-family: 'Pretendard', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif;
    color: #1a1a2e;
    padding: 28px 32px;
    box-sizing: border-box;
    gap: 20px;
  }

  .sl-header {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .header-title-block {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .header-title {
    font-size: 22px;
    font-weight: 700;
    margin: 0;
    letter-spacing: -0.3px;
  }

  .header-divider {
    height: 1.5px;
    background: #d1d5db;
    border-radius: 2px;
  }

  .header-controls {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .search-wrap {
    position: relative;
    flex: 0 0 220px;
  }

  .search-icon {
    position: absolute;
    left: 12px;
    top: 50%;
    transform: translateY(-50%);
    color: #9ca3af;
    pointer-events: none;
  }

  .search-input {
    width: 100%;
    padding: 9px 12px 9px 36px;
    border: 1.5px solid #e5e7eb;
    border-radius: 10px;
    font-size: 14px;
    background: #fff;
    outline: none;
    box-sizing: border-box;
    transition: border-color 0.2s;
    font-family: inherit;
  }

  .search-input:focus {
    border-color: #3b5bdb;
  }

  .action-btns {
    display: flex;
    gap: 8px;
    margin-left: auto;
  }

  .action-btn {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 10px 14px;
    background: #1a1a2e;
    color: #fff;
    border: none;
    border-radius: 10px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    font-family: inherit;
    transition: background 0.18s, transform 0.12s;
    min-width: 56px;
  }

  .action-btn:hover {
    background: #2d3561;
    transform: translateY(-1px);
  }

  .action-btn:active {
    transform: translateY(0);
  }

  .sl-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 16px;
    overflow-y: auto;
    padding-bottom: 8px;
  }

  @media (max-width: 1100px) {
    .sl-grid { grid-template-columns: repeat(2, 1fr); }
  }

  @media (max-width: 700px) {
    .sl-grid { grid-template-columns: 1fr; }
  }

  .student-card {
    background: #fff;
    border-radius: 14px;
    box-shadow: 0 1px 3px rgba(0,0,0,0.07), 0 1px 2px rgba(0,0,0,0.04);
    overflow: hidden;
    display: flex;
    flex-direction: column;
    transition: box-shadow 0.2s;
  }

  .student-card:hover {
    box-shadow: 0 4px 12px rgba(0,0,0,0.1);
  }

  .card-top {
    display: flex;
    gap: 14px;
    padding: 16px 16px 14px;
    align-items: flex-start;
  }

  .student-photo {
    width: 80px;
    height: 100px;
    border-radius: 8px;
    background: #e8ecf4;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
  }

  .student-photo img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .student-photo-initial {
    font-size: 28px;
    font-weight: 700;
    color: #9ba8c4;
  }

  .card-info {
    flex: 1;
    min-width: 0;
  }

  .card-info-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;
  }

  .student-name {
    font-size: 17px;
    font-weight: 700;
    letter-spacing: -0.2px;
  }

  .btn-edit {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 5px 10px;
    border: 1.5px solid #d1d5db;
    border-radius: 7px;
    background: #f9fafb;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    font-family: inherit;
    color: #374151;
    transition: background 0.15s, border-color 0.15s;
  }

  .btn-edit:hover {
    background: #f3f4f6;
    border-color: #9ca3af;
  }

  .info-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 5px 12px;
    margin: 0;
  }

  .info-grid > div {
    display: flex;
    gap: 4px;
    font-size: 13px;
  }

  .info-grid dt {
    color: #6b7280;
    white-space: nowrap;
  }

  .info-grid dd {
    margin: 0;
    font-weight: 600;
    color: #111827;
  }

  .card-divider {
    height: 1px;
    background: #f0f0f0;
    margin: 0 16px;
  }

  .card-bottom {
    padding: 12px 16px 14px;
    display: flex;
    flex-direction: column;
    gap: 7px;
  }

  .card-meta-row {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
  }

  .meta-label {
    color: #6b7280;
    white-space: nowrap;
    font-size: 12.5px;
  }

  .meta-label::after {
    content: ' :';
  }

  .meta-value {
    font-weight: 500;
    color: #111827;
    flex: 1;
    font-size: 12.5px;
  }

  .toggle {
    width: 36px;
    height: 20px;
    border-radius: 999px;
    border: none;
    background: #d1d5db;
    cursor: pointer;
    position: relative;
    transition: background 0.2s;
    padding: 0;
    flex-shrink: 0;
  }

  .toggle--on {
    background: #3b5bdb;
  }

  .toggle-thumb {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 1px 3px rgba(0,0,0,0.2);
    transition: transform 0.2s;
  }

  .toggle--on .toggle-thumb {
    transform: translateX(16px);
  }

  .memo-row {
    display: flex;
    gap: 6px;
    align-items: flex-start;
    font-size: 13px;
  }

  .memo-row .meta-label {
    padding-top: 2px;
  }

  .memo-textarea {
    flex: 1;
    border: 1.5px solid #e5e7eb;
    border-radius: 8px;
    padding: 7px 10px;
    font-size: 12.5px;
    font-family: inherit;
    resize: vertical;
    color: #374151;
    background: #fafafa;
    outline: none;
    transition: border-color 0.2s;
    min-height: 58px;
  }

  .memo-textarea:focus {
    border-color: #3b5bdb;
    background: #fff;
  }

  .status-msg {
    grid-column: 1 / -1;
    text-align: center;
    color: #9ca3af;
    padding: 48px 0;
    font-size: 15px;
  }

  .status-msg.error {
    color: #ef4444;
  }
`;