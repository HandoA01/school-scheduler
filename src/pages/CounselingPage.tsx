import { useState, useEffect } from "react";
import { Search, Printer, Plus, ChevronLeft, ChevronRight, X, Save, LayoutGrid, List } from "lucide-react";
import {
  collection, onSnapshot, addDoc, updateDoc, doc, serverTimestamp,
  query as firestoreQuery, orderBy
} from "firebase/firestore";
import { auth, db } from "../firebase";

interface DateRange {
  start: string | null;
  end: string | null;
}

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

interface CounselingFormData {
  grade: string;
  classNum: string;
  number: string;
  gender: string;
  name: string;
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

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const COUNSELING_TYPES = ["학습", "진로", "교우관계", "가정", "심리/정서", "건강", "기타"];
const COUNSELING_TARGETS = ["학생", "학부모", "교사", "기타"];
const COUNSELING_DURATIONS = ["10분 미만", "10~30분", "30~60분", "60분 이상"];
const RELATED_RELATIONS = ["부", "모", "조부", "조모", "형제", "자매", "기타"];
const METHOD_TYPES = ["대면", "전화", "가정방문", "복지실", "기타"];
const GRADES = ["1", "2", "3"];
const CLASSES = Array.from({ length: 10 }, (_, i) => String(i + 1));
const NUMBERS = Array.from({ length: 40 }, (_, i) => String(i + 1));

const EMPTY_FORM: CounselingFormData = {
  grade: "", classNum: "", number: "", gender: "", name: "",
  date: "", counselingType: "", counselingTarget: "", counselingDuration: "",
  relatedPersonRelation: "", relatedPersonEtc: "",
  methodType: "", companion: "", content: "", note: "",
};

// ─── Calendar Modal ───────────────────────────────────────────────────────────

function CalendarModal({ dateRange, onChange, onClose }: {
  dateRange: DateRange;
  onChange: (range: DateRange) => void;
  onClose: () => void;
}) {
  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());

  const getDaysInMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
  const getFirstDay = (y: number, m: number) => new Date(y, m, 1).getDay();
  const prevMonth = () => { if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); } else setViewMonth(m => m - 1); };
  const nextMonth = () => { if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); } else setViewMonth(m => m + 1); };
  const toStr = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

  const handleClick = (day: number) => {
    const s = toStr(viewYear, viewMonth, day);
    if (!dateRange.start || (dateRange.start && dateRange.end)) onChange({ start: s, end: null });
    else if (s < dateRange.start) onChange({ start: s, end: dateRange.start });
    else onChange({ start: dateRange.start, end: s });
  };

  const isStart = (d: number) => toStr(viewYear, viewMonth, d) === dateRange.start;
  const isEnd = (d: number) => toStr(viewYear, viewMonth, d) === dateRange.end;
  const isInRange = (d: number) => {
    if (!dateRange.start || !dateRange.end) return false;
    const s = toStr(viewYear, viewMonth, d);
    return s > dateRange.start && s < dateRange.end;
  };
  const isToday = (d: number) => viewYear === today.getFullYear() && viewMonth === today.getMonth() && d === today.getDate();
  const cells: (number | null)[] = [...Array(getFirstDay(viewYear, viewMonth)).fill(null), ...Array.from({ length: getDaysInMonth(viewYear, viewMonth) }, (_, i) => i + 1)];
  const MONTHS_KR = ["1월","2월","3월","4월","5월","6월","7월","8월","9월","10월","11월","12월"];

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 100 }} onClick={onClose}>
      <div style={{ position: "absolute", top: 130, left: 270, background: "#fff", borderRadius: 16, boxShadow: "0 8px 32px rgba(0,0,0,0.15)", padding: "16px", width: 320, fontFamily: "'Pretendard', 'Noto Sans KR', sans-serif" }} onClick={e => e.stopPropagation()}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
          <button onClick={prevMonth} style={{ background: "#f3f4f6", border: "none", borderRadius: 8, width: 32, height: 32, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><ChevronLeft size={16} /></button>
          <span style={{ fontWeight: 700, fontSize: 15, color: "#1a1a2e" }}>{viewYear}년 {MONTHS_KR[viewMonth]}</span>
          <button onClick={nextMonth} style={{ background: "#f3f4f6", border: "none", borderRadius: 8, width: 32, height: 32, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><ChevronRight size={16} /></button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", marginBottom: 4 }}>
          {WEEKDAYS.map((d, i) => <div key={d} style={{ textAlign: "center", fontSize: 12, fontWeight: 600, padding: "4px 0", color: i === 0 ? "#ef4444" : i === 6 ? "#3b82f6" : "#9ca3af" }}>{d}</div>)}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2 }}>
          {cells.map((day, idx) => {
            if (!day) return <div key={`e-${idx}`} />;
            const start = isStart(day), end = isEnd(day), inRange = isInRange(day), td = isToday(day);
            return (
              <div key={day} onClick={() => handleClick(day)} style={{ height: 36, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, cursor: "pointer", borderRadius: "50%", background: start || end ? "#1a1a2e" : inRange ? "#e8eaf6" : "transparent", color: start || end ? "#fff" : td ? "#ef4444" : "#1a1a2e", fontWeight: start || end || td ? 700 : 400, position: "relative", userSelect: "none" }}>
                {day}
                {td && !start && !end && <span style={{ position: "absolute", bottom: 2, left: "50%", transform: "translateX(-50%)", width: 4, height: 4, borderRadius: "50%", background: "#ef4444" }} />}
              </div>
            );
          })}
        </div>
        {(dateRange.start || dateRange.end) && (
          <div style={{ textAlign: "center", marginTop: 10, paddingTop: 10, borderTop: "1px solid #f0f0f0" }}>
            <span style={{ color: "#6b7280", fontSize: 12 }}>{dateRange.start ?? "—"} ~ {dateRange.end ?? "—"}</span>
          </div>
        )}
        <button onClick={onClose} disabled={!dateRange.start || !dateRange.end} style={{ width: "100%", marginTop: 10, padding: "10px", background: dateRange.start && dateRange.end ? "#1a1a2e" : "#d1d5db", color: "#fff", border: "none", borderRadius: 10, fontWeight: 700, fontSize: 14, cursor: dateRange.start && dateRange.end ? "pointer" : "not-allowed", fontFamily: "inherit" }}>확인</button>
      </div>
    </div>
  );
}

