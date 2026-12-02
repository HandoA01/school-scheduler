import React, { useEffect, useRef, useState } from 'react';
import ActionButton from '../ui/ActionButton';
import Modal from '../ui/Modal';
import ConfirmDialog from '../ui/ConfirmDialog';
import CalendarPicker from '../ui/CalendarPicker';
import {
  RESOURCE_CATEGORIES, LINK_STATUS_OPTIONS,
  type ResourceRecord, type ResourceCategoryId, type LinkStatus, type ServiceCategory, formatAmount } from '../../constants/resource';
import type { Student } from '../../types';
import { computeHouseholdQualLabel } from '../../lib/householdQual';
import { ChevronDown, X } from 'lucide-react';
import StudentSearchAdd, { type StudentLike } from '../student/StudentSearchAdd';
import { WelfareServiceModal, type WelfareServiceCategoryGroup } from '../../pages/studentDetail/common';

interface Props {
  record: ResourceRecord;
  isNew: boolean;
  students: Student[];
  /** 학생세부 "필요 복지서비스 선택"과 같은 항목 목록 (welfareServiceItems.json) */
  serviceGroups: WelfareServiceCategoryGroup[];
  /** 새로 추가할 때 함께 추가한 학생이 있으면 학생마다 1건씩 넘어온다 */
  onSave: (records: ResourceRecord[]) => void;
  onDelete: () => void;
  onClose: () => void;
}

const iS: React.CSSProperties = {
  width: '100%', padding: '9px 12px', border: '1.5px solid var(--border)',
  borderRadius: 8, fontSize: 12, fontFamily: 'inherit', outline: 'none',
  background: 'var(--surface)', boxSizing: 'border-box' as const,
};
const lS: React.CSSProperties = { fontSize: 12, fontWeight: 600, color: 'var(--gray-700)', marginBottom: 6, display: 'block' };
// 필수 입력 항목 라벨 (학생명·신청일·구분·연계 내용)
const reqS: React.CSSProperties = { ...lS, color: 'var(--danger)' };

