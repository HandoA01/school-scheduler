import React, { useRef, useState, useEffect } from 'react';
import { FileText, ChevronDown } from 'lucide-react';
import { saveAttachment, openAttachment } from '../../../lib/storage';
import RemoveButton from '../../ui/RemoveButton';
import { EMPTY_HOME_VISIT_FORM } from '../../../constants/homeVisit';
import {
  HOUSING_OWNERSHIP_OPTIONS, HOUSING_TYPE_OPTIONS, HOUSING_CLEANLINESS_OPTIONS, HOUSING_CLEANLINESS_DANGER,
  STUDY_ENV_OPTIONS, STUDY_ENV_DANGER, ROOM_LOCATION_OPTIONS,
  MEAL_RATING_OPTIONS, ASSESS_MEAL_METHOD_OPTIONS, ASSESS_MEAL_MENU_OUTSIDE_OPTIONS, ASSESS_MEAL_MENU_HOME_OPTIONS,
  ASSESS_AFTER_SCHOOL_OPTIONS, ASSESS_HOME_ALONE_COMPANION_OPTIONS,
  FAMILY_NEEDS_OPTIONS, INITIAL_RESULT_ACTION_OPTIONS,
} from '../../../constants/homeVisit';

export type HomeVisitForm = typeof EMPTY_HOME_VISIT_FORM;

export interface SectionProps {
  form: HomeVisitForm;
  set: <K extends keyof HomeVisitForm>(key: K, value: HomeVisitForm[K]) => void;
}

export const lS: React.CSSProperties = { fontSize: 12, fontWeight: 600, color: 'var(--gray-700)', marginBottom: 6, display: 'block' };
export const iS: React.CSSProperties = {
  width: '100%', padding: '5px 12px', border: '1.5px solid var(--border)',
  borderRadius: 8, fontSize: 12, fontFamily: 'inherit', outline: 'none',
  background: 'var(--surface)', boxSizing: 'border-box' as const,
};
export const taS: React.CSSProperties = { ...iS, padding: '4px 10px', fontSize: 10.5, minHeight: 64, resize: 'vertical', lineHeight: 1.5 };

// 사람이 직접 타이핑하는 입력칸(선택형 칩의 비활성 배경색과 동일하게 맞춤) — iS/taS와 함께 스프레드해서 사용
export const grayInputStyle: React.CSSProperties = { background: 'var(--surface-2)', border: '1.5px solid var(--border)' };

// 학생 상세정보(사정 섹션)와 동일한 하늘색 알약 드롭다운 스타일
export const pillSelectS: React.CSSProperties = { padding: '4px 10px', fontSize: 9.5, fontWeight: 600, border: 'none', borderRadius: 8, background: 'var(--primary-tint)', color: 'var(--primary)', cursor: 'pointer', fontFamily: 'inherit', outline: 'none' };

export const chipStyle = (active: boolean, danger: boolean): React.CSSProperties => ({
  padding: '5px 10px', borderRadius: 14, fontSize: 10.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
  whiteSpace: 'nowrap',
  border: `1.5px solid ${active ? (danger ? 'var(--danger)' : 'var(--program)') : 'var(--border)'}`,
  background: active ? (danger ? '#fef2f2' : '#e7edff') : 'var(--surface)',
  color: active ? (danger ? 'var(--danger)' : 'var(--program)') : 'var(--text-light)',
});

export const MultiToggle: React.FC<{ options: string[]; value: string[]; onChange: (v: string[]) => void; danger?: string[] }> = ({ options, value, onChange, danger = [] }) => (
  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
    {options.map(opt => {
      const active = value.includes(opt);
      return (
        <button key={opt} onClick={() => onChange(active ? value.filter(v => v !== opt) : [...value, opt])} style={chipStyle(active, danger.includes(opt))}>
          {opt}
        </button>
      );
    })}
  </div>
);