// ─── Form Body ────────────────────────────────────────────────────────────────

function CounselingFormBody({ form, set }: {
  form: CounselingFormData;
  set: (key: keyof CounselingFormData) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void;
}) {
  return (
    <div className="c-block">
      <h3 className="c-block-title">기본정보</h3>
      <div className="c-field-row">
        <label className="c-label">학년</label>
        <select className="c-select" style={{ width: 60 }} value={form.grade} onChange={set("grade")}>
          <option value="" />{GRADES.map(g => <option key={g}>{g}</option>)}
        </select>
        <label className="c-label">반</label>
        <select className="c-select" style={{ width: 60 }} value={form.classNum} onChange={set("classNum")}>
          <option value="" />{CLASSES.map(c => <option key={c}>{c}</option>)}
        </select>
        <label className="c-label">번호</label>
        <select className="c-select" style={{ width: 60 }} value={form.number} onChange={set("number")}>
          <option value="" />{NUMBERS.map(n => <option key={n}>{n}</option>)}
        </select>
        <label className="c-label">성별</label>
        <select className="c-select" style={{ width: 60 }} value={form.gender} onChange={set("gender")}>
          <option value="" /><option>남</option><option>여</option>
        </select>
        <label className="c-label">이름</label>
        <input className="c-input c-input--flex" value={form.name} onChange={set("name")} placeholder="학생 이름" />
      </div>

      <div className="c-field-row">
        <label className="c-label">일자</label>
        <input type="date" className="c-input" style={{ flex: 1 }} value={form.date} onChange={set("date")} />
        <label className="c-label">상담유형</label>
        <select className="c-select" style={{ flex: 1 }} value={form.counselingType} onChange={set("counselingType")}>
          <option value="" />{COUNSELING_TYPES.map(t => <option key={t}>{t}</option>)}
        </select>
      </div>

      <div className="c-field-row">
        <label className="c-label">상담대상</label>
        <select className="c-select" style={{ flex: 1 }} value={form.counselingTarget} onChange={set("counselingTarget")}>
          <option value="" />{COUNSELING_TARGETS.map(t => <option key={t}>{t}</option>)}
        </select>
        <label className="c-label">상담시간</label>
        <select className="c-select" style={{ flex: 1 }} value={form.counselingDuration} onChange={set("counselingDuration")}>
          <option value="" />{COUNSELING_DURATIONS.map(d => <option key={d}>{d}</option>)}
        </select>
      </div>

      <h3 className="c-block-title" style={{ marginTop: 6 }}>관련 피상담자</h3>
      <div className="c-field-row">
        <label className="c-label">관계</label>
        <select className="c-select" style={{ flex: 1 }} value={form.relatedPersonRelation} onChange={set("relatedPersonRelation")}>
          <option value="" />{RELATED_RELATIONS.map(r => <option key={r}>{r}</option>)}
        </select>
        <label className="c-label">기타 관계자</label>
        <input className="c-input c-input--flex2" value={form.relatedPersonEtc} onChange={set("relatedPersonEtc")} placeholder="예: 첫째누나, 담임선생님 등" />
      </div>

      <div className="c-field-row">
        <label className="c-label">방법구분</label>
        <select className="c-select" style={{ flex: 1 }} value={form.methodType} onChange={set("methodType")}>
          <option value="" />{METHOD_TYPES.map(m => <option key={m}>{m}</option>)}
        </select>
        <label className="c-label">동행자</label>
        <input className="c-input c-input--flex2" value={form.companion} onChange={set("companion")} placeholder="동행자 이름 또는 수" />
      </div>

      <div className="c-field-row c-field-row--top">
        <label className="c-label" style={{ paddingTop: 8 }}>상담내역</label>
        <textarea className="c-textarea" value={form.content} onChange={set("content")} placeholder="상담 내용을 입력하세요" rows={5} />
      </div>

      <div className="c-field-row c-field-row--top">
        <label className="c-label" style={{ paddingTop: 8 }}>비고</label>
        <textarea className="c-textarea" value={form.note} onChange={set("note")} placeholder="비고 사항을 입력하세요" rows={2} />
      </div>
    </div>
  );
}

