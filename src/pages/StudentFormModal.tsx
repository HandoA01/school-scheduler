import { useState, useEffect } from "react";
import { X, Save } from "lucide-react";
import { collection, addDoc, doc, updateDoc } from "firebase/firestore";
import { auth, db } from "../firebase";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface StudentFormData {
  id?: string;
  name: string;
  grade: number | null;
  class: number | null;
  number: number | null;
  gender: "남" | "여" | null;
  birthDate: string;
  guardianType: string;
  familyType: string;
  riskLevel: string;
  guardianPhone: string;
  studentPhone: string;
  address: string;
  householdQualification: string;
  caseManagement: boolean;
  contact: string;
  memo: string;
  strengths: string;
  difficulties: string;
  scholarships: string;
  opinion: string;
}

interface Props {
  mode: "create" | "edit";
  initialData?: StudentFormData;
  onClose: () => void;
  onSaved: () => void;
}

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

const EMPTY_FORM: StudentFormData = {
  name: "", grade: null, class: null, number: null, gender: null,
  birthDate: "", guardianType: "", familyType: "", riskLevel: "",
  guardianPhone: "", studentPhone: "", address: "", householdQualification: "",
  caseManagement: false, contact: "", memo: "", strengths: "",
  difficulties: "", scholarships: "", opinion: "",
};

const BOTTOM_TABS = ["소견 및 의견", "상담내역", "과정기록", "프로그램", "가족관계", "가정상황", "가정방문", "진급정보"] as const;
type BottomTab = (typeof BOTTOM_TABS)[number];

// ─── Component ────────────────────────────────────────────────────────────────

