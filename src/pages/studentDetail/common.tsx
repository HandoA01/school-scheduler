import React, { useState, useRef, useEffect } from 'react';
import { TitleBar } from '../../components/ui/TitleMark';
import { createPortal } from 'react-dom';
import { X, FileText, Check, Pencil } from 'lucide-react';
import { readAttachmentBytes, saveAttachment, filePathOf } from '../../lib/storage';
import type { Student, SiblingRef, StudentDetailExtra, StudentFormData } from '../../types';

export type FullStudent = Student & Partial<StudentFormData> & { userId?: string };
import { MEAL_RATING_OPTIONS, ASSESS_MEAL_METHOD_OPTIONS, ASSESS_MEAL_MENU_OUTSIDE_OPTIONS, ASSESS_MEAL_MENU_HOME_OPTIONS } from '../../constants/student';
import ActionButton from '../../components/ui/ActionButton';
import Modal from '../../components/ui/Modal';
import RemoveButton from '../../components/ui/RemoveButton';
import ConfirmDialog, { discardProps } from '../../components/ui/ConfirmDialog';
import Select from '../../components/ui/Select';

// ─── 학생세부정보 공용 스타일 ────────────────────────────────────────────────

export const cardS: React.CSSProperties = { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, var(--r-12))', boxShadow: 'var(--shadow-card, none)', padding: 'var(--sp-14)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-8)' };
export const inputS: React.CSSProperties = { padding: 'var(--sp-5) var(--sp-8)', border: '1px solid var(--border)', borderRadius: 'var(--r-6)', fontSize: 'var(--fs-9)', color: 'var(--text)', background: 'var(--surface)', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' };
export const labelS: React.CSSProperties = { fontSize: 'var(--fs-8)', color: 'var(--text-muted)', flexShrink: 0 };
export const thL: React.CSSProperties = { padding: 'var(--sp-4) var(--sp-6)', background: 'var(--surface-th)', border: '1px solid var(--border)', fontSize: 'var(--fs-8)', color: 'var(--text-muted)', fontWeight: 600, textAlign: 'center', whiteSpace: 'nowrap' };
export const tdL: React.CSSProperties = { padding: 'var(--sp-4) var(--sp-6)', border: '1px solid var(--border)', fontSize: 'var(--fs-8-5)', textAlign: 'center', color: 'var(--text)' };
export const grayBoxS: React.CSSProperties = { background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 'var(--r-8)', padding: 'var(--sp-8) var(--sp-12)', fontSize: 'var(--fs-10)', color: 'var(--text)' };

// 전화번호에 '-'를 넣는다: 휴대폰 010-1234-5678, 서울 02-123-4567, 지역 031-123-4567, 대표번호 1588-1234
export const formatPhone = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 11);
  if (/^1[5-9]/.test(d)) return d.length <= 4 ? d : `${d.slice(0, 4)}-${d.slice(4, 8)}`;
  if (d.startsWith('01') || !d.startsWith('0')) {
    if (d.length <= 3) return d;
    if (d.length <= 7) return `${d.slice(0, 3)}-${d.slice(3)}`;
    return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
  }
  const a = d.startsWith('02') ? 2 : 3;
  const rest = d.slice(a, a + 8);
  if (!rest) return d;
  if (rest.length <= 3) return `${d.slice(0, a)}-${rest}`;
  const mid = rest.length === 8 ? 4 : 3;
  return `${d.slice(0, a)}-${rest.slice(0, mid)}-${rest.slice(mid)}`;
};

// ─── 학생세부정보 공용 컴포넌트 ──────────────────────────────────────────────

export const CardTitle: React.FC<{ children: React.ReactNode; titleExtra?: React.ReactNode; right?: React.ReactNode }> = ({ children, titleExtra, right }) => (
  <div data-tour={`title-${typeof children === 'string' ? children : ''}`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-8)' }}>
      <TitleBar>{children}</TitleBar>
      {titleExtra}
    </div>
    {right}
  </div>
);