// ─── 상담 입력 모달 ───────────────────────────────────────────────────────────

function CounselingInputModal({ onClose, onSave }: {
  onClose: () => void;
  onSave: (d: CounselingFormData) => Promise<void>;
}) {
  const [form, setForm] = useState<CounselingFormData>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const set = (key: keyof CounselingFormData) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm(f => ({ ...f, [key]: e.target.value }));

  const handleSave = async () => {
    if (!form.name || !form.date) { alert("이름과 일자는 필수 입력 항목입니다."); return; }
    setSaving(true);
    try { await onSave(form); onClose(); }
    catch (e) { console.error(e); alert("저장 중 오류가 발생했습니다."); }
    finally { setSaving(false); }
  };

  return (
    <div className="c-backdrop" onClick={onClose}>
      <div className="c-modal" onClick={e => e.stopPropagation()}>
        <div className="c-modal-header">
          <span className="c-modal-title">상담기록 입력</span>
          <div className="c-modal-actions">
            <button className="c-btn-save" onClick={handleSave} disabled={saving}>
              <Save size={15} />{saving ? "저장 중..." : "저장"}
            </button>
            <button className="c-btn-close" onClick={onClose}>
              <X size={15} />닫기
            </button>
          </div>
        </div>
        <div className="c-modal-body">
          <CounselingFormBody form={form} set={set} />
        </div>
      </div>
    </div>
  );
}

// ─── 상담 수정 모달 ───────────────────────────────────────────────────────────