export default function StudentFormModal({ mode, initialData, onClose, onSaved }: Props) {
  const [form, setForm] = useState<StudentFormData>(initialData ?? EMPTY_FORM);
  const [activeTab, setActiveTab] = useState<BottomTab>("소견 및 의견");
  const [saving, setSaving] = useState(false);

  useEffect(() => { setForm(initialData ?? EMPTY_FORM); }, [initialData]);

  const set = <K extends keyof StudentFormData>(key: K, value: StudentFormData[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSave = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setSaving(true);
    try {
      const payload = { ...form, contact: form.guardianPhone };
      delete (payload as any).id;
      if (mode === "edit" && form.id) {
        await updateDoc(doc(db, "users", uid, "students", form.id), payload);
      } else {
        await addDoc(collection(db, "users", uid, "students"), payload);
      }
      onSaved();
      onClose();
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  const handleBackdrop = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) onClose();
  };

  return (
    <div className="modal-backdrop" onClick={handleBackdrop}>
      <div className="modal-container">

        {/* Header */}
        <div className="modal-header">
          <span className="modal-title">{mode === "create" ? "신규입력" : "수정"}</span>
          <div className="modal-header-actions">
            <button className="btn-save" onClick={handleSave} disabled={saving}>
              <Save size={15} />{saving ? "저장 중..." : "저장"}
            </button>
            <button className="btn-close" onClick={onClose}>
              <X size={15} />닫기
            </button>
          </div>
        </div>

        <div className="modal-body">

          {/* Top blocks */}
          <div className="top-blocks">

            {/* 기본정보 */}
            <div className="block block-left">
              <h3 className="block-title">기본정보</h3>

              <div className="field-row">
                <label className="field-label">학년</label>
                <select className="field-select" value={form.grade ?? ""} onChange={(e) => set("grade", e.target.value ? Number(e.target.value) : null)}>
                  <option value="" />{[1,2,3].map(n => <option key={n} value={n}>{n}</option>)}
                </select>
                <label className="field-label">반</label>
                <select className="field-select" value={form.class ?? ""} onChange={(e) => set("class", e.target.value ? Number(e.target.value) : null)}>
                  <option value="" />{Array.from({length:12},(_,i)=>i+1).map(n => <option key={n} value={n}>{n}</option>)}
                </select>
                <label className="field-label">이름</label>
                <input className="field-input" type="text" value={form.name} onChange={(e) => set("name", e.target.value)} />
              </div>

              <div className="field-row">
                <label className="field-label">생년월일</label>
                <input className="field-input field-input--date" type="text" placeholder="0000-00-00" value={form.birthDate} onChange={(e) => set("birthDate", formatBirthDate(e.target.value))} />
                <label className="field-label">보호유형</label>
                <select className="field-select field-select--wide" value={form.guardianType} onChange={(e) => set("guardianType", e.target.value)}>
                  <option value="" /><option>교육급여수급자</option><option>차상위계층</option><option>한부모가정</option><option>일반</option>
                </select>
              </div>

              <div className="field-row">
                <label className="field-label">가정형태</label>
                <select className="field-select field-select--wide" value={form.familyType} onChange={(e) => set("familyType", e.target.value)}>
                  <option value="" /><option>양부모</option><option>한부모(부)</option><option>한부모(모)</option><option>조손</option><option>기타</option>
                </select>
                <label className="field-label">성별</label>
                <select className="field-select" value={form.gender ?? ""} onChange={(e) => set("gender", (e.target.value as "남"|"여") || null)}>
                  <option value="" /><option>남</option><option>여</option>
                </select>
              </div>

              <div className="field-row">
                <label className="field-label">위험도</label>
                <select className="field-select field-select--wide" value={form.riskLevel} onChange={(e) => set("riskLevel", e.target.value)}>
                  <option value="" /><option>낮음</option><option>보통</option><option>높음</option><option>매우높음</option>
                </select>
              </div>

              <div className="field-group-title">전화번호</div>
              <div className="field-row">
                <label className="field-label">보호자</label>
                <input className="field-input field-input--phone" type="text" placeholder="010-0000-0000" value={form.guardianPhone} onChange={(e) => set("guardianPhone", formatPhone(e.target.value))} />
                <label className="field-label">학생</label>
                <input className="field-input field-input--phone" type="text" placeholder="010-0000-0000" value={form.studentPhone} onChange={(e) => set("studentPhone", formatPhone(e.target.value))} />
              </div>

              <div className="field-row">
                <label className="field-label">주소</label>
                <input className="field-input field-input--full" type="text" value={form.address} onChange={(e) => set("address", e.target.value)} />
              </div>
            </div>

            {/* 우측 3블록 */}
            <div className="block-right">
              <div className="block block-right-item">
                <h3 className="block-title">강점과 자원</h3>
                <textarea className="block-textarea" placeholder="입력하세요" value={form.strengths} onChange={(e) => set("strengths", e.target.value)} />
              </div>
              <div className="block block-right-item">
                <h3 className="block-title">함께 해결해야 할 어려움</h3>
                <textarea className="block-textarea" placeholder="입력하세요" value={form.difficulties} onChange={(e) => set("difficulties", e.target.value)} />
              </div>
              <div className="block block-right-item">
                <h3 className="block-title">장학금 및 입상내역</h3>
                <textarea className="block-textarea" placeholder="입력하세요" value={form.scholarships} onChange={(e) => set("scholarships", e.target.value)} />
              </div>
            </div>
          </div>

          {/* Bottom tab block */}
          <div className="block block-bottom">
            <div className="tab-bar">
              {BOTTOM_TABS.map(tab => (
                <button key={tab} className={`tab-btn ${activeTab === tab ? "tab-btn--active" : ""}`} onClick={() => setActiveTab(tab)}>{tab}</button>
              ))}
            </div>
            <div className="tab-divider" />
            <div className="tab-content">
              {activeTab === "소견 및 의견" ? (
                <textarea className="tab-textarea" placeholder="소견 및 의견을 입력하세요" value={form.opinion} onChange={(e) => set("opinion", e.target.value)} />
              ) : (
                <div className="tab-placeholder"><span>{activeTab}</span> 기능은 준비 중입니다.</div>
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}