// 영역(흰 네모) 오른쪽 위 연필 버튼: 누르면 그 영역만 수정. 수정 중엔 취소·저장, onSave가 없으면(바로 저장되는 영역) 완료
// 수정 중이 아닌 영역을 클릭하면 연필 버튼 옆에 안내 말풍선을 띄우기 위한 신호.
// 영역 바깥 div에 onClickCapture를 달고, nudge 값을 CardEditButton에 넘긴다.
// 관리유형 드롭다운처럼 평소에도 쓸 수 있는 버튼·입력칸을 누른 건 안내하지 않는다
export function useEditNudge(editing: boolean) {
  const [nudge, setNudge] = useState(0);
  const onClickCapture = (e: React.MouseEvent) => {
    if (editing) return;
    const t = e.target as HTMLElement;
    if (t.closest('button:not(:disabled), select:not(:disabled), input:not(:disabled), textarea:not(:disabled), a')) return;
    setNudge(n => n + 1);
  };
  return { nudge, onClickCapture };
}

export const CardEditButton: React.FC<{
  editing: boolean; onEdit: () => void; onDone: () => void; onSave?: () => void; saving?: boolean; disabled?: boolean; nudge?: number;
}> = ({ editing, onEdit, onDone, onSave, saving, disabled, nudge = 0 }) => {
  const [hint, setHint] = useState(false);
  useEffect(() => {
    if (!nudge) return;
    setHint(true);
    const t = window.setTimeout(() => setHint(false), 2000);
    return () => window.clearTimeout(t);
  }, [nudge]);
  const btn: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: 3, height: 24, padding: '0 8px', borderRadius: 6, fontSize: 10, fontWeight: 600,
    fontFamily: 'inherit', cursor: 'pointer', border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text)',
  };
  if (!editing) return (
    <span style={{ position: 'relative', display: 'inline-flex' }}>
      <button type="button" title="이 영역 수정" onClick={onEdit} disabled={disabled}
        style={{ ...btn, width: 30, height: 30, padding: 0, borderRadius: 8, justifyContent: 'center', color: hint ? 'var(--primary)' : 'var(--text-muted)', borderColor: hint ? 'var(--primary)' : 'var(--border)', opacity: disabled ? 0.4 : 1, cursor: disabled ? 'default' : 'pointer' }}>
        <Pencil size={15} strokeWidth={1.6} />
      </button>
      {hint && (
        // 연필 버튼 위 말풍선: 흰 바탕에 파란 외곽선 (꼬리도 파란 테두리 + 흰 안쪽 두 겹)
        <span style={{ position: 'absolute', bottom: 'calc(100% + 8px)', right: 0, zIndex: 20, whiteSpace: 'nowrap', padding: '8px 14px', display: 'inline-flex', alignItems: 'center', gap: 6, borderRadius: 10, background: 'var(--surface, #fff)', border: '1.5px solid var(--primary)', color: 'var(--text)', fontSize: 13, fontWeight: 600, boxShadow: '0 4px 12px rgba(0,0,0,.08)', pointerEvents: 'none' }}>
          <Pencil size={15} strokeWidth={1.6} color="var(--primary)" />연필 버튼을 누르면 수정할 수 있어요
          <span style={{ position: 'absolute', top: '100%', right: 9, borderWidth: 6, borderStyle: 'solid', borderColor: 'var(--primary) transparent transparent transparent' }} />
          <span style={{ position: 'absolute', top: 'calc(100% - 1px)', right: 10, borderWidth: 5, borderStyle: 'solid', borderColor: 'var(--surface, #fff) transparent transparent transparent' }} />
        </span>
      )}
    </span>
  );
  return (
    <span style={{ display: 'inline-flex', gap: 4 }}>
      {onSave ? (
        <>
          <button type="button" onClick={onDone} style={btn}>취소</button>
          <button type="button" onClick={onSave} disabled={saving} style={{ ...btn, background: 'var(--primary)', borderColor: 'var(--primary)', color: 'var(--on-primary, #fff)' }}>{saving ? '저장 중...' : '저장'}</button>
        </>
      ) : (
        <button type="button" onClick={onDone} style={{ ...btn, background: 'var(--primary)', borderColor: 'var(--primary)', color: 'var(--on-primary, #fff)' }}><Check size={12} />완료</button>
      )}
    </span>
  );
};