function CounselingEditModal({ record, onClose, onSave }: {
  record: CounselingRecord;
  onClose: () => void;
  onSave: (id: string, d: CounselingFormData) => Promise<void>;
}) {
  const [form, setForm] = useState<CounselingFormData>({
    grade: record.grade, classNum: record.classNum,
    number: record.number, gender: record.gender,
    name: record.studentName,
    date: record.date, counselingType: record.counselingType,
    counselingTarget: record.counselingTarget, counselingDuration: record.counselingDuration,
    relatedPersonRelation: record.relatedPersonRelation,
    relatedPersonEtc: record.relatedPersonEtc,
    methodType: record.methodType,
    companion: record.companion,
    content: record.content,
    note: record.note,
  });
  const [saving, setSaving] = useState(false);

  const set = (key: keyof CounselingFormData) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm(f => ({ ...f, [key]: e.target.value }));

  const handleSave = async () => {
    if (!form.name || !form.date) { alert("이름과 일자는 필수 입력 항목입니다."); return; }
    setSaving(true);
    try { await onSave(record.id, form); onClose(); }
    catch (e) { console.error(e); alert("저장 중 오류가 발생했습니다."); }
    finally { setSaving(false); }
  };

  return (
    <div className="c-backdrop" onClick={onClose}>
      <div className="c-modal" onClick={e => e.stopPropagation()}>
        <div className="c-modal-header">
          <span className="c-modal-title">상담기록 수정</span>
          <div className="c-modal-actions">
            <button className="c-btn-save" onClick={handleSave} disabled={saving}>
              <Save size={15} />{saving ? "저장 중..." : "저장"}
            </button>
            <button className="c-btn-close" onClick={onClose}>
              <X size={15} />닫기
            </button>
          </div>
        </div>
        <div className="c-modal-body">
          <CounselingFormBody form={form} set={set} />
        </div>
      </div>
    </div>
  );
}

// ─── 카드형 뷰 ────────────────────────────────────────────────────────────────

