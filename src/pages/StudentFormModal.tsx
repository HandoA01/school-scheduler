import { useState, useEffect } from "react";
import { X, Save } from "lucide-react";
import { collection, addDoc, doc, updateDoc, onSnapshot, query as firestoreQuery, orderBy } from "firebase/firestore";
import { auth, db } from "../firebase";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface GradeInfo {
  class: number | null;
  number: number | null;
  householdQualification: string;
  caseManagement: boolean;
  contact: string;
  guardianPhone: string;
  studentPhone: string;
  address: string;
  riskLevel: string;
  strengths: string;
  difficulties: string;
  scholarships: string;
  opinion: string;
  memo: string;
}

export interface StudentFormData {
  id?: string;
  name: string;
  gender: "남" | "여" | null;
  birthDate: string;
  guardianType: string;
  familyType: string;
  currentGrade: number;
  gradeData: { [grade: number]: GradeInfo };
}

// 상담내역 타입 (CounselingPage의 CounselingRecord와 동일한 구조)
interface CounselingRecord {
  id: string;
  studentName: string;
  grade: string;
  classNum: string;
  number: string;
  gender: string;
  date: string;
  counselingType: string;
  counselingTarget: string;
  counselingDuration: string;
  relatedPersonRelation: string;
  relatedPersonEtc: string;
  methodType: string;
  companion: string;
  content: string;
  note: string;
}

interface Props {
  mode: "create" | "edit";
  initialData?: StudentFormData;
  onClose: () => void;
  onSaved: () => void;
  onDelete?: () => void;
}

const EMPTY_GRADE_INFO: GradeInfo = {
  class: null, number: null,
  householdQualification: "", caseManagement: false,
  contact: "", guardianPhone: "", studentPhone: "",
  address: "", riskLevel: "", strengths: "",
  difficulties: "", scholarships: "", opinion: "", memo: "",
};

const EMPTY_FORM: StudentFormData = {
  name: "", gender: null, birthDate: "",
  guardianType: "", familyType: "", currentGrade: 1,
  gradeData: { 1: { ...EMPTY_GRADE_INFO } },
};

const BOTTOM_TABS = ["소견 및 의견", "상담내역", "과정기록", "프로그램", "가족관계", "가정상황", "가정방문", "진급정보"] as const;
type BottomTab = (typeof BOTTOM_TABS)[number];