export const UpdatedBadge: React.FC<{ date: string }> = ({ date }) => !date ? null : (
  <span style={{ fontSize: 'var(--fs-8)', color: 'var(--text-muted)', background: 'var(--surface-th)', padding: 'var(--sp-2) var(--sp-8)', borderRadius: 'var(--r-10)' }}>최신 변경일 {date}</span>
);

// 클릭해서 열고(다시 누르면 닫힘), 열린 안내창은 드래그로 옮길 수 있다.
// 흰 카드/테이블 셀 안에 있으면 overflow에 잘리기 쉬워서, body에 포털로 그려 항상 맨 앞(레이어 기준)에 보이게 한다.
// 마우스를 올리면 나오는 설명. (?)를 눌러 여는 Tooltip과 달리 감싼 내용 전체가 대상이다.
export const HoverTip: React.FC<{ text: string; children: React.ReactNode; placement?: 'default' | 'top-left' }> = ({ text, children, placement = 'default' }) => {
  const [anchor, setAnchor] = useState<{ top: number; left: number } | null>(null);
  const ref = useRef<HTMLSpanElement>(null);
  const open = () => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    // top-left는 화면 오른쪽·아래에 붙은 자리에서 설명이 잘리지 않도록 위/왼쪽으로 펼친다
    setAnchor(placement === 'top-left' ? { top: r.top - 6, left: r.right } : { top: r.bottom + 6, left: r.left });
  };
  return (
    <span ref={ref} onMouseEnter={open} onMouseLeave={() => setAnchor(null)}
      style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'help' }}>
      {children}
      {anchor && createPortal(
        <div style={{
          position: 'fixed', top: anchor.top, left: anchor.left, zIndex: 3000, width: 240,
          transform: placement === 'top-left' ? 'translate(-100%, -100%)' : 'none',
          background: 'var(--surface-th)', color: 'var(--gray-700)', fontSize: 'var(--fs-8-5)', lineHeight: 1.6, fontWeight: 400, textAlign: 'left',
          padding: 'var(--sp-9) var(--sp-11)', borderRadius: 'var(--r-8)', border: '1px solid var(--border)', boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
          whiteSpace: 'pre-line', pointerEvents: 'none',
        }}>{text}</div>,
        document.body
      )}
    </span>
  );
};

export const Tooltip: React.FC<{ text: string; placement?: 'default' | 'top-left' }> = ({ text, placement = 'default' }) => (
  <HoverTip text={text} placement={placement}>
    <span style={{ fontSize: 'var(--fs-9)', fontWeight: 700, color: 'var(--text-muted)', fontFamily: 'inherit' }}>(?)</span>
  </HoverTip>
);

// 출생년도로 한국 나이를 계산 - 나이순으로 호칭(형/누나/오빠/언니/남동생/여동생)을 정한다
const koreanAge = (birthDate?: string): number | null =>
  birthDate ? new Date().getFullYear() - Number(birthDate.slice(0, 4)) + 1 : null;

const siblingRelationLabel = (selfGender: string | undefined, selfAge: number | null, sibGender: string | undefined, sibAge: number | null): string => {
  if (!sibGender || selfAge === null || sibAge === null) return '형제';
  const sibOlder = sibAge > selfAge;
  if (sibOlder) {
    if (selfGender === '남') return sibGender === '남' ? '형' : '누나';
    return sibGender === '남' ? '오빠' : '언니';
  }
  return sibGender === '남' ? '남동생' : '여동생';
};