export const SingleToggle: React.FC<{ options: string[]; value: string; onChange: (v: string) => void; danger?: string[] }> = ({ options, value, onChange, danger = [] }) => (
  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
    {options.map(opt => {
      const active = value === opt;
      return (
        <button key={opt} onClick={() => onChange(active ? '' : opt)} style={chipStyle(active, danger.includes(opt))}>
          {opt}
        </button>
      );
    })}
  </div>
);

// 라벨 옆 "?" 아이콘을 누르면 설명이 뜨는 툴팁 (예: 주방 내부/외부 구분 기준 설명)
export const InfoTooltip: React.FC<{ text: string }> = ({ text }) => {
  const [show, setShow] = useState(false);
  return (
    <span style={{ position: 'relative', display: 'inline-flex' }}>
      <button type="button" onClick={() => setShow(p => !p)} onBlur={() => setShow(false)}
        style={{ width: 16, height: 16, borderRadius: '50%', border: '1px solid var(--text-light)', background: 'var(--surface)', color: 'var(--text-light)', fontSize: 9, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, lineHeight: 1, fontFamily: 'inherit' }}>
        ?
      </button>
      {show && (
        <div style={{ position: 'absolute', top: '130%', left: 0, zIndex: 50, background: 'var(--dark)', color: 'var(--on-primary)', fontSize: 9, padding: '6px 10px', borderRadius: 6, whiteSpace: 'nowrap', boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}>
          {text}
        </div>
      )}
    </span>
  );
};

// 선택항목(칩) 앞에 라벨을 같은 줄 왼쪽에 붙여서 보여주는 행
// 라벨을 고정폭으로 줘야 줄마다 글자수가 달라도 그 뒤 선택칸 그리드가 항상 같은 x좌표에서 시작한다.
// width는 한 구역 안에서 라벨 길이가 들쭉날쭉할 때만 넓게 주면 되고(기본 150),
// 주거환경처럼 라벨이 전부 4글자로 고정폭이면 폭을 줄여야 라벨-버튼 간격이 벌어져 보이지 않는다.
export const LabeledRow: React.FC<{ label: string; children: React.ReactNode; width?: number }> = ({ label, children, width = 150 }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
    <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--gray-700)', flexShrink: 0, width, whiteSpace: 'nowrap' as const }}>{label}</span>
    <div style={{ flex: 1 }}>{children}</div>
  </div>
);

