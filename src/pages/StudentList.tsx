import { useState, useEffect, useRef } from "react";
import { Search, UserPlus, Home, BookOpen, GraduationCap, FileText, Users, ArrowRightLeft, AlertCircle } from "lucide-react";
import { collection, onSnapshot, addDoc, doc, updateDoc } from "firebase/firestore";
import { auth, db } from "../firebase";
import StudentFormModal, { StudentFormData } from "./StudentFormModal";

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
  graduated?: boolean;
  graduatedYear?: number;
  transferred?: boolean;   // 전학생
  held?: boolean;          // 유급생
  currentGrade?: number;
  gradeData?: { [grade: number]: any };
  birthDate?: string;
  guardianType?: string;
  familyType?: string;
}

type StudentStatus = "active" | "graduated" | "transferred" | "held";

// ─── Sub-components ───────────────────────────────────────────────────────────

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      className={`toggle ${checked ? "toggle--on" : ""}`}
      onClick={(e) => { e.stopPropagation(); onChange(!checked); }}
      aria-checked={checked} role="switch"
    >
      <span className="toggle-thumb" />
    </button>
  );
}

function StudentCard({ student, onToggleCaseManagement, onEdit }: {
  student: Student;
  onToggleCaseManagement: (id: string) => void;
  onEdit: (student: Student) => void;
}) {
  return (
    <article className="student-card" onClick={() => onEdit(student)}>
      <div className="card-top">
        <div className="student-photo">
          <span className="student-photo-initial">{student.name[0]}</span>
        </div>
        <div className="card-info">
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span className="student-name">{student.name}</span>
            {student.graduated && <span className="status-badge badge--graduated">졸업</span>}
            {student.transferred && <span className="status-badge badge--transferred">전학</span>}
            {student.held && <span className="status-badge badge--held">유급</span>}
          </div>
          {student.graduated && student.graduatedYear && (
            <span className="graduated-badge">{student.graduatedYear}년 졸업</span>
          )}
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
          <Toggle checked={student.caseManagement} onChange={() => onToggleCaseManagement(student.id)} />
        </div>
        <div className="card-meta-row">
          <span className="meta-label">연락처</span>
          <span className="meta-value">{student.contact}</span>
        </div>
        <div className="memo-row">
          <span className="meta-label">메모</span>
          <textarea className="memo-textarea" placeholder="메모 없음" defaultValue={student.memo} rows={3} onClick={(e) => e.stopPropagation()} />
        </div>
      </div>
    </article>
  );
}

// ─── Dropdown ─────────────────────────────────────────────────────────────────