const ResourceModal: React.FC<Props> = ({ record, isNew, students, serviceGroups, onSave, onDelete, onClose }) => {
  const [form, setForm] = useState<ResourceRecord>(record);
  const set = <K extends keyof ResourceRecord>(key: K, value: ResourceRecord[K]) => setForm(prev => ({ ...prev, [key]: value }));

  // 고른 항목이 속한 분류를 같이 저장해 둔다 (나중에 항목이 목록에서 지워져도 집계가 유지되도록).
  // serviceCategory에는 첫 분류를 남겨 예전 버전 앱에서도 한 개는 보이게 한다.
  const [serviceOpen, setServiceOpen] = useState(false);
  const serviceText = form.serviceItems?.length ? form.serviceItems.join(', ') : form.serviceCategory;
  const pickServices = (items: string[]) => {
    const knownItems = new Set(serviceGroups.flatMap(g => g.items));
    const cats = serviceGroups.filter(g => g.items.some(i => items.includes(i))).map(g => g.label);
    if (items.some(i => !knownItems.has(i)) && !cats.includes('기타 지원')) cats.push('기타 지원');
    setForm(prev => ({ ...prev, serviceItems: items, serviceCategories: cats, serviceCategory: (cats[0] ?? '') as ServiceCategory }));
  };

  const [searchQuery, setSearchQuery] = useState(record.name);
  const [showDropdown, setShowDropdown] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const results = searchQuery.trim() ? students.filter(s => s.name?.includes(searchQuery)).slice(0, 8) : [];

  const noteRef = useRef<HTMLTextAreaElement>(null);
  const autoResizeNote = () => {
    const el = noteRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  };
  useEffect(() => { autoResizeNote(); }, []);

  const selectStudent = (s: Student) => {
    setForm(prev => ({
      ...prev, studentId: s.id, name: s.name,
      grade: String(s.grade ?? ''), cls: String(s.cls ?? ''),
      householdQual: computeHouseholdQualLabel(s) || prev.householdQual,
    }));
    setSearchQuery(s.name);
    setShowDropdown(false);
  };

  // 같은 장학금·사업을 여러 학생이 받는 경우: 내용은 한 번만 쓰고 학생마다 기록 1건씩 저장한다.
  // 연계 여부·실적적용·학생세부 내역·인원 집계가 모두 학생 단위라 한 기록에 여러 명을 넣지 않는다.
  const [extraStudents, setExtraStudents] = useState<StudentLike[]>([]);
  const toRecordFor = (s: StudentLike, i: number): ResourceRecord => {
    const full = (students.find(st => st.id === s.id) ?? s) as Student;
    return {
      ...form, id: `${form.id}-${i + 1}`, studentId: s.id, name: s.name,
      grade: String(s.grade ?? ''), cls: String(s.cls ?? ''), householdQual: computeHouseholdQualLabel(full) || '',
    };
  };

  const isDirty = JSON.stringify(form) !== JSON.stringify(record) || extraStudents.length > 0;
  const [showCloseWarn, setShowCloseWarn] = useState(false);
  const [validationAlert, setValidationAlert] = useState<string | null>(null);
  const handleSave = () => {
    const missing = [
      !form.name?.trim() && '학생명', !form.appliedDate && '신청일',
      !form.categoryId && '구분', !form.content?.trim() && '연계 내용(사업명)',
    ].filter(Boolean);
    if (missing.length) { setValidationAlert(`${missing.join(', ')}은(는) 필수 입력입니다.`); return; }
    onSave([form, ...extraStudents.filter(s => s.id !== form.studentId).map(toRecordFor)]);
  };
  const handleClose = () => {
    if (isDirty) { setShowCloseWarn(true); return; }
    onClose();
  };
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  return (
    <Modal onClose={handleClose} title={isNew ? '자원연계 추가' : '자원연계 정보'} barColor="var(--program)" headerActions={<>
      {!isNew && (
        <ActionButton variant="danger" onClick={() => setShowDeleteConfirm(true)}>삭제</ActionButton>
      )}
      <ActionButton variant="primary" onClick={handleSave}>저장</ActionButton>
      <ActionButton variant="secondary" onClick={handleClose}>닫기</ActionButton>
    </>}>
        {/* 바디 */}
        <div style={{ padding: '0 28px 28px', display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 260px', gap: 24 }}>
            <div ref={searchRef} style={{ position: 'relative' }}>
              <label style={reqS}>* 학생명</label>
              <input value={searchQuery} onChange={e => { setSearchQuery(e.target.value); setShowDropdown(true); set('name', e.target.value); }}
                onFocus={() => setShowDropdown(true)} placeholder="이름으로 검색" style={iS} />
              {showDropdown && results.length > 0 && (
                <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: 'var(--surface)', border: '1.5px solid var(--border)', borderRadius: 8, boxShadow: '0 4px 16px rgba(0,0,0,0.1)', zIndex: 50, maxHeight: 200, overflowY: 'auto' }}>
                  {results.map(s => (
                    <div key={s.id} onClick={() => selectStudent(s)}
                      style={{ padding: '9px 14px', fontSize: 11, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10, borderBottom: '1px solid var(--gray-100)' }}
                      onMouseEnter={e => (e.currentTarget.style.background = '#f0f4ff')}
                      onMouseLeave={e => (e.currentTarget.style.background = '')}>
                      <span style={{ fontWeight: 700, color: 'var(--dark)' }}>{s.name}</span>
                      <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>{s.grade}학년 {s.cls}반</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div>
              <label style={lS}>가구자격</label>
              <input value={form.householdQual} onChange={e => set('householdQual', e.target.value)} placeholder="입력" style={iS} />
            </div>
            <div style={{ border: '1px solid var(--border)', borderRadius: 10, padding: '10px 14px' }}>
              <label style={lS}>연계 여부</label>
              <div style={{ display: 'flex', gap: 6 }}>
                {LINK_STATUS_OPTIONS.map(opt => {
                  const active = form.linked === opt;
                  return (
                    <button key={opt} onClick={() => set('linked', (active ? '' : opt) as LinkStatus)}
                      style={{ padding: '5px 10px', borderRadius: 14, fontSize: 10, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', border: `1.5px solid ${active ? 'var(--program)' : 'var(--border)'}`, background: active ? '#e7edff' : 'var(--surface)', color: active ? 'var(--program)' : 'var(--text-light)' }}>
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {isNew && (
            <div>
              <label style={lS}>
                같은 내용으로 함께 추가할 학생
                <span style={{ fontWeight: 400, color: 'var(--text-muted)', marginLeft: 6 }}>저장하면 학생마다 1건씩 기록됩니다</span>
              </label>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <div style={{ width: 260, flexShrink: 0 }}>
                  <StudentSearchAdd students={students} placeholder="이름으로 검색"
                    excludeIds={[form.studentId, ...extraStudents.map(s => s.id)]}
                    onPick={s => setExtraStudents(prev => [...prev, s])} />
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, paddingTop: 4 }}>
                  {extraStudents.map(s => (
                    <span key={s.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 10px', borderRadius: 14, background: '#e7edff', color: 'var(--program)', fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap' }}>
                      {s.name} <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>{s.grade}-{s.cls}</span>
                      <X size={11} style={{ cursor: 'pointer' }} onClick={() => setExtraStudents(prev => prev.filter(v => v.id !== s.id))} />
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 24 }}>
            <div>
              <label style={reqS}>* 신청일</label>
              <CalendarPicker singleDate value={form.appliedDate} onChange={v => set('appliedDate', v)} style={iS} />
            </div>
            <div>
              <label style={lS}>발표일</label>
              <CalendarPicker singleDate value={form.announceDate ?? ''} onChange={v => set('announceDate', v)} style={iS} />
            </div>
            <div>
              <label style={lS}>연계 시작</label>
              <CalendarPicker singleDate value={form.linkStart} onChange={v => set('linkStart', v)} style={iS} />
            </div>
            <div>
              <label style={lS}>연계 종료</label>
              <CalendarPicker singleDate value={form.linkEnd} onChange={v => set('linkEnd', v)} style={iS} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
            <div>
              <label style={lS}>서비스 구분</label>
              {/* 옆 드롭다운과 같은 칸 모양. 누르면 체크 창이 열린다 (예전 드롭다운 기록은 그 분류를 보여줌) */}
              <button type="button" onClick={() => setServiceOpen(true)} title={serviceText}
                style={{ ...iS, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, cursor: 'pointer', textAlign: 'left' }}>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: serviceText ? 'var(--text)' : 'var(--text-faint)' }}>
                  {serviceText || '선택'}
                </span>
                <ChevronDown size={14} color="var(--text-muted)" style={{ flexShrink: 0 }} />
              </button>
              {serviceOpen && (
                <WelfareServiceModal title="서비스 구분 선택" categories={serviceGroups} tags={form.serviceItems ?? []}
                  onSave={items => { pickServices(items); setServiceOpen(false); }} onClose={() => setServiceOpen(false)} />
              )}
            </div>
            <div>
              <label style={reqS}>* 구분</label>
              <select value={form.categoryId} onChange={e => set('categoryId', e.target.value as ResourceCategoryId)} style={{ ...iS, cursor: 'pointer' }}>
                {RESOURCE_CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </div>
            <div>
              <label style={lS}>금액(환산금액)</label>
              <input value={formatAmount(form.amount)} onChange={e => set('amount', e.target.value.replace(/[^\d]/g, ''))} inputMode="numeric" placeholder="00,000원" style={iS} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
            <div>
              <label style={lS}>기관명</label>
              <input value={form.orgName} onChange={e => set('orgName', e.target.value)} placeholder="입력" style={iS} />
            </div>
            <div>
              <label style={reqS}>* 연계 내용(사업명)</label>
              <input value={form.content} onChange={e => set('content', e.target.value)} placeholder="입력" style={iS} />
            </div>
          </div>

          <div>
            <label style={lS}>비고</label>
            <textarea ref={noteRef} value={form.note}
              onChange={e => { set('note', e.target.value); autoResizeNote(); }}
              placeholder="입력"
              style={{ ...iS, minHeight: 88, resize: 'none' as const, overflow: 'hidden', lineHeight: 1.5, fontFamily: 'inherit' }} />
          </div>
        </div>
      <ConfirmDialog open={validationAlert !== null} title={isNew ? '자원연계 추가' : '자원연계 정보'} barColor="var(--program)" hideCancel confirmVariant="primary"
        message={validationAlert ?? ''} onConfirm={() => setValidationAlert(null)} />
      <ConfirmDialog open={showCloseWarn} title={isNew ? '자원연계 추가' : '자원연계 정보'} barColor="var(--program)" confirmVariant="primary"
        message={'저장하지 않은 변경사항이 있습니다.\n닫으시겠습니까?'}
        onConfirm={() => { setShowCloseWarn(false); onClose(); }}
        onCancel={() => setShowCloseWarn(false)} />
      <ConfirmDialog open={showDeleteConfirm} title={isNew ? '자원연계 추가' : '자원연계 정보'} barColor="var(--program)"
        message="정말 삭제하시겠습니까?"
        onConfirm={() => { setShowDeleteConfirm(false); onDelete(); }}
        onCancel={() => setShowDeleteConfirm(false)} />
    </Modal>
  );
};

export default ResourceModal;