export const SiblingPicker: React.FC<{
  refs: SiblingRef[]; editable: boolean; students: Student[]; selfId: string; onChange: (refs: SiblingRef[]) => void;
}> = ({ refs, editable, students, selfId, onChange }) => {
  const [search, setSearch] = useState('');
  const [showList, setShowList] = useState(false);

  const resolve = (studentId: string) => students.find(s => s.id === studentId);
  const self = students.find(s => s.id === selfId);
  const matches = search.trim()
    ? students.filter(s => s.id !== selfId && s.name.includes(search.trim()) && !refs.some(r => r.studentId === s.id)).slice(0, 8)
    : [];

  const addSibling = (s: Student) => {
    onChange([...refs, { id: `sib-${Date.now()}`, studentId: s.id, relation: '' }]);
    setSearch('');
    setShowList(false);
  };
  const removeSibling = (id: string) => onChange(refs.filter(r => r.id !== id));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
      {refs.map(r => {
        const s = resolve(r.studentId);
        const label = siblingRelationLabel(self?.gender, koreanAge((self as any)?.birthDate), s?.gender, koreanAge((s as any)?.birthDate));
        return (
          <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-5)', fontSize: 'var(--fs-8)', color: 'var(--text-muted)' }}>
            <span>{label}.{s ? `${s.name} (${s.grade}-${s.cls})` : '학생 정보 없음'}</span>
            {editable && <X size={11} style={{ cursor: 'pointer' }} onClick={() => removeSibling(r.id)} />}
          </div>
        );
      })}
      {editable && (
        <div style={{ position: 'relative' }}>
          <input value={search} onChange={e => { setSearch(e.target.value); setShowList(true); }}
            onFocus={() => setShowList(true)}
            placeholder="형제자매 추가" style={{ ...inputS, fontSize: 'var(--fs-8)', padding: 'var(--sp-3) var(--sp-6)', width: 90 }} />
          {showList && search.trim() && (
            <div style={{ position: 'absolute', top: '110%', left: 0, zIndex: 10, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--r-8)', boxShadow: '0 4px 12px rgba(0,0,0,0.08)', maxHeight: 160, overflowY: 'auto', width: 160 }}>
              {matches.length === 0 ? (
                <div style={{ padding: 'var(--sp-6) var(--sp-8)', fontSize: 'var(--fs-8)', color: 'var(--text-muted)' }}>검색 결과 없음</div>
              ) : matches.map(s => (
                <div key={s.id} onClick={() => addSibling(s)} style={{ padding: 'var(--sp-5) var(--sp-8)', fontSize: 'var(--fs-8)', cursor: 'pointer' }}>
                  {s.name} ({s.grade}-{s.cls})
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {!editable && refs.length === 0 && <span style={{ fontSize: 'var(--fs-8)', color: 'var(--text-faint)' }}>—</span>}
    </div>
  );
};

// 속이 빈 도넛 모양 표시(체크/충족 표시)
export const Dot: React.FC<{ on: boolean }> = ({ on }) => (
  <span style={{ display: 'inline-block', width: 12, height: 12, borderRadius: '50%', border: `2.5px solid ${on ? 'var(--primary)' : 'transparent'}`, boxSizing: 'border-box' }} />
);

export const CheckCell: React.FC<{ checked: boolean; editable: boolean; onToggle: () => void }> = ({ checked, editable, onToggle }) => (
  // 체크 시 파란 동그라미, 해제 시 아무것도 표시 안 함(회색 테두리 없음)
  <span onClick={editable ? onToggle : undefined}
    style={{ display: 'inline-block', width: 13, height: 13, borderRadius: '50%', border: `2.5px solid ${checked ? 'var(--primary)' : 'transparent'}`, boxSizing: 'border-box', cursor: editable ? 'pointer' : 'default' }} />
);

export const TagList: React.FC<{ tags: string[]; editable: boolean; color?: string; onChange?: (tags: string[]) => void }> = ({ tags, editable, color = 'var(--primary)', onChange }) => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const add = () => {
    const v = input.trim();
    if (!v || !onChange) return;
    onChange([...tags, v]);
    setInput('');
    setOpen(false);
  };
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--sp-6)', alignItems: 'center' }}>
      {tags.map((t, i) => (
        <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-4)', padding: 'var(--sp-4) var(--sp-10)', borderRadius: 'var(--r-14)', background: `color-mix(in srgb, ${color} 9.4%, transparent)`, color, fontSize: 'var(--fs-8-5)', fontWeight: 600 }}>
          {t}
          {editable && onChange && <X size={11} style={{ cursor: 'pointer' }} onClick={() => onChange(tags.filter((_, j) => j !== i))} />}
        </span>
      ))}
      {editable && onChange && (
        open ? (
          <input autoFocus value={input} onChange={e => setInput(e.target.value)}
            onBlur={() => { add(); setOpen(false); }}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } if (e.key === 'Escape') { setInput(''); setOpen(false); } }}
            placeholder="입력 후 Enter" style={{ border: '1px dashed var(--border-strong)', borderRadius: 'var(--r-14)', padding: 'var(--sp-4) var(--sp-10)', fontSize: 'var(--fs-8-5)', outline: 'none', width: 90, fontFamily: 'inherit' }} />
        ) : (
          <button onClick={() => setOpen(true)}
            style={{ width: 22, height: 22, borderRadius: '50%', border: '1px dashed var(--border-strong)', background: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 'var(--fs-10)', lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>+</button>
        )
      )}
      {tags.length === 0 && !editable && <span style={{ fontSize: 'var(--fs-9)', color: 'var(--text-faint)' }}>—</span>}
    </div>
  );
};

export interface WelfareServiceCategoryGroup { label: string; items: string[]; description?: string }

const ETC_LABEL = '기타 지원';

export const WelfareServiceModal: React.FC<{ categories: WelfareServiceCategoryGroup[]; tags: string[]; title?: string; onSave: (tags: string[]) => void; onClose: () => void }> = ({ categories, tags, title = '필요 복지서비스 선택', onSave, onClose }) => {
  const [selected, setSelected] = useState<string[]>(tags);
  // '기타 지원' 카테고리의 자유입력 텍스트 (기존 태그에서 복원)
  const etcCat = categories.find(c => c.label === ETC_LABEL);
  const knownItems = new Set(categories.flatMap(c => c.items));
  const initEtcText = tags.filter(t => !knownItems.has(t) || (etcCat && etcCat.items.includes(t))).join(', ');
  const [etcText, setEtcText] = useState(initEtcText);

  const toggle = (item: string) => setSelected(p => p.includes(item) ? p.filter(v => v !== item) : [...p, item]);

  const handleSave = () => {
    const etcItems = etcText.trim() ? etcText.split(',').map(s => s.trim()).filter(Boolean) : [];
    const withoutEtc = selected.filter(t => knownItems.has(t) && !(etcCat?.items.includes(t)));
    onSave([...withoutEtc, ...etcItems]);
  };

  const isDirty = JSON.stringify(selected) !== JSON.stringify(tags) || etcText !== initEtcText;
  const [showCloseWarn, setShowCloseWarn] = useState(false);
  const handleClose = () => {
    if (isDirty) { setShowCloseWarn(true); return; }
    onClose();
  };
  return (
    <Modal onClose={handleClose} title={title} maxWidth={700} sizing="max" headerActions={<>
      <ActionButton variant="primary" onClick={handleSave}>저장</ActionButton>
      <ActionButton variant="secondary" onClick={handleClose}>닫기</ActionButton>
    </>}>
        <div style={{ padding: '0 var(--sp-28) var(--sp-28)' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', border: '1px solid var(--dark)' }}>
            <tbody>
              {categories.map((cat, i) => (
                <tr key={cat.label}>
                  <td style={{ border: '1px solid var(--dark)', padding: 'var(--sp-10) var(--sp-12)', fontWeight: 700, fontSize: 'var(--fs-9-5)', width: 120, verticalAlign: 'top', paddingTop: 14 }}>{cat.label}</td>
                  <td style={{ border: '1px solid var(--dark)', padding: 'var(--sp-10) var(--sp-12)' }}>
                    {cat.label === ETC_LABEL ? (
                      <input
                        value={etcText}
                        onChange={e => setEtcText(e.target.value)}
                        placeholder="직접 입력 (쉼표로 구분)"
                        style={{ width: '100%', padding: '6px 10px', border: '1.5px solid var(--border)', borderRadius: 6, fontSize: 'var(--fs-9)', fontFamily: 'inherit', outline: 'none', background: 'var(--surface)', boxSizing: 'border-box' }}
                      />
                    ) : (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--sp-8) var(--sp-18)' }}>
                        {cat.items.map(item => (
                          <label key={item} style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-5)', fontSize: 'var(--fs-9)', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                            <input type="checkbox" checked={selected.includes(item)} onChange={() => toggle(item)} style={{ accentColor: 'var(--primary)' }} />
                            {item}
                          </label>
                        ))}
                      </div>
                    )}
                    {cat.description && (
                      <div style={{ marginTop: 'var(--sp-6)', fontSize: 'var(--fs-8-5)', color: 'var(--text-muted)' }}>※{cat.description}</div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      <ConfirmDialog open={showCloseWarn} title={title} {...discardProps('닫기')}
        onConfirm={() => { setShowCloseWarn(false); onClose(); }}
        onCancel={() => setShowCloseWarn(false)} />
    </Modal>
  );
};

export const WelfareServicePicker: React.FC<{ categories: WelfareServiceCategoryGroup[]; tags: string[]; editable: boolean; onChange?: (tags: string[]) => void }> = ({ categories, tags, editable, onChange }) => {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--sp-6)', alignItems: 'center' }}>
      {tags.map((t, i) => (
        <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-4)', padding: 'var(--sp-4) var(--sp-10)', borderRadius: 'var(--r-8)', background: 'var(--primary-tint)', color: 'var(--primary)', fontSize: 'var(--fs-8-5)', fontWeight: 600, whiteSpace: 'nowrap' }}>
          {t}
          {editable && onChange && <X size={11} style={{ cursor: 'pointer' }} onClick={() => onChange(tags.filter((_, j) => j !== i))} />}
        </span>
      ))}
      {editable && onChange && (
        <button onClick={() => setOpen(true)}
          style={{ width: 22, height: 22, borderRadius: '50%', border: '1px dashed var(--border-strong)', background: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 'var(--fs-10)', lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>+</button>
      )}
      {tags.length === 0 && !editable && <span style={{ fontSize: 'var(--fs-9)', color: 'var(--text-faint)' }}>—</span>}
      {open && onChange && (
        <WelfareServiceModal categories={categories} tags={tags} onSave={t => { onChange(t); setOpen(false); }} onClose={() => setOpen(false)} />
      )}
    </div>
  );
};

// 사정Assessment 드롭다운(가형/나형과 동일한 하늘색 알약 스타일) - 식사 해결 방법에서도 재사용

// 취침시간 카드와 함께 쓰이는 "식사 해결 방법" - 학생상세정보 기본정보 탭과 사정Assessment 탭이 같은 필드(assessMeal*)를 공유한다
export const MealResolutionFields: React.FC<{
  detail: StudentDetailExtra;
  editMode: boolean;
  setDetail: <K extends keyof StudentDetailExtra>(key: K, value: StudentDetailExtra[K]) => void;
}> = ({ detail, editMode, setDetail }) => (
  <>
    <CardTitle titleExtra={
      <div style={{ display: 'flex', gap: 'var(--sp-6)' }}>
        {MEAL_RATING_OPTIONS.map(opt => {
          const active = detail.assessMealRating === opt;
          return (
            <button key={opt} disabled={!editMode} onClick={() => setDetail('assessMealRating', active ? '' : opt as StudentDetailExtra['assessMealRating'])}
              style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-4)', padding: 'var(--sp-3) var(--sp-10)', borderRadius: 'var(--r-16)', fontSize: 'var(--fs-8)', fontWeight: 700, cursor: editMode ? 'pointer' : 'default', fontFamily: 'inherit', border: `1.5px solid ${active ? 'var(--primary)' : 'var(--gray-200)'}`, background: active ? 'var(--primary-tint)' : 'var(--surface)', color: active ? 'var(--primary)' : 'var(--text-muted)' }}>
              {active && <Check size={11} />}
              {opt}
            </button>
          );
        })}
      </div>
    }>식사 해결 방법</CardTitle>
    <div style={{ display: 'flex', gap: 'var(--sp-20)' }}>
      {([
        { label: '평일 저녁', value: detail.assessMealWeekday, key: 'assessMealWeekday' as const, menuValue: detail.assessMealWeekdayMenuType, menuKey: 'assessMealWeekdayMenuType' as const },
        { label: '주말', value: detail.assessMealWeekend, key: 'assessMealWeekend' as const, menuValue: detail.assessMealWeekendMenuType, menuKey: 'assessMealWeekendMenuType' as const },
        { label: '방학중', value: detail.assessMealVacation, key: 'assessMealVacation' as const, menuValue: detail.assessMealVacationMenuType, menuKey: 'assessMealVacationMenuType' as const },
      ]).map(({ label, value, key, menuValue, menuKey }, idx) => {
        const menuOptions = value === '외부기관 해결' ? ASSESS_MEAL_MENU_OUTSIDE_OPTIONS
          : value === '가정 내 식사' ? ASSESS_MEAL_MENU_HOME_OPTIONS : [];
        return (
          <div key={key} style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 'var(--sp-6)', minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-8)' }}>
              <span style={{ fontSize: 'var(--fs-8)', color: 'var(--text-muted)', width: 52, flexShrink: 0 }}>{label}</span>
              <Select variant="pill" value={value} onChange={v => { setDetail(key, v); setDetail(menuKey, ''); }} style={{ flex: 1, minWidth: 0 }}
                options={[{ value: '', label: '선택' }, ...ASSESS_MEAL_METHOD_OPTIONS.map(o => ({ value: o as string, label: o }))]} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-8)' }}>
              <span style={{ fontSize: 'var(--fs-8)', color: 'var(--text-muted)', width: 52, flexShrink: 0 }}>{idx === 0 ? '메뉴형태' : ''}</span>
              <Select variant="pill" value={menuValue} onChange={v => setDetail(menuKey, v)} disabled={menuOptions.length === 0} style={{ flex: 1, minWidth: 0 }}
                options={[{ value: '', label: '선택' }, ...menuOptions.map(o => ({ value: o as string, label: o }))]} />
            </div>
          </div>
        );
      })}
    </div>
  </>
);

export const SubTabBar: React.FC<{ tabs: string[]; active: string; onChange: (t: string) => void }> = ({ tabs, active, onChange }) => (
  <div style={{ display: 'flex', gap: 'var(--sp-4)', borderBottom: '1px solid var(--border)' }}>
    {tabs.map(t => (
      <button key={t} onClick={() => onChange(t)}
        style={{ padding: 'var(--sp-7) var(--sp-12)', border: 'none', background: 'none', cursor: 'pointer', fontSize: 'var(--fs-9-5)', fontFamily: 'inherit',
          fontWeight: active === t ? 700 : 500, color: active === t ? 'var(--primary)' : 'var(--text-muted)',
          borderBottom: active === t ? '2px solid var(--primary)' : '2px solid transparent', marginBottom: -1 }}>
        {t}
      </button>
    ))}
  </div>
);

export const ProfilePhoto: React.FC<{ path: string; editable: boolean; onPick: (path: string) => void }> = ({ path, editable, onPick }) => {
  const [url, setUrl] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let revoke: string | null = null;
    if (path) {
      readAttachmentBytes(path).then(bytes => {
        if (!bytes) return;
        const ext = path.split('.').pop()?.toLowerCase() || '';
        const mime = ext === 'png' ? 'image/png' : ext === 'gif' ? 'image/gif' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
        const blobUrl = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mime }));
        revoke = blobUrl;
        setUrl(blobUrl);
      });
    } else {
      setUrl(null);
    }
    return () => { if (revoke) URL.revokeObjectURL(revoke); };
  }, [path]);

  const handlePick = async (fileList: FileList | null) => {
    const f = fileList?.[0];
    const p = f && filePathOf(f);
    if (!p) return;
    const saved = await saveAttachment(p);
    if (saved) onPick(saved.storedPath);
  };

  return (
    <div
      onClick={() => editable && inputRef.current?.click()}
      style={{ width: 88, height: 150, flexShrink: 0, borderRadius: 'var(--r-8)', background: 'var(--surface-th)', border: '1px dashed var(--border-strong)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', cursor: editable ? 'pointer' : 'default' }}>
      {url ? <img src={url} alt="프로필" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span style={{ fontSize: 'var(--fs-8)', color: 'var(--text-muted)', textAlign: 'center' }}>프로필<br />사진</span>}
      {editable && <input ref={inputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={e => { handlePick(e.target.files); e.target.value = ''; }} />}
    </div>
  );
};