function Dropdown({ label, icon, outline, items }: {
  label: string;
  icon?: React.ReactNode;
  outline?: boolean;
  active?: boolean;
  items: { label: string; icon?: string; color?: string; onClick?: () => void }[];
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div className="dropdown-wrap" ref={ref}>
      <button
        className={`action-btn ${outline ? "action-btn--outline" : ""}`}
        onClick={() => setOpen(v => !v)}
      >
        {icon}
        {label}
      </button>
      {open && (
        <div className="dropdown-menu">
          {items.map((item, i) => (
            <button key={i} className="dropdown-item"
              onClick={() => { item.onClick?.(); setOpen(false); }}>
              {item.color && <span className="dropdown-dot" style={{ background: item.color }} />}
              {item.icon && <span>{item.icon}</span>}
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function StudentList() {
  const [students, setStudents] = useState<Student[]>([]);
  const [query, setQuery] = useState("");
  const [gradeFilter, setGradeFilter] = useState<number | "">("");
  const [classFilter, setClassFilter] = useState<number | "">("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StudentStatus>("active");
  const [confirmPromote, setConfirmPromote] = useState(false);
  const [modalMode, setModalMode] = useState<"create" | "edit">("create");
  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<StudentFormData | undefined>(undefined);
  const [caseManagementFilter, setCaseManagementFilter] = useState(false);

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) { setError("로그인 정보를 찾을 수 없습니다."); setLoading(false); return; }

    const ref = collection(db, "users", uid, "students");
    const unsubscribe = onSnapshot(ref, (snapshot) => {
      const insertMock = async () => {
        await addDoc(ref, {
          name: "홍길동", grade: 1, class: 1, number: 1, gender: "남",
          householdQualification: "교육급여수급자", caseManagement: false,
          contact: "010-0000-0000", memo: "", graduated: false,
          currentGrade: 1,
          gradeData: {
            1: { class: 1, number: 1, householdQualification: "교육급여수급자", caseManagement: false, contact: "010-0000-0000", guardianPhone: "010-0000-0000", studentPhone: "", address: "", riskLevel: "", strengths: "", difficulties: "", scholarships: "", opinion: "", memo: "" }
          }
        });
      };
      if (snapshot.empty) { insertMock(); return; }

      setStudents(snapshot.docs.map(docSnap => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          name: d.name ?? "",
          grade: d.grade ?? null,
          class: d.class ?? null,
          number: d.number ?? null,
          gender: d.gender ?? null,
          photoUrl: d.photoUrl,
          householdQualification: d.householdQualification ?? "",
          caseManagement: d.caseManagement ?? false,
          contact: d.contact ?? d.guardianPhone ?? "",
          memo: d.memo ?? "",
          graduated: d.graduated ?? false,
          graduatedYear: d.graduatedYear ?? null,
          transferred: d.transferred ?? false,
          held: d.held ?? false,
          currentGrade: d.currentGrade ?? d.grade ?? 1,
          gradeData: d.gradeData ?? {},
          birthDate: d.birthDate,
          guardianType: d.guardianType,
          familyType: d.familyType,
        };
      }));
      setLoading(false);
    }, (err) => {
      console.error(err);
      setError("학생 데이터를 불러오는 중 오류가 발생했습니다.");
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const openCreate = () => { setModalMode("create"); setEditTarget(undefined); setModalOpen(true); };

  const openEdit = (student: Student) => {
    setModalMode("edit");
    const gradeData = student.gradeData && Object.keys(student.gradeData).length > 0
      ? student.gradeData
      : {
          [student.grade ?? 1]: {
            class: student.class, number: student.number,
            householdQualification: student.householdQualification,
            caseManagement: student.caseManagement,
            contact: student.contact, guardianPhone: student.contact,
            studentPhone: "", address: "", riskLevel: "",
            strengths: "", difficulties: "", scholarships: "", opinion: "", memo: student.memo,
          }
        };
    setEditTarget({
      id: student.id,
      name: student.name,
      gender: student.gender,
      birthDate: student.birthDate ?? "",
      guardianType: student.guardianType ?? "",
      familyType: student.familyType ?? "",
      currentGrade: student.currentGrade ?? student.grade ?? 1,
      gradeData,
    });
    setModalOpen(true);
  };

  const handleToggle = (id: string) =>
    setStudents(prev => prev.map(s => s.id === id ? { ...s, caseManagement: !s.caseManagement } : s));

  const handlePromote = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const currentYear = new Date().getFullYear();
    for (const student of students.filter(s => !s.graduated && !s.transferred && !s.held)) {
      const ref = doc(db, "users", uid, "students", student.id);
      if (student.grade === 3) {
        await updateDoc(ref, { graduated: true, graduatedYear: currentYear });
      } else {
        await updateDoc(ref, { grade: (student.grade ?? 1) + 1, currentGrade: (student.grade ?? 1) + 1 });
      }
    }
    setConfirmPromote(false);
  };

  const filtered = students
    .filter(s => s.name.includes(query))
    .filter(s => gradeFilter === "" ? true : s.grade === gradeFilter)
    .filter(s => classFilter === "" ? true : s.class === classFilter)
    .filter(s => caseManagementFilter ? s.caseManagement : true)
    .filter(s => {
      if (statusFilter === "active") return !s.graduated && !s.transferred && !s.held;
      if (statusFilter === "graduated") return s.graduated === true;
      if (statusFilter === "transferred") return s.transferred === true;
      if (statusFilter === "held") return s.held === true;
      return true;
    });

  // 반 목록 동적 생성
  const availableClasses = Array.from(
    new Set(students.filter(s => gradeFilter === "" || s.grade === gradeFilter).map(s => s.class).filter(Boolean))
  ).sort((a, b) => (a ?? 0) - (b ?? 0));

  return (
    <>
      <style>{CSS}</style>

      <div className="sl-root">
        <header className="sl-header">
          <div className="header-title-block">
            <h1 className="header-title">학생명단 상세 정보</h1>
            <div className="header-divider" />
          </div>

          <div className="header-controls">
            {/* 검색 + 필터 한 묶음 */}
            <div className="search-group">
              <div className="search-wrap">
                <Search size={14} className="search-icon" />
                <input className="search-input" type="text" placeholder="이름 검색"
                  value={query} onChange={e => setQuery(e.target.value)} />
              </div>
              <div className="search-divider" />
              <select className="filter-select"
                value={gradeFilter}
                onChange={e => { setGradeFilter(e.target.value === "" ? "" : Number(e.target.value)); setClassFilter(""); }}>
                <option value="">학년 전체</option>
                {[1, 2, 3].map(n => <option key={n} value={n}>{n}학년</option>)}
              </select>
              <div className="search-divider" />
              <select className="filter-select"
                value={classFilter}
                onChange={e => setClassFilter(e.target.value === "" ? "" : Number(e.target.value))}>
                <option value="">반 전체</option>
                {availableClasses.map(n => <option key={n} value={n ?? ""}>{n}반</option>)}
              </select>
            </div>

            {/* 액션 버튼 */}
            <div className="action-btns">
              <button className="action-btn" onClick={openCreate}>
                <UserPlus size={16} />신규입력
              </button>
              <button className="action-btn">
                <Home size={16} />가정방문
              </button>
              <button className={`action-btn ${caseManagementFilter ? "action-btn--active" : ""}`}
                onClick={() => setCaseManagementFilter(v => !v)}>
                <BookOpen size={16} />사례관리
              </button>
              <button className="action-btn" onClick={() => setConfirmPromote(true)}>
                <GraduationCap size={16} />학년진급
              </button>

              {/* 파일 드롭다운 */}
              <Dropdown
                label="파일"
                icon={<FileText size={16} />}
                outline
                items={[
                  { label: "엑셀 가져오기", icon: "📥", onClick: () => {} },
                  { label: "프린터", icon: "🖨", onClick: () => {} },
                  { label: "한셀", icon: "📊", onClick: () => {} },
                ]}
              />

              {/* 학생 상태 드롭다운 */}
              <Dropdown
                label={
                  statusFilter === "active" ? "재학생"
                  : statusFilter === "graduated" ? "졸업생"
                  : statusFilter === "transferred" ? "전학생"
                  : "유급생"
                }
                icon={
                  statusFilter === "active" ? <Users size={16} />
                  : statusFilter === "graduated" ? <GraduationCap size={16} />
                  : statusFilter === "transferred" ? <ArrowRightLeft size={16} />
                  : <AlertCircle size={16} />
                }
                outline
                active={statusFilter !== "active"}
                items={[
                  { label: "재학생",  color: "#22c55e", onClick: () => setStatusFilter("active") },
                  { label: "졸업생",  color: "#3b82f6", onClick: () => setStatusFilter("graduated") },
                  { label: "전학생",  color: "#f59e0b", onClick: () => setStatusFilter("transferred") },
                  { label: "유급생",  color: "#ef4444", onClick: () => setStatusFilter("held") },
                ]}
              />
            </div>
          </div>
        </header>

        <main className="sl-grid">
          {loading ? <p className="status-msg">불러오는 중...</p>
          : error   ? <p className="status-msg error">{error}</p>
          : filtered.length === 0 ? <p className="status-msg">검색 결과가 없습니다.</p>
          : filtered.map(s => (
            <StudentCard key={s.id} student={s} onToggleCaseManagement={handleToggle} onEdit={openEdit} />
          ))}
        </main>
      </div>

      {modalOpen && (
        <StudentFormModal mode={modalMode} initialData={editTarget}
          onClose={() => setModalOpen(false)} onSaved={() => setModalOpen(false)} />
      )}

      {confirmPromote && (
        <div className="modal-backdrop" onClick={() => setConfirmPromote(false)}>
          <div className="confirm-popup" onClick={e => e.stopPropagation()}>
            <p className="confirm-title">학년 진급</p>
            <p className="confirm-desc">
              모든 재학생의 학년이 한 학년 올라가며,<br />
              3학년 학생은 졸업생으로 처리됩니다.<br />
              계속하시겠습니까?
            </p>
            <div className="confirm-actions">
              <button className="confirm-btn confirm-btn--cancel" onClick={() => setConfirmPromote(false)}>취소</button>
              <button className="confirm-btn confirm-btn--ok" onClick={handlePromote}>진급</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const CSS = `
  .sl-root { display: flex; flex-direction: column; height: 100%; background: #f4f5f7; font-family: 'Pretendard','Apple SD Gothic Neo','Noto Sans KR',sans-serif; color: #1a1a2e; padding: 28px 32px; box-sizing: border-box; gap: 20px; }
  .sl-header { display: flex; flex-direction: column; gap: 14px; }
  .header-title-block { display: flex; flex-direction: column; gap: 8px; }
  .header-title { font-size: 22px; font-weight: 700; margin: 0; letter-spacing: -0.3px; }
  .header-divider { height: 1.5px; background: #d1d5db; border-radius: 2px; }
  .header-controls { display: flex; align-items: center; gap: 12px; flex-wrap: nowrap; }

  .search-group {
    display: flex; align-items: center;
    background: #fff; border: 1.5px solid #e5e7eb;
    border-radius: 10px; overflow: hidden;
    height: 44px; min-width: 320px;
  }
  .search-wrap { position: relative; }
  .search-icon { position: absolute; left: 11px; top: 50%; transform: translateY(-50%); color: #9ca3af; pointer-events: none; }
  .search-input {
    padding: 8px 12px 8px 32px; border: none;
    font-size: 13px; background: transparent; outline: none;
    width: 140px; font-family: inherit;
  }
  .search-divider { width: 1px; height: 22px; background: #e5e7eb; flex-shrink: 0; }
  .filter-select {
    padding: 8px 10px; border: none; border-radius: 0;
    font-size: 13px; background: transparent; outline: none;
    font-family: inherit; cursor: pointer; height: 44px;
    color: #374151;
  }

  .action-btns { display: flex; align-items: center; gap: 8px; margin-left: auto; flex-shrink: 0; }
  .action-btn { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 10px 14px; background: #1a1a2e; color: #fff; border: 1.5px solid transparent; border-radius: 10px; font-size: 12px; font-weight: 600; cursor: pointer; font-family: inherit; transition: background 0.18s, transform 0.12s; min-width: 60px; }
.action-btn:hover { background: #2d3561; transform: translateY(-1px); }
  .action-btn--active { background: #fff; color: #1a1a2e; border-color: #1a1a2e; font-weight: 700; }
  .action-btn--active:hover { background: #f3f4f6; }
  .action-btn--outline { background: #fff; color: #1a1a2e; border-color: #1a1a2e; min-width: 60px; padding: 10px 14px; }
  .action-btn--outline:hover { background: #f3f4f6; }

  .dropdown-wrap { position: relative; }
  .dropdown-menu { position: absolute; top: calc(100% + 6px); right: 0; background: #fff; border: 1.5px solid #e5e7eb; border-radius: 10px; overflow: hidden; min-width: 150px; z-index: 100; box-shadow: 0 4px 16px rgba(0,0,0,0.09); }
  .dropdown-item { display: flex; align-items: center; gap: 8px; width: 100%; padding: 10px 14px; font-size: 13px; color: #374151; background: none; border: none; cursor: pointer; font-family: inherit; text-align: left; white-space: nowrap; }
  .dropdown-item:hover { background: #f3f4f6; }
  .dropdown-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }

  .sl-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; overflow-y: auto; padding-bottom: 8px; }
  @media (max-width: 1100px) { .sl-grid { grid-template-columns: repeat(2, 1fr); } }
  @media (max-width: 700px)  { .sl-grid { grid-template-columns: 1fr; } }

  .student-card { background: #fff; border-radius: 14px; box-shadow: 0 1px 3px rgba(0,0,0,0.07); overflow: hidden; display: flex; flex-direction: column; transition: box-shadow 0.2s; cursor: pointer; }
  .student-card:hover { box-shadow: 0 4px 12px rgba(0,0,0,0.1); }
  .card-top { display: flex; gap: 14px; padding: 16px 16px 14px; align-items: flex-start; }
  .student-photo { width: 80px; height: 100px; border-radius: 8px; background: #e8ecf4; flex-shrink: 0; display: flex; align-items: center; justify-content: center; }
  .student-photo-initial { font-size: 28px; font-weight: 700; color: #9ba8c4; }
  .card-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
  .student-name { font-size: 17px; font-weight: 700; letter-spacing: -0.2px; }
  .status-badge { font-size: 11px; font-weight: 600; border-radius: 6px; padding: 2px 7px; }
  .badge--graduated { background: #dbeafe; color: #1d4ed8; }
  .badge--transferred { background: #fef3c7; color: #b45309; }
  .badge--held { background: #fee2e2; color: #b91c1c; }
  .graduated-badge { font-size: 11px; color: #6b7280; background: #f3f4f6; border-radius: 6px; padding: 2px 8px; display: inline-block; }
  .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5px 12px; margin: 0; }
  .info-grid > div { display: flex; gap: 4px; font-size: 13px; }
  .info-grid dt { color: #6b7280; }
  .info-grid dd { margin: 0; font-weight: 600; color: #111827; }
  .card-divider { height: 1px; background: #f0f0f0; margin: 0 16px; }
  .card-bottom { padding: 12px 16px 14px; display: flex; flex-direction: column; gap: 7px; }
  .card-meta-row { display: flex; align-items: center; gap: 6px; font-size: 13px; }
  .meta-label { color: #6b7280; white-space: nowrap; font-size: 12.5px; }
  .meta-label::after { content: ' :'; }
  .meta-value { font-weight: 500; color: #111827; flex: 1; font-size: 12.5px; }
  .toggle { width: 36px; height: 20px; border-radius: 999px; border: none; background: #d1d5db; cursor: pointer; position: relative; transition: background 0.2s; padding: 0; flex-shrink: 0; }
  .toggle--on { background: #3b5bdb; }
  .toggle-thumb { position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,0.2); transition: transform 0.2s; }
  .toggle--on .toggle-thumb { transform: translateX(16px); }
  .memo-row { display: flex; gap: 6px; align-items: flex-start; font-size: 13px; }
  .memo-row .meta-label { padding-top: 2px; }
  .memo-textarea { flex: 1; border: 1.5px solid #e5e7eb; border-radius: 8px; padding: 7px 10px; font-size: 12.5px; font-family: inherit; resize: vertical; color: #374151; background: #fafafa; outline: none; transition: border-color 0.2s; min-height: 58px; }
  .memo-textarea:focus { border-color: #3b5bdb; background: #fff; }
  .status-msg { grid-column: 1 / -1; text-align: center; color: #9ca3af; padding: 48px 0; font-size: 15px; }
  .status-msg.error { color: #ef4444; }
  .modal-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.45); z-index: 1000; display: flex; align-items: center; justify-content: center; }
  .confirm-popup { background: #fff; border-radius: 14px; padding: 28px 32px; width: 340px; box-shadow: 0 8px 32px rgba(0,0,0,0.18); display: flex; flex-direction: column; gap: 12px; }
  .confirm-title { font-size: 17px; font-weight: 800; color: #1a1a2e; margin: 0; }
  .confirm-desc { font-size: 14px; color: #6b7280; line-height: 1.7; margin: 0; }
  .confirm-actions { display: flex; gap: 8px; justify-content: flex-end; margin-top: 4px; }
  .confirm-btn { padding: 8px 20px; border-radius: 8px; font-size: 14px; font-weight: 600; cursor: pointer; font-family: inherit; border: none; }
  .confirm-btn--cancel { background: #f3f4f6; color: #374151; }
  .confirm-btn--cancel:hover { background: #e5e7eb; }
  .confirm-btn--ok { background: #1a1a2e; color: #fff; }
  .confirm-btn--ok:hover { background: #2d3561; }
`;