const formatBirthDate = (value: string) => {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 4) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`;
};

const formatPhone = (value: string) => {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
};

// ─── 상담내역 탭 컴포넌트 ─────────────────────────────────────────────────────

function CounselingHistoryTab({ studentName }: { studentName: string }) {
  const [records, setRecords] = useState<CounselingRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid || !studentName) { setLoading(false); return; }

    const ref = collection(db, "users", uid, "counseling");
    const q = firestoreQuery(ref, orderBy("createdAt", "desc"));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const all: CounselingRecord[] = snapshot.docs.map(d => ({
        id: d.id,
        studentName: d.data().name ?? "",
        grade: d.data().grade ?? "",
        classNum: d.data().classNum ?? "",
        number: d.data().number ?? "",
        gender: d.data().gender ?? "",
        date: d.data().date ?? "",
        counselingType: d.data().counselingType ?? "",
        counselingTarget: d.data().counselingTarget ?? "",
        counselingDuration: d.data().counselingDuration ?? "",
        relatedPersonRelation: d.data().relatedPersonRelation ?? "",
        relatedPersonEtc: d.data().relatedPersonEtc ?? "",
        methodType: d.data().methodType ?? "",
        companion: d.data().companion ?? "",
        content: d.data().content ?? "",
        note: d.data().note ?? "",
      }));
      // 해당 학생 이름으로 필터링
      setRecords(all.filter(r => r.studentName === studentName));
      setLoading(false);
    });

    return () => unsubscribe();
  }, [studentName]);

  if (loading) {
    return <div className="ch-empty">불러오는 중...</div>;
  }

  if (records.length === 0) {
    return <div className="ch-empty">등록된 상담 기록이 없습니다.</div>;
  }

  return (
    <div className="ch-wrap">
      <table className="ch-table">
        <thead>
          <tr>
            <th>날짜</th>
            <th>학년</th>
            <th>반</th>
            <th>번호</th>
            <th>상담유형</th>
            <th>대상</th>
            <th>시간</th>
            <th>관계</th>
            <th>기타관계자</th>
            <th>방법구분</th>
            <th>동행자</th>
            <th>상담내역</th>
            <th>비고</th>
          </tr>
        </thead>
        <tbody>
          {records.map(r => (
            <tr key={r.id}>
              <td style={{ whiteSpace: "nowrap" }}>{r.date}</td>
              <td>{r.grade || "—"}</td>
              <td>{r.classNum || "—"}</td>
              <td>{r.number || "—"}</td>
              <td>
                {r.counselingType
                  ? <span className="ch-badge">{r.counselingType}</span>
                  : "—"}
              </td>
              <td>{r.counselingTarget || "—"}</td>
              <td style={{ whiteSpace: "nowrap" }}>{r.counselingDuration || "—"}</td>
              <td>{r.relatedPersonRelation || "—"}</td>
              <td>{r.relatedPersonEtc || "—"}</td>
              <td>{r.methodType || "—"}</td>
              <td>{r.companion || "—"}</td>
              <td className="ch-content">{r.content || "—"}</td>
              <td className="ch-content">{r.note || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function StudentFormModal({ mode, initialData, onClose, onSaved, onDelete }: Props) {
  const [form, setForm] = useState<StudentFormData>(initialData ?? EMPTY_FORM);
  const [activeGrade, setActiveGrade] = useState<number>(initialData?.currentGrade ?? 1);
  const [activeTab, setActiveTab] = useState<BottomTab>("소견 및 의견");
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    setForm(initialData ?? EMPTY_FORM);
    setActiveGrade(initialData?.currentGrade ?? 1);
  }, [initialData]);

  // 공통 필드 수정
  const setField = <K extends keyof StudentFormData>(key: K, value: StudentFormData[K]) => {
    setIsDirty(true);
    setForm(prev => ({ ...prev, [key]: value }));
  };

  // 학년별 필드 수정
  const setGradeField = <K extends keyof GradeInfo>(key: K, value: GradeInfo[K]) => {
    setIsDirty(true);
    setForm(prev => ({
      ...prev,
      gradeData: {
        ...prev.gradeData,
        [activeGrade]: {
          ...(prev.gradeData[activeGrade] ?? { ...EMPTY_GRADE_INFO }),
          [key]: value,
        },
      },
    }));
  };

  // 현재 학년 데이터
  const currentGradeData = form.gradeData[activeGrade] ?? { ...EMPTY_GRADE_INFO };

  // 존재하는 학년 탭 목록
  const availableGrades = Array.from(
    new Set([...Object.keys(form.gradeData).map(Number), form.currentGrade])
  ).sort();

  const handleClose = () => {
    if (isDirty) {
      if (!window.confirm("저장하지 않은 내용이 있습니다.\n닫으시겠습니까?")) return;
    }
    onClose();
  };

  const handleSave = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        gender: form.gender,
        birthDate: form.birthDate,
        guardianType: form.guardianType,
        familyType: form.familyType,
        currentGrade: form.currentGrade,
        gradeData: form.gradeData,
        grade: form.currentGrade,
        class: form.gradeData[form.currentGrade]?.class ?? null,
        number: form.gradeData[form.currentGrade]?.number ?? null,
        contact: form.gradeData[form.currentGrade]?.guardianPhone ?? "",
        householdQualification: form.gradeData[form.currentGrade]?.householdQualification ?? "",
        caseManagement: form.gradeData[form.currentGrade]?.caseManagement ?? false,
        memo: form.gradeData[form.currentGrade]?.memo ?? "",
      };

      if (mode === "edit" && form.id) {
        await updateDoc(doc(db, "users", uid, "students", form.id), payload);
      } else {
        await addDoc(collection(db, "users", uid, "students"), payload);
      }
      setIsDirty(false);
      onSaved();
      onClose();
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <style>{MODAL_CSS}</style>
      <div className="modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) handleClose(); }}>
        <div className="modal-container">

          {/* ── Header ── */}
          <div className="modal-header">
            <div className="modal-header-left">
              <span className="modal-title">{mode === "create" ? "신규입력" : "수정"}</span>
              {/* 학년 탭 */}
              <div className="grade-tabs">
                {availableGrades.map(g => (
                  <button
                    key={g}
                    className={`grade-tab ${activeGrade === g ? "grade-tab--active" : ""}`}
                    onClick={() => setActiveGrade(g)}
                  >
                    {g}학년
                  </button>
                ))}
              </div>
            </div>
            <div className="modal-header-actions">
              {mode === "edit" && onDelete && (
                <button className="btn-delete" onClick={onDelete}>
                  🗑 삭제
                </button>
              )}
              <button className="btn-save" onClick={handleSave} disabled={saving}>
                <Save size={15} />{saving ? "저장 중..." : "저장"}
              </button>
              <button className="btn-close" onClick={handleClose}>
                <X size={15} />닫기
              </button>
            </div>
          </div>

          <div className="modal-body">
            {/* ── Top blocks ── */}
            <div className="top-blocks">

              {/* 기본정보 */}
              <div className="block block-left">
                <h3 className="block-title">기본정보</h3>

                <div className="field-row">
                  <label className="field-label">학년</label>
                  <select className="field-select" value={activeGrade}
                    onChange={e => {
                      const g = Number(e.target.value);
                      setActiveGrade(g);
                      if (!form.gradeData[g]) {
                        setForm(prev => ({
                          ...prev,
                          currentGrade: g,
                          gradeData: { ...prev.gradeData, [g]: { ...EMPTY_GRADE_INFO } },
                        }));
                      } else {
                        setField("currentGrade", g);
                      }
                    }}>
                    {[1, 2, 3].map(n => <option key={n} value={n}>{n}</option>)}
                  </select>

                  <label className="field-label">반</label>
                  <select className="field-select" value={currentGradeData.class ?? ""}
                    onChange={e => setGradeField("class", e.target.value ? Number(e.target.value) : null)}>
                    <option value="" />
                    {Array.from({ length: 12 }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n}</option>)}
                  </select>

                  <label className="field-label">이름</label>
                  <input className="field-input" type="text" value={form.name}
                    onChange={e => setField("name", e.target.value)} />
                </div>

                <div className="field-row">
                  <label className="field-label">생년월일</label>
                  <input className="field-input field-input--date" type="text" placeholder="0000-00-00"
                    value={form.birthDate} onChange={e => setField("birthDate", formatBirthDate(e.target.value))} />
                  <label className="field-label">보호유형</label>
                  <select className="field-select field-select--wide" value={form.guardianType}
                    onChange={e => setField("guardianType", e.target.value)}>
                    <option value="" />
                    <option>교육급여수급자</option>
                    <option>차상위계층</option>
                    <option>한부모가정</option>
                    <option>일반</option>
                  </select>
                </div>

                <div className="field-row">
                  <label className="field-label">가정형태</label>
                  <select className="field-select field-select--wide" value={form.familyType}
                    onChange={e => setField("familyType", e.target.value)}>
                    <option value="" />
                    <option>양부모</option>
                    <option>한부모(부)</option>
                    <option>한부모(모)</option>
                    <option>조손</option>
                    <option>기타</option>
                  </select>
                  <label className="field-label">성별</label>
                  <select className="field-select" value={form.gender ?? ""}
                    onChange={e => setField("gender", (e.target.value as "남" | "여") || null)}>
                    <option value="" />
                    <option>남</option>
                    <option>여</option>
                  </select>
                </div>

                <div className="field-row">
                  <label className="field-label">위험도</label>
                  <select className="field-select field-select--wide" value={currentGradeData.riskLevel}
                    onChange={e => setGradeField("riskLevel", e.target.value)}>
                    <option value="" />
                    <option>낮음</option>
                    <option>보통</option>
                    <option>높음</option>
                    <option>매우높음</option>
                  </select>
                </div>

                <div className="field-group-title">전화번호</div>
                <div className="field-row">
                  <label className="field-label">보호자</label>
                  <input className="field-input field-input--phone" type="text" placeholder="010-0000-0000"
                    value={currentGradeData.guardianPhone}
                    onChange={e => setGradeField("guardianPhone", formatPhone(e.target.value))} />
                  <label className="field-label">학생</label>
                  <input className="field-input field-input--phone" type="text" placeholder="010-0000-0000"
                    value={currentGradeData.studentPhone}
                    onChange={e => setGradeField("studentPhone", formatPhone(e.target.value))} />
                </div>

                <div className="field-row">
                  <label className="field-label">주소</label>
                  <input className="field-input field-input--full" type="text"
                    value={currentGradeData.address}
                    onChange={e => setGradeField("address", e.target.value)} />
                </div>
              </div>

              {/* 우측 3블록 */}
              <div className="block-right">
                <div className="block block-right-item">
                  <h3 className="block-title">강점과 자원</h3>
                  <textarea className="block-textarea" placeholder="입력하세요"
                    value={currentGradeData.strengths}
                    onChange={e => setGradeField("strengths", e.target.value)} />
                </div>
                <div className="block block-right-item">
                  <h3 className="block-title">함께 해결해야 할 어려움</h3>
                  <textarea className="block-textarea" placeholder="입력하세요"
                    value={currentGradeData.difficulties}
                    onChange={e => setGradeField("difficulties", e.target.value)} />
                </div>
                <div className="block block-right-item">
                  <h3 className="block-title">장학금 및 입상내역</h3>
                  <textarea className="block-textarea" placeholder="입력하세요"
                    value={currentGradeData.scholarships}
                    onChange={e => setGradeField("scholarships", e.target.value)} />
                </div>
              </div>
            </div>

            {/* ── Bottom block ── */}
            <div className="block block-bottom">
              <div className="tab-bar">
                {BOTTOM_TABS.map(tab => (
                  <button key={tab}
                    className={`tab-btn ${activeTab === tab ? "tab-btn--active" : ""}`}
                    onClick={() => setActiveTab(tab)}>
                    {tab}
                  </button>
                ))}
              </div>
              <div className="tab-divider" />
              <div className="tab-content">
                {activeTab === "소견 및 의견" ? (
                  <textarea className="tab-textarea" placeholder="소견 및 의견을 입력하세요"
                    value={currentGradeData.opinion}
                    onChange={e => setGradeField("opinion", e.target.value)} />
                ) : activeTab === "상담내역" ? (
                  <CounselingHistoryTab studentName={form.name} />
                ) : (
                  <div className="tab-placeholder">
                    <span>{activeTab}</span> 기능은 준비 중입니다.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const MODAL_CSS = `
  .modal-backdrop {
    position: fixed; inset: 0; background: rgba(0,0,0,0.45);
    z-index: 1000; display: flex; align-items: center; justify-content: center;
    padding: 24px; backdrop-filter: blur(2px);
    animation: backdropIn 0.2s ease;
  }
  @keyframes backdropIn { from { opacity: 0; } to { opacity: 1; } }

  .modal-container {
    background: #f0f1f3; border-radius: 16px; width: 100%; max-width: 900px;
    max-height: 90vh; overflow-y: auto; display: flex; flex-direction: column;
    box-shadow: 0 24px 64px rgba(0,0,0,0.25);
    animation: modalIn 0.22s cubic-bezier(0.34,1.56,0.64,1);
    font-family: 'Pretendard','Apple SD Gothic Neo','Noto Sans KR',sans-serif;
  }
  @keyframes modalIn {
    from { opacity: 0; transform: scale(0.95) translateY(12px); }
    to   { opacity: 1; transform: scale(1) translateY(0); }
  }

  .modal-header {
    display: flex; align-items: center; justify-content: space-between;
    padding: 18px 24px 14px;
  }
  .modal-header-left { display: flex; align-items: center; gap: 16px; }
  .modal-title { font-size: 18px; font-weight: 800; color: #1a1a2e; letter-spacing: -0.3px; }

  /* 학년 탭 */
  .grade-tabs { display: flex; gap: 6px; }
  .grade-tab {
    padding: 5px 14px; border-radius: 20px; border: 1.5px solid #d1d5db;
    background: #fff; color: #6b7280; font-size: 13px; font-weight: 600;
    cursor: pointer; font-family: inherit; transition: all 0.15s;
  }
  .grade-tab:hover { border-color: #3b5bdb; color: #3b5bdb; }
  .grade-tab--active { background: #3b5bdb; color: #fff; border-color: #3b5bdb; }

  .modal-header-actions { display: flex; gap: 8px; }

  .btn-save {
    display: flex; align-items: center; gap: 6px; padding: 9px 20px;
    background: #1a1a2e; color: #fff; border: none; border-radius: 10px;
    font-size: 14px; font-weight: 700; cursor: pointer; font-family: inherit;
    transition: background 0.15s;
  }
  .btn-save:hover { background: #2d3561; }
  .btn-save:disabled { opacity: 0.6; cursor: not-allowed; }

  .btn-close {
    display: flex; align-items: center; gap: 6px; padding: 9px 18px;
    background: #fff; color: #374151; border: 1.5px solid #d1d5db;
    border-radius: 10px; font-size: 14px; font-weight: 600; cursor: pointer;
    font-family: inherit; transition: background 0.15s;
  }
  .btn-close:hover { background: #f3f4f6; }

  .btn-delete {
    display: flex; align-items: center; gap: 6px; padding: 9px 18px;
    background: #fff; color: #ef4444; border: 1.5px solid #ef4444;
    border-radius: 10px; font-size: 14px; font-weight: 600; cursor: pointer;
    font-family: inherit; transition: background 0.15s;
  }
  .btn-delete:hover { background: #fef2f2; }

  .modal-body { padding: 0 16px 20px; display: flex; flex-direction: column; gap: 12px; }

  .top-blocks { display: grid; grid-template-columns: 1fr 0.6fr; gap: 12px; }

  .block { background: #fff; border-radius: 12px; padding: 18px 20px; }
  .block-title { font-size: 13px; font-weight: 700; color: #374151; margin: 0 0 12px; }

  .block-left { display: flex; flex-direction: column; gap: 10px; }

  .field-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .field-label { font-size: 13px; color: #6b7280; white-space: nowrap; }

  .field-input {
    padding: 6px 10px; border: 1.5px solid #e5e7eb; border-radius: 7px;
    font-size: 13px; font-family: inherit; outline: none; background: #fafafa;
    transition: border-color 0.15s; width: 100px;
  }
  .field-input--date { width: 120px; }
  .field-input--full { flex: 1; width: auto; }
  .field-input--phone { width: 130px; }
  .field-input:focus { border-color: #3b5bdb; background: #fff; }

  .field-select {
    padding: 6px 8px; border: 1.5px solid #e5e7eb; border-radius: 7px;
    font-size: 13px; font-family: inherit; background: #fafafa;
    outline: none; cursor: pointer; width: 72px; transition: border-color 0.15s;
  }
  .field-select--wide { width: 140px; }
  .field-select:focus { border-color: #3b5bdb; }

  .field-group-title { font-size: 13px; font-weight: 600; color: #374151; margin-top: 2px; }

  .block-right { display: flex; flex-direction: column; gap: 12px; }
  .block-right-item { flex: 1; display: flex; flex-direction: column; }

  .block-textarea {
    flex: 1; width: 100%; min-height: 52px; border: 1.5px solid #e5e7eb;
    border-radius: 8px; padding: 8px 10px; font-size: 13px; font-family: inherit;
    resize: none; background: #f9fafb; outline: none; transition: border-color 0.15s;
    box-sizing: border-box;
  }
  .block-textarea:focus { border-color: #3b5bdb; background: #fff; }

  .block-bottom { display: flex; flex-direction: column; min-height: 200px; }

  .tab-bar { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 10px; }
  .tab-btn {
    padding: 7px 14px; border: none; border-radius: 20px; background: #e9ecef;
    color: #6b7280; font-size: 13px; font-weight: 600; cursor: pointer;
    font-family: inherit; transition: background 0.15s, color 0.15s;
  }
  .tab-btn:hover { background: #dee2e6; color: #374151; }
  .tab-btn--active { background: #1a1a2e; color: #fff; }

  .tab-divider { height: 1.5px; background: #e5e7eb; margin-bottom: 14px; border-radius: 2px; }
  .tab-content { flex: 1; overflow-x: auto; }

  .tab-textarea {
    width: 100%; min-height: 120px; border: 1.5px solid #e5e7eb; border-radius: 8px;
    padding: 10px 12px; font-size: 13px; font-family: inherit; resize: vertical;
    background: #fafafa; outline: none; transition: border-color 0.15s; box-sizing: border-box;
  }
  .tab-textarea:focus { border-color: #3b5bdb; background: #fff; }

  .tab-placeholder {
    display: flex; align-items: center; justify-content: center; min-height: 120px;
    color: #9ca3af; font-size: 14px; border: 1.5px dashed #e5e7eb; border-radius: 8px;
  }
  .tab-placeholder span { font-weight: 700; color: #6b7280; margin-right: 4px; }

  /* ── 상담내역 탭 테이블 스타일 ── */
  .ch-wrap {
    overflow-x: auto; border-radius: 8px; border: 1.5px solid #e5e7eb;
  }
  .ch-table {
    width: 100%; border-collapse: collapse; font-size: 12.5px;
    font-family: 'Pretendard','Apple SD Gothic Neo','Noto Sans KR',sans-serif;
  }
  .ch-table thead tr {
    background: #1a1a2e; color: #fff;
  }
  .ch-table th {
    padding: 9px 10px; text-align: center; font-weight: 600;
    font-size: 12px; white-space: nowrap; border-right: 1px solid rgba(255,255,255,0.1);
  }
  .ch-table th:last-child { border-right: none; }
  .ch-table tbody tr {
    border-bottom: 1px solid #f0f0f0; transition: background 0.12s;
  }
  .ch-table tbody tr:last-child { border-bottom: none; }
  .ch-table tbody tr:hover { background: #f8f9ff; }
  .ch-table td {
    padding: 8px 10px; text-align: center; color: #374151;
    border-right: 1px solid #f0f0f0; vertical-align: top;
  }
  .ch-table td:last-child { border-right: none; }
  .ch-content {
    text-align: left !important; max-width: 200px;
    white-space: pre-wrap; line-height: 1.45; word-break: break-all;
  }
  .ch-badge {
    display: inline-block; background: #f0f4ff; color: #3b5bdb;
    border-radius: 5px; padding: 2px 7px; font-size: 11px; font-weight: 600;
  }
  .ch-empty {
    display: flex; align-items: center; justify-content: center;
    min-height: 120px; color: #9ca3af; font-size: 14px;
    border: 1.5px dashed #e5e7eb; border-radius: 8px;
  }
`;