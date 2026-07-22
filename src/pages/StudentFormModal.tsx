import { useState, useEffect } from 'react';
import { X, Save } from 'lucide-react';
import { auth } from '../firebase';
import { readData, writeData } from '../lib/storage';
import type { StudentFormData, GradeInfo } from '../types';
import { EMPTY_GRADE_INFO, BOTTOM_TABS, type BottomTab } from '../constants/student';
import CounselingHistoryTab from '../components/student/CounselingHistoryTab';

// ─── 유틸 ─────────────────────────────────────────────────────────────────────

const formatBirthDate = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 4) return d;
  if (d.length <= 6) return `${d.slice(0, 4)}-${d.slice(4)}`;
  return `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`;
};

const formatPhone = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 7) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
};

const EMPTY_FORM: StudentFormData = {
  name: '', gender: null, birthDate: '', guardianType: '', familyType: '',
  currentGrade: 1, gradeData: { 1: { ...EMPTY_GRADE_INFO } },
};

// ─── Props ────────────────────────────────────────────────────────────────────

interface Props {
  mode: 'create' | 'edit';
  initialData?: StudentFormData;
  onClose: () => void;
  onSaved: () => void;
  onDelete?: () => void;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function StudentFormModal({ mode, initialData, onClose, onSaved, onDelete }: Props) {
  const [form, setForm]           = useState<StudentFormData>(initialData ?? EMPTY_FORM);
  const [activeGrade, setActiveGrade] = useState<number>(initialData?.currentGrade ?? 1);
  const [activeTab, setActiveTab] = useState<BottomTab>('소견 및 의견');
  const [saving, setSaving]       = useState(false);
  const [isDirty, setIsDirty]     = useState(false);

  useEffect(() => {
    setForm(initialData ?? EMPTY_FORM);
    setActiveGrade(initialData?.currentGrade ?? 1);
  }, [initialData]);

  const setField = <K extends keyof StudentFormData>(key: K, value: StudentFormData[K]) => {
    setIsDirty(true);
    setForm(prev => ({ ...prev, [key]: value }));
  };

  const setGradeField = <K extends keyof GradeInfo>(key: K, value: GradeInfo[K]) => {
    setIsDirty(true);
    setForm(prev => ({ ...prev, gradeData: { ...prev.gradeData, [activeGrade]: { ...(prev.gradeData[activeGrade] ?? { ...EMPTY_GRADE_INFO }), [key]: value } } }));
  };

  const gd = form.gradeData[activeGrade] ?? { ...EMPTY_GRADE_INFO };
  const availableGrades = Array.from(new Set([...Object.keys(form.gradeData).map(Number), form.currentGrade])).sort();

  const handleClose = () => {
    if (isDirty && !window.confirm('저장하지 않은 내용이 있습니다.\n닫으시겠습니까?')) return;
    onClose();
  };

  const handleSave = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setSaving(true);
    try {
      const all = await readData<StudentFormData & { userId: string }>('students.json');
      const payload = { ...form, userId: uid, grade: form.currentGrade, class: gd.class ?? null, number: gd.number ?? null, contact: gd.guardianPhone ?? '', studentPhone: gd.studentPhone ?? '', householdQualification: gd.householdQualification ?? '', caseManagement: gd.caseManagement ?? false, memo: gd.memo ?? '' };
      if (mode === 'edit' && form.id) {
        await writeData('students.json', all.map(s => s.id === form.id ? { ...payload, id: form.id, enrolled: (s as any).enrolled ?? true } : s));
      } else {
        await writeData('students.json', [...all, { ...payload, id: Date.now().toString(), enrolled: true }]);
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
      <div className="modal-backdrop" onClick={e => { if (e.target === e.currentTarget) handleClose(); }}>
        <div className="modal-container">

          {/* Header */}
          <div className="modal-header">
            <div className="modal-header-left">
              <span className="modal-title">{mode === 'create' ? '신규입력' : '수정'}</span>
              <div className="grade-tabs">
                {availableGrades.map(g => (
                  <button key={g} className={`grade-tab ${activeGrade === g ? 'grade-tab--active' : ''}`} onClick={() => setActiveGrade(g)}>
                    {g}학년
                  </button>
                ))}
              </div>
            </div>
            <div className="modal-header-actions">
              {mode === 'edit' && onDelete && <button className="btn-delete" onClick={onDelete}>🗑 삭제</button>}
              <button className="btn-save" onClick={handleSave} disabled={saving}><Save size={15} />{saving ? '저장 중...' : '저장'}</button>
              <button className="btn-close" onClick={handleClose}><X size={15} />닫기</button>
            </div>
          </div>

          <div className="modal-body">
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
                      if (!form.gradeData[g]) setForm(prev => ({ ...prev, currentGrade: g, gradeData: { ...prev.gradeData, [g]: { ...EMPTY_GRADE_INFO } } }));
                      else setField('currentGrade', g);
                    }}>
                    {[1, 2, 3].map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                  <label className="field-label">반</label>
                  <select className="field-select" value={gd.class ?? ''} onChange={e => setGradeField('class', e.target.value ? Number(e.target.value) : null)}>
                    <option value="" />
                    {Array.from({ length: 12 }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                  <label className="field-label">이름</label>
                  <input className="field-input" type="text" value={form.name} onChange={e => setField('name', e.target.value)} />
                </div>
                <div className="field-row">
                  <label className="field-label">생년월일</label>
                  <input className="field-input field-input--date" type="text" placeholder="0000-00-00" value={form.birthDate} onChange={e => setField('birthDate', formatBirthDate(e.target.value))} />
                  <label className="field-label">보호유형</label>
                  <select className="field-select field-select--wide" value={form.guardianType} onChange={e => setField('guardianType', e.target.value)}>
                    <option value="" /><option>교육급여수급자</option><option>차상위계층</option><option>한부모가정</option><option>일반</option>
                  </select>
                </div>
                <div className="field-row">
                  <label className="field-label">가정형태</label>
                  <select className="field-select field-select--wide" value={form.familyType} onChange={e => setField('familyType', e.target.value)}>
                    <option value="" /><option>양부모</option><option>한부모(부)</option><option>한부모(모)</option><option>조손</option><option>기타</option>
                  </select>
                  <label className="field-label">성별</label>
                  <select className="field-select" value={form.gender ?? ''} onChange={e => setField('gender', (e.target.value as '남' | '여') || null)}>
                    <option value="" /><option>남</option><option>여</option>
                  </select>
                </div>
                <div className="field-row">
                  <label className="field-label">위험도</label>
                  <select className="field-select field-select--wide" value={gd.riskLevel} onChange={e => setGradeField('riskLevel', e.target.value)}>
                    <option value="" /><option>낮음</option><option>보통</option><option>높음</option><option>매우높음</option>
                  </select>
                </div>
                <div className="field-group-title">전화번호</div>
                <div className="field-row">
                  <label className="field-label">보호자</label>
                  <input className="field-input field-input--phone" type="text" placeholder="010-0000-0000" value={gd.guardianPhone} onChange={e => setGradeField('guardianPhone', formatPhone(e.target.value))} />
                  <label className="field-label">학생</label>
                  <input className="field-input field-input--phone" type="text" placeholder="010-0000-0000" value={gd.studentPhone} onChange={e => setGradeField('studentPhone', formatPhone(e.target.value))} />
                </div>
                <div className="field-row">
                  <label className="field-label">주소</label>
                  <input className="field-input field-input--full" type="text" value={gd.address} onChange={e => setGradeField('address', e.target.value)} />
                </div>
              </div>

              {/* 우측 3블록 */}
              <div className="block-right">
                {([['strengths', '강점과 자원'], ['difficulties', '함께 해결해야 할 어려움'], ['scholarships', '장학금 및 입상내역']] as const).map(([key, title]) => (
                  <div key={key} className="block block-right-item">
                    <h3 className="block-title">{title}</h3>
                    <textarea className="block-textarea" placeholder="입력하세요" value={gd[key]} onChange={e => setGradeField(key, e.target.value)} />
                  </div>
                ))}
              </div>
            </div>

            {/* 하단 탭 블록 */}
            <div className="block block-bottom">
              <div className="tab-bar">
                {BOTTOM_TABS.map(tab => (
                  <button key={tab} className={`tab-btn ${activeTab === tab ? 'tab-btn--active' : ''}`} onClick={() => setActiveTab(tab)}>{tab}</button>
                ))}
              </div>
              <div className="tab-divider" />
              <div className="tab-content">
                {activeTab === '소견 및 의견' ? (
                  <textarea className="tab-textarea" placeholder="소견 및 의견을 입력하세요" value={gd.opinion} onChange={e => setGradeField('opinion', e.target.value)} />
                ) : activeTab === '상담내역' ? (
                  <CounselingHistoryTab studentName={form.name} />
                ) : (
                  <div className="tab-placeholder"><span>{activeTab}</span> 기능은 준비 중입니다.</div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