function CounselingCard({ record, onClick }: { record: CounselingRecord; onClick: () => void }) {
  return (
    <article className="cc-card" onClick={onClick}>
      <div className="cc-top">
        <div className="cc-avatar">
          <span className="cc-avatar-letter">{record.studentName[0]}</span>
        </div>
        <div className="cc-info">
          <div className="cc-name">{record.studentName}</div>
          <dl className="cc-meta">
            {[["학년", record.grade], ["반", record.classNum], ["번호", record.number], ["성별", record.gender]].map(([label, val]) => (
              <div key={String(label)} className="cc-meta-item">
                <dt>{label}</dt>
                <dd>{val || "N"}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <div className="cc-divider" />

      <div className="cc-body">
        <div className="cc-row">
          <span className="cc-key">날짜</span>
          <span className="cc-val">{record.date}</span>
          {record.counselingType && <span className="cc-badge">{record.counselingType}</span>}
        </div>

        {(record.counselingTarget || record.counselingDuration) && (
          <div className="cc-row">
            {record.counselingTarget && <><span className="cc-key">대상</span><span className="cc-val">{record.counselingTarget}</span></>}
            {record.counselingDuration && <><span className="cc-key" style={{ marginLeft: 12 }}>시간</span><span className="cc-val">{record.counselingDuration}</span></>}
          </div>
        )}

        {(record.relatedPersonRelation || record.relatedPersonEtc) && (
          <div className="cc-row">
            {record.relatedPersonRelation && <><span className="cc-key">관계</span><span className="cc-val">{record.relatedPersonRelation}</span></>}
            {record.relatedPersonEtc && <><span className="cc-key" style={{ marginLeft: 12 }}>기타</span><span className="cc-val">{record.relatedPersonEtc}</span></>}
          </div>
        )}

        {(record.methodType || record.companion) && (
          <div className="cc-row">
            {record.methodType && <><span className="cc-key">방법</span><span className="cc-val">{record.methodType}</span></>}
            {record.companion && <><span className="cc-key" style={{ marginLeft: 12 }}>동행자</span><span className="cc-val">{record.companion}</span></>}
          </div>
        )}

        <div className="cc-row cc-row--top">
          <span className="cc-key">상담내역</span>
          <div className="cc-textarea-box cc-textarea-box--tall">{record.content || "내용 없음"}</div>
        </div>

        <div className="cc-row cc-row--top">
          <span className="cc-key">비고</span>
          <div className="cc-textarea-box">{record.note || "내용 없음"}</div>
        </div>
      </div>
    </article>
  );
}

// ─── 목록형 뷰 ────────────────────────────────────────────────────────────────

function CounselingTable({ records, onRowClick }: { records: CounselingRecord[]; onRowClick: (r: CounselingRecord) => void }) {
  return (
    <div className="ct-wrap">
      <table className="ct-table">
        <thead>
          <tr>
            <th>날짜</th>
            <th>학년</th>
            <th>반</th>
            <th>번호</th>
            <th>성별</th>
            <th>이름</th>
            <th>상담유형</th>
            <th>상담대상</th>
            <th>상담시간</th>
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
            <tr key={r.id} onClick={() => onRowClick(r)} className="ct-row">
              <td style={{ whiteSpace: "nowrap" }}>{r.date}</td>
              <td>{r.grade || "—"}</td>
              <td>{r.classNum || "—"}</td>
              <td>{r.number || "—"}</td>
              <td>{r.gender || "—"}</td>
              <td style={{ fontWeight: 600 }}>{r.studentName}</td>
              <td>{r.counselingType ? <span className="ct-badge">{r.counselingType}</span> : "—"}</td>
              <td>{r.counselingTarget || "—"}</td>
              <td style={{ whiteSpace: "nowrap" }}>{r.counselingDuration || "—"}</td>
              <td>{r.relatedPersonRelation || "—"}</td>
              <td>{r.relatedPersonEtc || "—"}</td>
              <td>{r.methodType || "—"}</td>
              <td>{r.companion || "—"}</td>
              <td className="ct-content">{r.content || "—"}</td>
              <td className="ct-content">{r.note || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── 메인 페이지 ──────────────────────────────────────────────────────────────

export default function CounselingPage() {
  const [records, setRecords] = useState<CounselingRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [dateRange, setDateRange] = useState<DateRange>({ start: null, end: null });
  const [showCalendar, setShowCalendar] = useState(false);
  const [showInputModal, setShowInputModal] = useState(false);
  const [editRecord, setEditRecord] = useState<CounselingRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"card" | "list">("card");

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) { setLoading(false); return; }
    const ref = collection(db, "users", uid, "counseling");
    const q = firestoreQuery(ref, orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data: CounselingRecord[] = snapshot.docs.map(d => ({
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
      setRecords(data);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleSave = async (formData: CounselingFormData) => {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error("로그인 정보를 찾을 수 없습니다.");
    await addDoc(collection(db, "users", uid, "counseling"), {
      name: formData.name, grade: formData.grade, classNum: formData.classNum,
      number: formData.number, gender: formData.gender,
      date: formData.date, counselingType: formData.counselingType,
      counselingTarget: formData.counselingTarget, counselingDuration: formData.counselingDuration,
      relatedPersonRelation: formData.relatedPersonRelation, relatedPersonEtc: formData.relatedPersonEtc,
      methodType: formData.methodType, companion: formData.companion,
      content: formData.content, note: formData.note,
      createdAt: serverTimestamp(),
    });
  };

  const handleEdit = async (id: string, formData: CounselingFormData) => {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error("로그인 정보를 찾을 수 없습니다.");
    await updateDoc(doc(db, "users", uid, "counseling", id), {
      name: formData.name, grade: formData.grade, classNum: formData.classNum,
      number: formData.number, gender: formData.gender,
      date: formData.date, counselingType: formData.counselingType,
      counselingTarget: formData.counselingTarget, counselingDuration: formData.counselingDuration,
      relatedPersonRelation: formData.relatedPersonRelation, relatedPersonEtc: formData.relatedPersonEtc,
      methodType: formData.methodType, companion: formData.companion,
      content: formData.content, note: formData.note,
    });
  };

  const filtered = records.filter(r => {
    if (!r.studentName.includes(searchQuery)) return false;
    if (dateRange.start && dateRange.end) return r.date >= dateRange.start && r.date <= dateRange.end;
    return true;
  });

  const dayLabel = dateRange.start && dateRange.end
    ? `Day | ${dateRange.start} ~ ${dateRange.end}` : "Day";

  return (
    <>
      <style>{PAGE_CSS}</style>
      <div className="cp-root">
        <header className="cp-header">
          <div className="cp-title-block">
            <h1 className="cp-title">상담 상세 정보</h1>
            <div className="cp-divider" />
          </div>
          <div className="cp-controls">
            <button className={`cp-day-btn${showCalendar ? " active" : ""}`} onClick={() => setShowCalendar(v => !v)}>{dayLabel}</button>
            {dateRange.start && dateRange.end && (
              <button className="cp-reset-btn" onClick={() => setDateRange({ start: null, end: null })}>초기화</button>
            )}
            <div className="cp-search-wrap">
              <Search size={15} className="cp-search-icon" />
              <input className="cp-search-input" type="text" placeholder="이름 검색" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
            </div>

            <div className="cp-view-toggle">
              <button className={`cp-toggle-btn${viewMode === "card" ? " active" : ""}`} onClick={() => setViewMode("card")}>
                <LayoutGrid size={15} />카드형
              </button>
              <button className={`cp-toggle-btn${viewMode === "list" ? " active" : ""}`} onClick={() => setViewMode("list")}>
                <List size={15} />목록형
              </button>
            </div>

            <div style={{ flex: 1 }} />

            <button className="cp-action-btn" onClick={() => setShowInputModal(true)}>
              <Plus size={16} />상담입력
            </button>
            <button className="cp-action-btn">
              <Printer size={16} />프린터
            </button>
          </div>
        </header>

        {showCalendar && <CalendarModal dateRange={dateRange} onChange={setDateRange} onClose={() => setShowCalendar(false)} />}
        {showInputModal && <CounselingInputModal onClose={() => setShowInputModal(false)} onSave={handleSave} />}
        {editRecord && <CounselingEditModal record={editRecord} onClose={() => setEditRecord(null)} onSave={handleEdit} />}

        <main className="cp-main">
          {loading ? (
            <p className="cp-empty">불러오는 중...</p>
          ) : filtered.length === 0 ? (
            <p className="cp-empty">
              {dateRange.start && dateRange.end
                ? `${dateRange.start} ~ ${dateRange.end} 기간의 상담 기록이 없습니다.`
                : "상담 기록이 없습니다."}
            </p>
          ) : viewMode === "card" ? (
            <div className="cp-grid">
              {filtered.map(r => <CounselingCard key={r.id} record={r} onClick={() => setEditRecord(r)} />)}
            </div>
          ) : (
            <CounselingTable records={filtered} onRowClick={r => setEditRecord(r)} />
          )}
        </main>
      </div>
    </>
  );
}

// ─── 스타일 ───────────────────────────────────────────────────────────────────

const PAGE_CSS = `
  .cp-root { display: flex; flex-direction: column; height: 100%; background: #f4f5f7; font-family: 'Pretendard', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif; color: #1a1a2e; padding: 28px 32px; box-sizing: border-box; gap: 20px; position: relative; }
  .cp-header { display: flex; flex-direction: column; gap: 14px; }
  .cp-title-block { display: flex; flex-direction: column; gap: 8px; }
  .cp-title { font-size: 22px; font-weight: 700; margin: 0; letter-spacing: -0.3px; }
  .cp-divider { height: 1.5px; background: #d1d5db; border-radius: 2px; }
  .cp-controls { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .cp-main { flex: 1; overflow-y: auto; }

  .cp-day-btn { padding: 10px 18px; background: #1a1a2e; color: #fff; border: none; border-radius: 10px; font-size: 14px; font-weight: 700; cursor: pointer; font-family: inherit; white-space: nowrap; flex-shrink: 0; }
  .cp-day-btn:hover, .cp-day-btn.active { background: #2d3561; }
  .cp-reset-btn { padding: 8px 12px; background: #f3f4f6; color: #6b7280; border: 1.5px solid #e5e7eb; border-radius: 8px; font-size: 12px; font-weight: 600; cursor: pointer; font-family: inherit; white-space: nowrap; }
  .cp-search-wrap { position: relative; flex: 0 0 220px; }
  .cp-search-icon { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: #9ca3af; pointer-events: none; }
  .cp-search-input { width: 100%; padding: 9px 12px 9px 36px; border: 1.5px solid #e5e7eb; border-radius: 10px; font-size: 14px; background: #fff; outline: none; box-sizing: border-box; font-family: inherit; }
  .cp-search-input:focus { border-color: #1a1a2e; }

  .cp-view-toggle { display: flex; border: 1.5px solid #e5e7eb; border-radius: 10px; overflow: hidden; background: #fff; flex-shrink: 0; }
  .cp-toggle-btn { display: flex; align-items: center; gap: 5px; padding: 8px 14px; border: none; background: transparent; color: #6b7280; font-size: 13px; font-weight: 600; cursor: pointer; font-family: inherit; transition: background 0.15s, color 0.15s; white-space: nowrap; }
  .cp-toggle-btn:first-child { border-right: 1.5px solid #e5e7eb; }
  .cp-toggle-btn.active { background: #1a1a2e; color: #fff; }

  .cp-action-btn { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 10px 14px; background: #1a1a2e; color: #fff; border: none; border-radius: 10px; font-size: 12px; font-weight: 600; cursor: pointer; font-family: inherit; min-width: 60px; transition: background 0.15s; }
  .cp-action-btn:hover { background: #2d3561; }

  .cp-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; padding-bottom: 8px; }
  @media (max-width: 1100px) { .cp-grid { grid-template-columns: repeat(2, 1fr); } }
  @media (max-width: 700px) { .cp-grid { grid-template-columns: 1fr; } }
  .cp-empty { text-align: center; color: #9ca3af; padding: 48px 0; font-size: 15px; }

  /* ── 카드 ── */
  .cc-card { background: #fff; border-radius: 14px; box-shadow: 0 1px 3px rgba(0,0,0,0.07); display: flex; flex-direction: column; cursor: pointer; transition: box-shadow 0.2s, transform 0.15s; }
  .cc-card:hover { box-shadow: 0 4px 16px rgba(0,0,0,0.12); transform: translateY(-2px); }
  .cc-top { display: flex; gap: 14px; padding: 16px 16px 14px; align-items: flex-start; }
  .cc-avatar { width: 80px; height: 100px; border-radius: 8px; background: #e8ecf4; flex-shrink: 0; display: flex; align-items: center; justify-content: center; }
  .cc-avatar-letter { font-size: 28px; font-weight: 700; color: #9ba8c4; }
  .cc-info { flex: 1; min-width: 0; }
  .cc-name { font-size: 17px; font-weight: 700; margin-bottom: 10px; letter-spacing: -0.2px; }
  .cc-meta { display: grid; grid-template-columns: 1fr 1fr; gap: 5px 12px; margin: 0; }
  .cc-meta-item { display: flex; gap: 4px; font-size: 13px; }
  .cc-meta-item dt { color: #6b7280; }
  .cc-meta-item dd { margin: 0; font-weight: 600; color: #111827; }
  .cc-divider { height: 1px; background: #f0f0f0; margin: 0 16px; }
  .cc-body { padding: 12px 16px 14px; display: flex; flex-direction: column; gap: 7px; }
  .cc-row { display: flex; align-items: center; gap: 6px; font-size: 12.5px; }
  .cc-row--top { align-items: flex-start; }
  .cc-key { color: #6b7280; white-space: nowrap; min-width: 42px; }
  .cc-val { color: #111827; font-weight: 500; }
  .cc-badge { margin-left: auto; background: #f0f4ff; color: #3b5bdb; border-radius: 6px; padding: 2px 8px; font-size: 11px; font-weight: 600; }
  .cc-textarea-box { flex: 1; border: 1.5px solid #e5e7eb; border-radius: 8px; padding: 7px 10px; font-size: 12.5px; color: #374151; background: #fafafa; white-space: pre-wrap; line-height: 1.5; min-height: 36px; }
  .cc-textarea-box--tall { min-height: 54px; }

  /* ── 목록형 테이블 ── */
  .ct-wrap { overflow-x: auto; border-radius: 12px; border: 1.5px solid #e5e7eb; background: #fff; }
  .ct-table { width: 100%; border-collapse: collapse; font-size: 13px; font-family: 'Pretendard', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif; }
  .ct-table thead tr { background: #1a1a2e; color: #fff; }
  .ct-table th { padding: 11px 12px; text-align: center; font-weight: 600; font-size: 12.5px; white-space: nowrap; border-right: 1px solid rgba(255,255,255,0.08); }
  .ct-table th:last-child { border-right: none; }
  .ct-row { border-bottom: 1px solid #f0f0f0; cursor: pointer; transition: background 0.12s; }
  .ct-row:last-child { border-bottom: none; }
  .ct-row:hover { background: #f8f9ff; }
  .ct-table td { padding: 9px 12px; text-align: center; color: #374151; border-right: 1px solid #f0f0f0; vertical-align: top; }
  .ct-table td:last-child { border-right: none; }
  .ct-content { text-align: left !important; max-width: 220px; white-space: pre-wrap; line-height: 1.45; word-break: break-all; }
  .ct-badge { display: inline-block; background: #f0f4ff; color: #3b5bdb; border-radius: 5px; padding: 2px 7px; font-size: 11px; font-weight: 600; }

  /* ── 팝업 모달 (StudentFormModal과 동일한 스타일) ── */
  .c-backdrop {
    position: fixed; inset: 0; background: rgba(0,0,0,0.45);
    z-index: 1000; display: flex; align-items: center; justify-content: center;
    padding: 24px; backdrop-filter: blur(2px);
    animation: cBackdropIn 0.2s ease;
  }
  @keyframes cBackdropIn { from { opacity: 0; } to { opacity: 1; } }

  .c-modal {
    background: #f0f1f3; border-radius: 16px; width: 100%; max-width: 820px;
    max-height: 90vh; overflow-y: auto; display: flex; flex-direction: column;
    box-shadow: 0 24px 64px rgba(0,0,0,0.25);
    animation: cModalIn 0.22s cubic-bezier(0.34,1.56,0.64,1);
    font-family: 'Pretendard','Apple SD Gothic Neo','Noto Sans KR',sans-serif;
  }
  @keyframes cModalIn {
    from { opacity: 0; transform: scale(0.95) translateY(12px); }
    to   { opacity: 1; transform: scale(1) translateY(0); }
  }

  .c-modal-header {
    display: flex; align-items: center; justify-content: space-between;
    padding: 18px 24px 14px;
  }
  .c-modal-title { font-size: 18px; font-weight: 800; color: #1a1a2e; letter-spacing: -0.3px; }
  .c-modal-actions { display: flex; gap: 8px; }

  .c-btn-save {
    display: flex; align-items: center; gap: 6px; padding: 9px 20px;
    background: #1a1a2e; color: #fff; border: none; border-radius: 10px;
    font-size: 14px; font-weight: 700; cursor: pointer; font-family: inherit; transition: background 0.15s;
  }
  .c-btn-save:hover { background: #2d3561; }
  .c-btn-save:disabled { opacity: 0.6; cursor: not-allowed; }

  .c-btn-close {
    display: flex; align-items: center; gap: 6px; padding: 9px 18px;
    background: #fff; color: #374151; border: 1.5px solid #d1d5db;
    border-radius: 10px; font-size: 14px; font-weight: 600; cursor: pointer; font-family: inherit; transition: background 0.15s;
  }
  .c-btn-close:hover { background: #f3f4f6; }

  .c-modal-body { padding: 0 16px 20px; }

  .c-block { background: #fff; border-radius: 12px; padding: 18px 20px; display: flex; flex-direction: column; gap: 10px; }
  .c-block-title { font-size: 13px; font-weight: 700; color: #374151; margin: 0 0 2px; padding-bottom: 6px; border-bottom: 1.5px solid #f0f0f0; }
  .c-field-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .c-field-row--top { align-items: flex-start; }
  .c-label { font-size: 13px; color: #6b7280; white-space: nowrap; }
  .c-input { padding: 7px 10px; border: 1.5px solid #e5e7eb; border-radius: 7px; font-size: 13px; font-family: inherit; outline: none; background: #fafafa; transition: border-color 0.15s; }
  .c-input:focus { border-color: #3b5bdb; background: #fff; }
  .c-input--flex { flex: 1; }
  .c-input--flex2 { flex: 2; }
  .c-select { padding: 7px 8px; border: 1.5px solid #e5e7eb; border-radius: 7px; font-size: 13px; font-family: inherit; background: #fafafa; outline: none; cursor: pointer; transition: border-color 0.15s; }
  .c-select:focus { border-color: #3b5bdb; }
  .c-textarea { flex: 1; width: 100%; border: 1.5px solid #e5e7eb; border-radius: 8px; padding: 8px 10px; font-size: 13px; font-family: inherit; resize: vertical; background: #fafafa; outline: none; transition: border-color 0.15s; box-sizing: border-box; }
  .c-textarea:focus { border-color: #3b5bdb; background: #fff; }
`;