// 내부/외부처럼 옵션이 2개뿐인 선택 — 겉모습은 SingleToggle 칩과 같게(내부=파랑, 외부=빨강) 하되
// 네이티브 select의 브라우저 기본 화살표가 커스텀 화살표와 겹쳐 보이는 문제를 피하려고 직접 만든 드롭다운을 쓴다.
export const RoomLocationSelect: React.FC<{ value: string; onChange: (v: string) => void }> = ({ value, onChange }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const isInside = value === '내부';
  const isOutside = value === '외부';
  const color = isInside ? 'var(--program)' : isOutside ? 'var(--danger)' : 'var(--text-light)';
  const border = isInside ? 'var(--program)' : isOutside ? 'var(--danger)' : 'var(--border)';
  const bg = isInside ? '#e7edff' : isOutside ? '#fef2f2' : 'var(--surface)';

  return (
    <div ref={ref} style={{ position: 'relative', display: 'inline-block' }}>
      <button type="button" onClick={() => setOpen(p => !p)}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '5px 8px 5px 10px', borderRadius: 14, fontSize: 10.5, fontWeight: 700, fontFamily: 'inherit', border: `1.5px solid ${border}`, background: bg, color, cursor: 'pointer' }}>
        {value || '선택'}
        <ChevronDown size={12} />
      </button>
      {open && (
        <div style={{ position: 'absolute', top: 'calc(100% + 4px)', left: 0, zIndex: 30, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 10px)', boxShadow: '0 4px 12px rgba(0,0,0,0.12)', overflow: 'hidden', minWidth: 68 }}>
          {ROOM_LOCATION_OPTIONS.map(o => (
            <div key={o} onClick={() => { onChange(o); setOpen(false); }}
              style={{ padding: '7px 12px', fontSize: 10, fontWeight: 600, cursor: 'pointer', color: o === '내부' ? 'var(--program)' : 'var(--danger)' }}
              onMouseEnter={e => { e.currentTarget.style.background = '#f5f5f7'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'var(--surface)'; }}>
              {o}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ─── 첨부파일 ─────────────────────────────────────────────────────────────────

export const AttachmentsField: React.FC<SectionProps> = ({ form, set }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const attachments = form.attachments ?? [];

  const handleAddAttachment = async (fileList: FileList | null) => {
    if (!fileList) return;
    const added: NonNullable<HomeVisitForm['attachments']> = [];
    for (const f of Array.from(fileList)) {
      const p = (f as any).path;
      if (!p) continue;
      const saved = await saveAttachment(p);
      if (saved) added.push({ id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name: saved.name, storedPath: saved.storedPath });
    }
    if (added.length) set('attachments', [...attachments, ...added]);
  };
  const removeAttachment = (id: string) => set('attachments', attachments.filter(f => f.id !== id));

  return (
    <div>
      <div
        onDragOver={e => e.preventDefault()}
        onDrop={e => { e.preventDefault(); handleAddAttachment(e.dataTransfer.files); }}
        onClick={() => fileInputRef.current?.click()}
        style={{ background: '#F5F7FF', border: '1px solid var(--border)', borderRadius: 12, padding: '10px 16px', textAlign: 'center', cursor: 'pointer' }}>
        <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>클릭하여 업로드하거나 드래그 앤 드롭</div>
        <div style={{ fontSize: 9, color: 'var(--text-light)', marginTop: 2 }}>PDF, JPG, PNG · 최대 20MB</div>
      </div>
      <input ref={fileInputRef} type="file" multiple style={{ display: 'none' }} onChange={e => { handleAddAttachment(e.target.files); e.target.value = ''; }} />
      {attachments.length > 0 && (
        <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {attachments.map(f => (
            <div key={f.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 9 }}>
              <span onClick={() => openAttachment(f.storedPath)} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, color: 'var(--gray-700)' }}>
                <FileText size={13} />{f.name}
              </span>
              <RemoveButton onClick={() => removeAttachment(f.id)} size={12} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ─── 2. 주거환경 ──────────────────────────────────────────────────────────────

export const HousingSection: React.FC<SectionProps> = ({ form, set }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
    <LabeledRow label="소유형태" width={76}>
      <SingleToggle options={HOUSING_OWNERSHIP_OPTIONS} value={form.housingOwnership ?? ''} onChange={v => set('housingOwnership', v)} />
    </LabeledRow>
    <LabeledRow label="주택유형" width={76}>
      <SingleToggle options={HOUSING_TYPE_OPTIONS} value={form.housingType ?? ''} onChange={v => set('housingType', v)} />
    </LabeledRow>
    <LabeledRow label="주거시설" width={76}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>평수(약)</span>
        <input value={form.housingPyeong ?? ''} onChange={e => set('housingPyeong', e.target.value)} placeholder="00" style={{ ...iS, ...grayInputStyle, width: 60, fontSize: 10.5, padding: '4px 10px' }} />
        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>평</span>
        <InfoTooltip text="1. 거실 겸 주방   2. 거실, 주방 독립" />
        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>방</span>
        <input value={form.housingRoomCount ?? ''} onChange={e => set('housingRoomCount', e.target.value)} placeholder="0" style={{ ...iS, ...grayInputStyle, width: 50, fontSize: 10.5, padding: '4px 10px' }} />
        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>개</span>
        <span style={{ fontSize: 11, color: 'var(--text-muted)', marginLeft: 8 }}>주방</span>
        <RoomLocationSelect value={form.kitchenLocation ?? ''} onChange={v => set('kitchenLocation', v)} />
        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>욕실</span>
        <RoomLocationSelect value={form.bathLocation ?? ''} onChange={v => set('bathLocation', v)} />
        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>화장실</span>
        <RoomLocationSelect value={form.toiletLocation ?? ''} onChange={v => set('toiletLocation', v)} />
      </div>
    </LabeledRow>
    <LabeledRow label="청결상태" width={76}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <SingleToggle options={HOUSING_CLEANLINESS_OPTIONS} value={form.housingCleanliness ?? ''} onChange={v => set('housingCleanliness', v)} danger={HOUSING_CLEANLINESS_DANGER} />
        {form.housingCleanliness === '불량' && (
          <input value={form.housingCleanlinessDetail ?? ''} onChange={e => set('housingCleanlinessDetail', e.target.value)}
            placeholder="불량 상태작성: 곰팡이, 쓰레기더미" style={{ ...iS, ...grayInputStyle, flex: 1, minWidth: 200, fontSize: 10.5, padding: '4px 10px' }} />
        )}
      </div>
    </LabeledRow>
    <LabeledRow label="공부환경" width={76}>
      <MultiToggle options={STUDY_ENV_OPTIONS} value={form.studyEnvironment ?? []} onChange={v => set('studyEnvironment', v)} danger={STUDY_ENV_DANGER} />
    </LabeledRow>
    <LabeledRow label="특이사항" width={76}>
      <input value={form.housingNote ?? ''} onChange={e => set('housingNote', e.target.value)} placeholder="가정 내 특이한 점, 주변환경, 대중교통 접근성 등 기술" style={{ ...iS, ...grayInputStyle, fontSize: 10.5, padding: '4px 10px' }} />
    </LabeledRow>
  </div>
);

// ─── 현장 사진 ────────────────────────────────────────────────────────────────

export const SitePhotosField: React.FC<SectionProps> = ({ form, set }) => {
  const photoInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const sitePhotos = form.sitePhotos ?? [null, null, null, null];

  const handleSetPhoto = async (idx: number, fileList: FileList | null) => {
    const f = fileList?.[0];
    const p = f && (f as any).path;
    if (!p) return;
    const saved = await saveAttachment(p);
    if (!saved) return;
    const next = [...sitePhotos];
    next[idx] = { id: `photo-${Date.now()}-${idx}`, name: saved.name, storedPath: saved.storedPath };
    set('sitePhotos', next);
  };
  const removePhoto = (idx: number) => {
    const next = [...sitePhotos];
    next[idx] = null;
    set('sitePhotos', next);
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
      {sitePhotos.map((photo, i) => (
        <div key={i} style={{ aspectRatio: '1', display: 'flex' }}>
          {photo ? (
            <div style={{ position: 'relative', flex: 1, border: '1px solid var(--border)', borderRadius: 10, padding: '8px 6px', textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span onClick={() => openAttachment(photo.storedPath)} style={{ cursor: 'pointer', fontSize: 9, color: 'var(--gray-700)', wordBreak: 'break-all' }}>{photo.name}</span>
              <RemoveButton onClick={() => removePhoto(i)} size={12} style={{ position: 'absolute', top: 4, right: 4 }} />
            </div>
          ) : (
            <div onClick={() => photoInputRefs.current[i]?.click()}
              style={{ flex: 1, background: 'var(--surface-2)', border: '1px dashed var(--border)', borderRadius: 10, textAlign: 'center', cursor: 'pointer', color: 'var(--text-light)', fontSize: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              사진 {i + 1}
            </div>
          )}
          <input ref={el => { photoInputRefs.current[i] = el; }} type="file" accept="image/*" style={{ display: 'none' }}
            onChange={e => { handleSetPhoto(i, e.target.files); e.target.value = ''; }} />
        </div>
      ))}
    </div>
  );
};

// ─── 취침시간 ─────────────────────────────────────────────────────────────────
// 학생 상세정보 값을 초기값으로 채우되(HomeVisitDetail.tsx의 selectStudent 참고), 이 방문기록 안에서는 독립적으로 수정 가능

export const BedtimeSection: React.FC<SectionProps> = ({ form, set }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>취침</span>
    <input value={form.bedTime ?? ''} onChange={e => set('bedTime', e.target.value)} placeholder="23:30" style={{ ...iS, ...grayInputStyle, width: 90, fontSize: 10.5, padding: '4px 10px', textAlign: 'center' }} />
    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>~ 기상</span>
    <input value={form.wakeTime ?? ''} onChange={e => set('wakeTime', e.target.value)} placeholder="07:00" style={{ ...iS, ...grayInputStyle, width: 90, fontSize: 10.5, padding: '4px 10px', textAlign: 'center' }} />
  </div>
);

// ─── 방과후 보호 ───────────────────────────────────────────────────────────────

export const AfterSchoolSection: React.FC<SectionProps> = ({ form, set }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
    <div style={{ display: 'flex', gap: 12 }}>
      <span style={{ flex: 2, textAlign: 'center', padding: '4px 10px', borderRadius: 8, background: 'var(--primary-tint)', color: 'var(--primary)', fontSize: 9.5, fontWeight: 700 }}>외부 기관 보호</span>
      <span style={{ flex: 1, textAlign: 'center', padding: '4px 10px', borderRadius: 8, background: 'var(--primary-tint)', color: 'var(--primary)', fontSize: 9.5, fontWeight: 700 }}>자택 체류</span>
    </div>
    <div style={{ display: 'flex', gap: 12 }}>
      <div style={{ flex: 2, minWidth: 0, display: 'flex', gap: 16 }}>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 9, color: 'var(--text-muted)', flexShrink: 0, whiteSpace: 'nowrap' }}>주 이용기관(1순위)</span>
          <select value={form.afterSchoolPrimary ?? ''} onChange={e => set('afterSchoolPrimary', e.target.value)} style={{ ...pillSelectS, flex: 1, minWidth: 0 }}>
            <option value="">선택</option>
            {ASSESS_AFTER_SCHOOL_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        </div>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 9, color: 'var(--text-muted)', flexShrink: 0, whiteSpace: 'nowrap' }}>주 이용기관(2순위)</span>
          <select value={form.afterSchoolSecondary ?? ''} onChange={e => set('afterSchoolSecondary', e.target.value)} style={{ ...pillSelectS, flex: 1, minWidth: 0 }}>
            <option value="">선택</option>
            {ASSESS_AFTER_SCHOOL_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        </div>
      </div>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 9, color: 'var(--text-muted)', flexShrink: 0, whiteSpace: 'nowrap' }}>자택 체류시 동반자</span>
        <select value={form.homeAloneCompanion ?? ''} onChange={e => set('homeAloneCompanion', e.target.value)} style={{ ...pillSelectS, flex: 1, minWidth: 0 }}>
          <option value="">선택</option>
          {ASSESS_HOME_ALONE_COMPANION_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
        </select>
      </div>
    </div>
  </div>
);

// ─── 식사 해결 방법 ────────────────────────────────────────────────────────────

const MEAL_ROWS = [
  { label: '평일 저녁', key: 'mealWeekday' as const, menuKey: 'mealWeekdayMenuType' as const },
  { label: '주말', key: 'mealWeekend' as const, menuKey: 'mealWeekendMenuType' as const },
  { label: '방학중', key: 'mealVacation' as const, menuKey: 'mealVacationMenuType' as const },
];

// Box의 titleExtra로 넘겨서 "식사 해결 방법" 글자 바로 옆에 붙인다
export const MealRatingChips: React.FC<SectionProps> = ({ form, set }) => (
  <div style={{ display: 'flex', gap: 6 }}>
    {MEAL_RATING_OPTIONS.map(opt => {
      const active = form.mealRating === opt;
      return (
        <button key={opt} onClick={() => set('mealRating', active ? '' : opt)} style={{ ...chipStyle(active, false), padding: '3px 10px', fontSize: 9.5 }}>
          {opt}
        </button>
      );
    })}
  </div>
);

export const MealSection: React.FC<SectionProps> = ({ form, set }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
    <div style={{ display: 'flex', gap: 20 }}>
      {MEAL_ROWS.map(({ label, key, menuKey }, idx) => {
        const value = form[key] ?? '';
        const menuValue = form[menuKey] ?? '';
        const menuOptions = value === '외부기관 해결' ? ASSESS_MEAL_MENU_OUTSIDE_OPTIONS
          : value === '가정 내 식사' ? ASSESS_MEAL_MENU_HOME_OPTIONS : [];
        return (
          <div key={key} style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 9, color: 'var(--text-muted)', width: 52, flexShrink: 0 }}>{label}</span>
              <select value={value} onChange={e => { set(key, e.target.value); set(menuKey, ''); }} style={{ ...pillSelectS, flex: 1, minWidth: 0 }}>
                <option value="">선택</option>
                {ASSESS_MEAL_METHOD_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 9, color: 'var(--text-muted)', width: 52, flexShrink: 0 }}>{idx === 0 ? '메뉴형태' : ''}</span>
              <select value={menuValue} onChange={e => set(menuKey, e.target.value)} disabled={menuOptions.length === 0}
                style={{ ...pillSelectS, flex: 1, minWidth: 0, opacity: menuOptions.length === 0 ? 0.5 : 1 }}>
                <option value="">선택</option>
                {menuOptions.map(o => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
          </div>
        );
      })}
    </div>
  </div>
);

// ─── 5. 가정 내 생활 모습 및 보호자 요청사항 ───────────────────────────────────

export const FamilySection: React.FC<SectionProps> = ({ form, set }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
    <div>
      <label style={lS}>가정 내 학생의 모습, 표현하는 감정</label>
      <textarea value={form.familyMood ?? ''} onChange={e => set('familyMood', e.target.value)} rows={1} style={{ ...taS, ...grayInputStyle, minHeight: 0 }} />
    </div>
    <div>
      <label style={lS}>
        가족이 원하는 도움{' '}
        <span style={{ fontWeight: 400, fontSize: 9.5, color: 'var(--text-light)' }}>(보호자가 느끼는 자녀의 가장 큰 어려움 및 학교에 바라는 점)</span>
      </label>
      <MultiToggle options={FAMILY_NEEDS_OPTIONS} value={form.familyNeeds ?? []} onChange={v => set('familyNeeds', v)} />
      <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 10, marginBottom: 4 }}>
        상세 서술: <span style={{ color: 'var(--text-light)' }}>(위 체크된 내용을 바탕으로 구체적인 상황 및 보호자의 주요 발언 기재)</span>
      </div>
      <textarea value={form.familyNeedsDetail ?? ''} onChange={e => set('familyNeedsDetail', e.target.value)}
        style={{ ...taS, ...grayInputStyle, minHeight: 54 }} />
    </div>
  </div>
);

// ─── 6. 방문자 의견 ───────────────────────────────────────────────────────────

export const OpinionSection: React.FC<SectionProps> = ({ form, set }) => (
  <textarea value={form.visitorOpinion ?? ''} onChange={e => set('visitorOpinion', e.target.value)} style={{ ...taS, ...grayInputStyle, minHeight: 54 }} />
);

// ─── 가정방문 결과 조치사항 ───────────────────────────────────────────────────

export const ResultActionsSection: React.FC<SectionProps> = ({ form, set }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
    <MultiToggle options={INITIAL_RESULT_ACTION_OPTIONS} value={form.resultActions ?? []} onChange={v => set('resultActions', v)} />
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>추후 재방문 예정일</span>
      <input type="date" value={form.nextVisitDate ?? ''} onChange={e => { set('nextVisitDate', e.target.value); set('noNextVisitPlanned', false); }}
        style={{ ...iS, ...grayInputStyle, width: 170 }} disabled={!!form.noNextVisitPlanned} />
      <button onClick={() => { set('noNextVisitPlanned', !form.noNextVisitPlanned); if (!form.noNextVisitPlanned) set('nextVisitDate', ''); }}
        style={chipStyle(!!form.noNextVisitPlanned, false)}>
        재방문 계획 없음
      </button>
    </div>
  </div>
);
