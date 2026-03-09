import { useState, useEffect } from "react";
import { Search, Printer, Plus, ChevronLeft, ChevronRight, X, Save } from "lucide-react";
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
  content: string;
  note: string;
}

interface CounselingFormData {
  grade: string;
  classNum: string;
  name: string;
  date: string;
  counselingType: string;
  counselingTarget: string;
  counselingDuration: string;
  content: string;
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const COUNSELING_TYPES = ["학습", "진로", "교우관계", "가정", "심리/정서", "건강", "기타"];
const COUNSELING_TARGETS = ["학생", "학부모", "교사", "기타"];
const COUNSELING_DURATIONS = ["10분 미만", "10~30분", "30~60분", "60분 이상"];
const GRADES = ["1", "2", "3"];
const CLASSES = Array.from({ length: 10 }, (_, i) => String(i + 1));

// ─── Calendar Modal ───────────────────────────────────────────────────────────

function CalendarModal({
  dateRange, onChange, onClose,
}: {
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
      <div
        style={{ position: "absolute", top: 130, left: 270, background: "#fff", borderRadius: 16, boxShadow: "0 8px 32px rgba(0,0,0,0.15)", padding: "16px", width: 320, fontFamily: "'Pretendard', 'Noto Sans KR', sans-serif" }}
        onClick={e => e.stopPropagation()}
      >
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
              <div key={day} onClick={() => handleClick(day)} style={{ height: 36, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, cursor: "pointer", borderRadius: "50%", background: start || end ? "#1a1a2e" : inRange ? "#e8eaf6" : "transparent", color: start || end ? "#fff" : td ? "#ef4444" : "#1a1a2e", fontWeight: start || end || td ? 700 : 400, position: "relative", userSelect: "none", transition: "background 0.1s" }}>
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

// ─── Shared Form Body ─────────────────────────────────────────────────────────

function CounselingFormBody({
  form,
  set,
}: {
  form: CounselingFormData;
  set: (key: keyof CounselingFormData) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void;
}) {
  return (
    <div className="modal-card">
      {/* 학년 / 반 / 이름 */}
      <div className="modal-field-row">
        <label className="modal-label">학년</label>
        <select className="modal-select" style={{ width: 64 }} value={form.grade} onChange={set("grade")}>
          <option value="" />{GRADES.map(g => <option key={g}>{g}</option>)}
        </select>
        <label className="modal-label">반</label>
        <select className="modal-select" style={{ width: 64 }} value={form.classNum} onChange={set("classNum")}>
          <option value="" />{CLASSES.map(c => <option key={c}>{c}</option>)}
        </select>
        <label className="modal-label">이름</label>
        <input className="modal-input" style={{ flex: 1 }} value={form.name} onChange={set("name")} placeholder="학생 이름" />
      </div>

      {/* 일자 / 상담유형 */}
      <div className="modal-field-row">
        <label className="modal-label">일자</label>
        <input type="date" className="modal-input" style={{ flex: 1 }} value={form.date} onChange={set("date")} />
        <label className="modal-label">상담유형</label>
        <select className="modal-select" style={{ flex: 1 }} value={form.counselingType} onChange={set("counselingType")}>
          <option value="" />{COUNSELING_TYPES.map(t => <option key={t}>{t}</option>)}
        </select>
      </div>

      {/* 상담대상 / 상담시간 */}
      <div className="modal-field-row">
        <label className="modal-label">상담대상</label>
        <select className="modal-select" style={{ flex: 1 }} value={form.counselingTarget} onChange={set("counselingTarget")}>
          <option value="" />{COUNSELING_TARGETS.map(t => <option key={t}>{t}</option>)}
        </select>
        <label className="modal-label">상담시간</label>
        <select className="modal-select" style={{ flex: 1 }} value={form.counselingDuration} onChange={set("counselingDuration")}>
          <option value="" />{COUNSELING_DURATIONS.map(d => <option key={d}>{d}</option>)}
        </select>
      </div>

      {/* 상담내역 */}
      <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
        <label className="modal-label" style={{ paddingTop: 10 }}>상담내역</label>
        <textarea className="modal-textarea" value={form.content} onChange={set("content")} placeholder="상담 내용을 입력하세요" rows={5} />
      </div>
    </div>
  );
}

// ─── Input Modal (신규) ───────────────────────────────────────────────────────

function CounselingInputModal({ onClose, onSave }: {
  onClose: () => void;
  onSave: (d: CounselingFormData) => Promise<void>;
}) {
  const [form, setForm] = useState<CounselingFormData>({ grade: "", classNum: "", name: "", date: "", counselingType: "", counselingTarget: "", counselingDuration: "", content: "" });
  const [saving, setSaving] = useState(false);

  const set = (key: keyof CounselingFormData) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm(f => ({ ...f, [key]: e.target.value }));

  const handleSave = async () => {
    if (!form.name || !form.date) { alert("이름과 일자는 필수 입력 항목입니다."); return; }
    setSaving(true);
    try { await onSave(form); onClose(); } catch (e) { console.error(e); alert("저장 중 오류가 발생했습니다."); } finally { setSaving(false); }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box modal-box--wide" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-title">상담기록 입력</span>
          <div className="modal-header-actions">
            <button className="modal-btn-save" onClick={handleSave} disabled={saving}>
              <Save size={15} />{saving ? "저장 중..." : "저장"}
            </button>
            <button className="modal-btn-close" onClick={onClose}>
              <X size={15} />닫기
            </button>
          </div>
        </div>
        <div className="modal-body">
          <CounselingFormBody form={form} set={set} />
        </div>
      </div>
    </div>
  );
}

// ─── Edit Modal (수정) ────────────────────────────────────────────────────────

function CounselingEditModal({ record, onClose, onSave }: {
  record: CounselingRecord;
  onClose: () => void;
  onSave: (id: string, d: CounselingFormData) => Promise<void>;
}) {
  const [form, setForm] = useState<CounselingFormData>({
    grade: record.grade, classNum: record.classNum, name: record.studentName,
    date: record.date, counselingType: record.counselingType,
    counselingTarget: record.counselingTarget, counselingDuration: record.counselingDuration,
    content: record.content,
  });
  const [saving, setSaving] = useState(false);

  const set = (key: keyof CounselingFormData) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm(f => ({ ...f, [key]: e.target.value }));

  const handleSave = async () => {
    if (!form.name || !form.date) { alert("이름과 일자는 필수 입력 항목입니다."); return; }
    setSaving(true);
    try { await onSave(record.id, form); onClose(); } catch (e) { console.error(e); alert("저장 중 오류가 발생했습니다."); } finally { setSaving(false); }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box modal-box--wide" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-title">상담기록 수정</span>
          <div className="modal-header-actions">
            <button className="modal-btn-save" onClick={handleSave} disabled={saving}>
              <Save size={15} />{saving ? "저장 중..." : "저장"}
            </button>
            <button className="modal-btn-close" onClick={onClose}>
              <X size={15} />닫기
            </button>
          </div>
        </div>
        <div className="modal-body">
          <CounselingFormBody form={form} set={set} />
        </div>
      </div>
    </div>
  );
}

// ─── Student Counseling Card ──────────────────────────────────────────────────

function StudentCounselingCard({ record, onClick }: { record: CounselingRecord; onClick: () => void }) {
  return (
    <article
      style={{ background: "#fff", borderRadius: 14, boxShadow: "0 1px 3px rgba(0,0,0,0.07)", display: "flex", flexDirection: "column", transition: "box-shadow 0.2s, transform 0.15s", cursor: "pointer" }}
      onClick={onClick}
    >
      <div style={{ display: "flex", gap: 14, padding: "16px 16px 14px", alignItems: "flex-start" }}>
        <div style={{ width: 80, height: 100, borderRadius: 8, background: "#e8ecf4", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <span style={{ fontSize: 28, fontWeight: 700, color: "#9ba8c4" }}>{record.studentName[0]}</span>
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ marginBottom: 10 }}>
            <span style={{ fontSize: 17, fontWeight: 700, letterSpacing: "-0.2px" }}>{record.studentName}</span>
          </div>
          <dl style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "5px 12px", margin: 0 }}>
            {[["학년", record.grade], ["반", record.classNum], ["번호", record.number], ["성별", record.gender]].map(([label, val]) => (
              <div key={String(label)} style={{ display: "flex", gap: 4, fontSize: 13 }}>
                <dt style={{ color: "#6b7280" }}>{label}</dt>
                <dd style={{ margin: 0, fontWeight: 600, color: "#111827" }}>{val || "N"}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <div style={{ height: 1, background: "#f0f0f0", margin: "0 16px" }} />

      <div style={{ padding: "12px 16px 14px", display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
          <span style={{ color: "#6b7280", whiteSpace: "nowrap", fontSize: 12.5 }}>날짜 :</span>
          <span style={{ fontWeight: 500, color: "#111827", fontSize: 12.5 }}>{record.date}</span>
          {record.counselingType && (
            <span style={{ marginLeft: "auto", background: "#f0f4ff", color: "#3b5bdb", borderRadius: 6, padding: "2px 8px", fontSize: 11, fontWeight: 600 }}>{record.counselingType}</span>
          )}
        </div>
        {(record.counselingTarget || record.counselingDuration) && (
          <div style={{ display: "flex", gap: 12, fontSize: 12.5 }}>
            {record.counselingTarget && <span style={{ color: "#6b7280" }}>대상 : <span style={{ color: "#111827", fontWeight: 500 }}>{record.counselingTarget}</span></span>}
            {record.counselingDuration && <span style={{ color: "#6b7280" }}>시간 : <span style={{ color: "#111827", fontWeight: 500 }}>{record.counselingDuration}</span></span>}
          </div>
        )}
        <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
          <span style={{ color: "#6b7280", whiteSpace: "nowrap", fontSize: 12.5, paddingTop: 6 }}>상담내역 :</span>
          <div style={{ flex: 1, border: "1.5px solid #e5e7eb", borderRadius: 8, padding: "8px 10px", fontSize: 12.5, color: record.content ? "#374151" : "#9ca3af", background: "#fafafa", minHeight: 60, whiteSpace: "pre-wrap", lineHeight: 1.5 }}>
            {record.content || "내용 없음"}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ color: "#6b7280", whiteSpace: "nowrap", fontSize: 12.5 }}>비고 :</span>
          <div style={{ flex: 1, border: "1.5px solid #e5e7eb", borderRadius: 8, padding: "7px 10px", fontSize: 12.5, color: record.note ? "#374151" : "#9ca3af", background: "#fafafa" }}>
            {record.note || "내용 없음"}
          </div>
        </div>
      </div>
    </article>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function CounselingPage() {
  const [records, setRecords] = useState<CounselingRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [dateRange, setDateRange] = useState<DateRange>({ start: null, end: null });
  const [showCalendar, setShowCalendar] = useState(false);
  const [showInputModal, setShowInputModal] = useState(false);
  const [editRecord, setEditRecord] = useState<CounselingRecord | null>(null);
  const [loading, setLoading] = useState(true);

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
      date: formData.date, counselingType: formData.counselingType,
      counselingTarget: formData.counselingTarget, counselingDuration: formData.counselingDuration,
      content: formData.content, note: "", createdAt: serverTimestamp(),
    });
  };

  const handleEdit = async (id: string, formData: CounselingFormData) => {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error("로그인 정보를 찾을 수 없습니다.");
    await updateDoc(doc(db, "users", uid, "counseling", id), {
      name: formData.name, grade: formData.grade, classNum: formData.classNum,
      date: formData.date, counselingType: formData.counselingType,
      counselingTarget: formData.counselingTarget, counselingDuration: formData.counselingDuration,
      content: formData.content,
    });
  };

  const filtered = records.filter(r => {
    if (!r.studentName.includes(searchQuery)) return false;
    if (dateRange.start && dateRange.end) return r.date >= dateRange.start && r.date <= dateRange.end;
    return true;
  });

  const dayLabel = dateRange.start && dateRange.end ? `Day | ${dateRange.start} ~ ${dateRange.end}` : "Day";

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

        <main className="cp-grid">
          {loading ? (
            <p className="cp-empty">불러오는 중...</p>
          ) : filtered.length === 0 ? (
            <p className="cp-empty">{dateRange.start && dateRange.end ? `${dateRange.start} ~ ${dateRange.end} 기간의 상담 기록이 없습니다.` : "상담 기록이 없습니다."}</p>
          ) : (
            filtered.map(r => <StudentCounselingCard key={r.id} record={r} onClick={() => setEditRecord(r)} />)
          )}
        </main>
      </div>
    </>
  );
}

// Page-level styles only (modal styles now live in app.css)
const PAGE_CSS = `
  .cp-root { display: flex; flex-direction: column; height: 100%; background: #f4f5f7; font-family: 'Pretendard', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif; color: #1a1a2e; padding: 28px 32px; box-sizing: border-box; gap: 20px; position: relative; }
  .cp-header { display: flex; flex-direction: column; gap: 14px; }
  .cp-title-block { display: flex; flex-direction: column; gap: 8px; }
  .cp-title { font-size: 22px; font-weight: 700; margin: 0; letter-spacing: -0.3px; }
  .cp-divider { height: 1.5px; background: #d1d5db; border-radius: 2px; }
  .cp-controls { display: flex; align-items: center; gap: 10px; }
  .cp-day-btn { padding: 10px 18px; background: #1a1a2e; color: #fff; border: none; border-radius: 10px; font-size: 14px; font-weight: 700; cursor: pointer; font-family: inherit; transition: background 0.18s; white-space: nowrap; flex-shrink: 0; }
  .cp-day-btn:hover, .cp-day-btn.active { background: #2d3561; }
  .cp-reset-btn { padding: 8px 12px; background: #f3f4f6; color: #6b7280; border: 1.5px solid #e5e7eb; border-radius: 8px; font-size: 12px; font-weight: 600; cursor: pointer; font-family: inherit; white-space: nowrap; }
  .cp-search-wrap { position: relative; flex: 0 0 220px; }
  .cp-search-icon { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: #9ca3af; pointer-events: none; }
  .cp-search-input { width: 100%; padding: 9px 12px 9px 36px; border: 1.5px solid #e5e7eb; border-radius: 10px; font-size: 14px; background: #fff; outline: none; box-sizing: border-box; transition: border-color 0.2s; font-family: inherit; }
  .cp-search-input:focus { border-color: #1a1a2e; }
  .cp-action-btn { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 10px 14px; background: #1a1a2e; color: #fff; border: none; border-radius: 10px; font-size: 12px; font-weight: 600; cursor: pointer; font-family: inherit; transition: background 0.18s, transform 0.12s; min-width: 60px; }
  .cp-action-btn:hover { background: #2d3561; transform: translateY(-1px); }
  .cp-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; overflow-y: auto; padding-bottom: 8px; }
  @media (max-width: 1100px) { .cp-grid { grid-template-columns: repeat(2, 1fr); } }
  @media (max-width: 700px) { .cp-grid { grid-template-columns: 1fr; } }
  .cp-empty { grid-column: 1 / -1; text-align: center; color: #9ca3af; padding: 48px 0; font-size: 15px; }
`;