export const FileUploadField: React.FC<{
  files: { id: string; name: string; storedPath: string }[];
  editable: boolean;
  onAdd: (file: { name: string; path: string }) => void;
  onRemove: (id: string) => void;
  onOpen: (file: { id: string; name: string; storedPath: string }) => void;
  /** 파일이 적어도 이 줄 수만큼은 보이게 빈 줄을 채운다 (기본 1줄) */
  minRows?: number;
}> = ({ files, editable, onAdd, onRemove, onOpen, minRows = 1 }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const handleFiles = (fileList: FileList | null) => {
    if (!fileList) return;
    Array.from(fileList).forEach(f => {
      const p = filePathOf(f);
      if (p) onAdd({ name: f.name, path: p });
    });
  };
  const rowS: React.CSSProperties = {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 'var(--sp-8) var(--sp-12)', fontSize: 'var(--fs-9-5)',
    background: 'var(--surface-th)', border: '1px solid var(--border)', borderRadius: 'var(--r-8)',
  };
  return (
    <div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-6)' }}>
        {files.map((f, i) => (
          <div key={f.id}
            onDragOver={e => editable && e.preventDefault()}
            onDrop={e => { if (!editable) return; e.preventDefault(); handleFiles(e.dataTransfer.files); }}
            style={{ ...rowS, color: 'var(--text)' }}>
            <span onClick={() => onOpen(f)} style={{ cursor: 'pointer', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: 'var(--sp-6)', minWidth: 0 }}>
              <FileText size={13} style={{ flexShrink: 0 }} />{f.name}
            </span>
            {editable && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-10)', flexShrink: 0 }}>
                <span onClick={() => inputRef.current?.click()} style={{ cursor: 'pointer', color: 'var(--text-muted)' }}>파일 끌어놓기 / 업로드</span>
                <RemoveButton onClick={() => onRemove(f.id)} size={12} />
              </div>
            )}
          </div>
        ))}
        {/* 자리가 비어 보이지 않게 minRows까지 빈 줄을 채운다. 빈 줄도 그대로 업로드 자리로 쓴다 */}
        {Array.from({ length: Math.max(0, minRows - files.length) }, (_, i) => (
          <div key={`empty-${i}`}
            onDragOver={e => editable && e.preventDefault()}
            onDrop={e => { if (!editable) return; e.preventDefault(); handleFiles(e.dataTransfer.files); }}
            onClick={() => editable && inputRef.current?.click()}
            style={{ ...rowS, cursor: editable ? 'pointer' : 'default', color: 'var(--text-muted)' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-6)' }}><FileText size={13} />첨부된 파일 없음</span>
            {editable && <span>파일 끌어놓기 / 업로드</span>}
          </div>
        ))}
      </div>
      {/* 파일이 하나라도 있으면 아래에 추가 버튼을 둔다 (빈 줄이 없을 때도 계속 올릴 수 있게) */}
      {editable && files.length >= 1 && (
        <button type="button" onClick={() => inputRef.current?.click()}
          style={{ marginTop: 'var(--sp-6)', display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-4)', padding: 'var(--sp-5) var(--sp-12)', border: '1px dashed var(--border-strong-alt)', borderRadius: 'var(--r-8)', background: 'var(--surface)', color: 'var(--text-muted)', fontSize: 'var(--fs-9)', cursor: 'pointer', fontFamily: 'inherit' }}>
          + 첨부 추가
        </button>
      )}
      {editable && <input ref={inputRef} type="file" multiple style={{ display: 'none' }} onChange={e => { handleFiles(e.target.files); e.target.value = ''; }} />}
    </div>
  );
};

