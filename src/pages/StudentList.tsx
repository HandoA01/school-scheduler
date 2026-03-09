import { useState, useEffect } from "react";
import { Search, UserPlus, Home, BookOpen, Printer, Grid, GraduationCap } from "lucide-react";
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
  birthDate?: string;
  guardianType?: string;
  familyType?: string;
  riskLevel?: string;
  guardianPhone?: string;
  studentPhone?: string;
  address?: string;
  strengths?: string;
  difficulties?: string;
  scholarships?: string;
  opinion?: string;
  graduated?: boolean;
}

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
          <div className="card-info-header">
            <span className="student-name">{student.name}</span>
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

// ─── Main Page ────────────────────────────────────────────────────────────────

const ACTION_BUTTONS = [
  { label: "신규입력", Icon: UserPlus },
  { label: "가정방문", Icon: Home },
  { label: "사례관리", Icon: BookOpen },
  { label: "학년진급", Icon: GraduationCap },
  { label: "프린터",   Icon: Printer },
  { label: "한셀",     Icon: Grid },
];

export default function StudentList() {
  const [students, setStudents] = useState<Student[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showGraduated, setShowGraduated] = useState(false);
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
        await addDoc(ref, { name: "홍길동", grade: 1, class: 1, number: 1, gender: "남", householdQualification: "교육급여수급자", caseManagement: false, contact: "010-0000-0000", memo: "", graduated: false });
      };
      if (snapshot.empty) { insertMock(); return; }
      setStudents(snapshot.docs.map(docSnap => {
        const d = docSnap.data();
        return {
          id: docSnap.id, name: d.name ?? "", grade: d.grade ?? null, class: d.class ?? null,
          number: d.number ?? null, gender: d.gender ?? null, photoUrl: d.photoUrl,
          householdQualification: d.householdQualification ?? "", caseManagement: d.caseManagement ?? false,
          contact: d.contact ?? d.guardianPhone ?? "", memo: d.memo ?? "",
          birthDate: d.birthDate, guardianType: d.guardianType, familyType: d.familyType,
          riskLevel: d.riskLevel, guardianPhone: d.guardianPhone, studentPhone: d.studentPhone,
          address: d.address, strengths: d.strengths, difficulties: d.difficulties,
          scholarships: d.scholarships, opinion: d.opinion, graduated: d.graduated ?? false,
        };
      }));
      setLoading(false);
    }, (err) => { console.error(err); setError("학생 데이터를 불러오는 중 오류가 발생했습니다."); setLoading(false); });

    return () => unsubscribe();
  }, []);

  const openCreate = () => { setModalMode("create"); setEditTarget(undefined); setModalOpen(true); };

  const openEdit = (student: Student) => {
    setModalMode("edit");
    setEditTarget({
      id: student.id, name: student.name, grade: student.grade, class: student.class,
      number: student.number, gender: student.gender, birthDate: student.birthDate ?? "",
      guardianType: student.guardianType ?? "", familyType: student.familyType ?? "",
      riskLevel: student.riskLevel ?? "", guardianPhone: student.guardianPhone ?? "",
      studentPhone: student.studentPhone ?? "", address: student.address ?? "",
      householdQualification: student.householdQualification, caseManagement: student.caseManagement,
      contact: student.contact, memo: student.memo, strengths: student.strengths ?? "",
      difficulties: student.difficulties ?? "", scholarships: student.scholarships ?? "",
      opinion: student.opinion ?? "",
    });
    setModalOpen(true);
  };

  const handleToggle = (id: string) => setStudents(prev => prev.map(s => s.id === id ? { ...s, caseManagement: !s.caseManagement } : s));

  const handlePromote = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    for (const student of students) {
      const ref = doc(db, "users", uid, "students", student.id);
      if (student.grade === 3) await updateDoc(ref, { graduated: true });
      else await updateDoc(ref, { grade: (student.grade ?? 1) + 1 });
    }
    setConfirmPromote(false);
  };

  const filtered = students
    .filter(s => s.name.includes(query))
    .filter(s => caseManagementFilter ? s.caseManagement : true)
    .filter(s => showGraduated ? s.graduated === true : !s.graduated);

  return (
    <>
      <div className="sl-root">
        <header className="sl-header">
          <div className="header-title-block">
            <h1 className="header-title">학생명단 상세 정보</h1>
            <div className="header-divider" />
          </div>
          <div className="header-controls">
            <div className="search-wrap">
              <Search size={16} className="search-icon" />
              <input className="search-input" type="text" placeholder="이름 검색" value={query} onChange={e => setQuery(e.target.value)} />
            </div>
            <div className="action-btns">
              {ACTION_BUTTONS.map(({ label, Icon }) => (
                <button key={label}
                  className={`action-btn ${label === "사례관리" && caseManagementFilter ? "action-btn--active" : ""}`}
                  onClick={label === "신규입력" ? openCreate : label === "사례관리" ? () => setCaseManagementFilter(v => !v) : label === "학년진급" ? () => setConfirmPromote(true) : undefined}
                >
                  <Icon size={18} />{label}
                </button>
              ))}
              <button className={`action-btn ${showGraduated ? "action-btn--active" : ""}`} onClick={() => setShowGraduated(v => !v)}>졸업생</button>
            </div>
          </div>
        </header>

        <main className="sl-grid">
          {loading ? <p className="status-msg">불러오는 중...</p>
          : error   ? <p className="status-msg error">{error}</p>
          : filtered.length === 0 ? <p className="status-msg">검색 결과가 없습니다.</p>
          : filtered.map(s => <StudentCard key={s.id} student={s} onToggleCaseManagement={handleToggle} onEdit={openEdit} />)}
        </main>
      </div>

      {modalOpen && (
        <StudentFormModal mode={modalMode} initialData={editTarget} onClose={() => setModalOpen(false)} onSaved={() => setModalOpen(false)} />
      )}

      {confirmPromote && (
        <div className="modal-backdrop" onClick={() => setConfirmPromote(false)}>
          <div className="confirm-popup" onClick={e => e.stopPropagation()}>
            <p className="confirm-title">학년 진급</p>
            <p className="confirm-desc">모든 학생의 학년이 한 학년 올라가며,<br />3학년 학생은 졸업생으로 처리됩니다.<br />계속하시겠습니까?</p>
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