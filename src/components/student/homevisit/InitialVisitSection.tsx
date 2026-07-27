import React, { useRef } from 'react';
import { FileText, X } from 'lucide-react';
import { saveAttachment, openAttachment } from '../../../lib/storage';
import { EMPTY_HOME_VISIT_FORM } from '../../../constants/homeVisit';
import {
  HOUSING_OWNERSHIP_OPTIONS, HOUSING_TYPE_OPTIONS, HOUSING_CLEANLINESS_OPTIONS, HOUSING_CLEANLINESS_DANGER,
  STUDY_ENV_OPTIONS, STUDY_ENV_DANGER, ROOM_LOCATION_OPTIONS,
  AFTER_SCHOOL_OPTIONS, HOME_ALONE_COMPANION_OPTIONS,
  MEAL_OPTIONS, MEAL_TYPE_OPTIONS, FAMILY_NEEDS_OPTIONS, INITIAL_RESULT_ACTION_OPTIONS,
} from '../../../constants/homeVisit';

export type HomeVisitForm = typeof EMPTY_HOME_VISIT_FORM;

export interface SectionProps {
  form: HomeVisitForm;
  set: <K extends keyof HomeVisitForm>(key: K, value: HomeVisitForm[K]) => void;
}

export const lS: React.CSSProperties = { fontSize: 15, fontWeight: 600, color: '#374151', marginBottom: 6, display: 'block' };
export const iS: React.CSSProperties = {
  width: '100%', padding: '5px 12px', border: '1.5px solid #e5e7eb',
  borderRadius: 8, fontSize: 15, fontFamily: 'inherit', outline: 'none',
  background: '#fff', boxSizing: 'border-box' as const,
};
export const taS: React.CSSProperties = { ...iS, padding: '4px 10px', fontSize: 13.5, minHeight: 64, resize: 'vertical', lineHeight: 1.5 };

// 사람이 직접 타이핑하는 입력칸(선택형 칩의 비활성 배경색과 동일하게 맞춤) — iS/taS와 함께 스프레드해서 사용
export const grayInputStyle: React.CSSProperties = { background: '#f9fafb', border: '1.5px solid #e5e7eb' };

export const chipStyle = (active: boolean, danger: boolean): React.CSSProperties => ({
  padding: '5px 10px', borderRadius: 14, fontSize: 13.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
  whiteSpace: 'nowrap',
  border: `1.5px solid ${active ? (danger ? '#ef4444' : '#3b5bdb') : '#e5e7eb'}`,
  background: active ? (danger ? '#fef2f2' : '#e7edff') : '#fff',
  color: active ? (danger ? '#ef4444' : '#3b5bdb') : '#9ca3af',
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

export const SingleToggle: React.FC<{ options: string[]; value: string; onChange: (v: string) => void }> = ({ options, value, onChange }) => (
  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
    {options.map(opt => {
      const active = value === opt;
      return (
        <button key={opt} onClick={() => onChange(active ? '' : opt)} style={chipStyle(active, false)}>
          {opt}
        </button>
      );
    })}
  </div>
);

// 선택항목(칩) 앞에 라벨을 같은 줄 왼쪽에 붙여서 보여주는 행
// 라벨을 고정폭으로 줘야 줄마다 글자수가 달라도 그 뒤 선택칸 그리드가 항상 같은 x좌표에서 시작한다
export const LabeledRow: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
    <span style={{ fontSize: 15, fontWeight: 600, color: '#374151', flexShrink: 0, width: 150, whiteSpace: 'nowrap' as const }}>{label}</span>
    <div style={{ flex: 1 }}>{children}</div>
  </div>
);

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
        style={{ background: '#F5F7FF', border: '1px solid #E7E7ED', borderRadius: 12, padding: '10px 16px', textAlign: 'center', cursor: 'pointer' }}>
        <div style={{ fontSize: 13, color: '#6B7280' }}>클릭하여 업로드하거나 드래그 앤 드롭</div>
        <div style={{ fontSize: 12, color: '#9ca3af', marginTop: 2 }}>PDF, JPG, PNG · 최대 20MB</div>
      </div>
      <input ref={fileInputRef} type="file" multiple style={{ display: 'none' }} onChange={e => { handleAddAttachment(e.target.files); e.target.value = ''; }} />
      {attachments.length > 0 && (
        <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {attachments.map(f => (
            <div key={f.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '7px 10px', border: '1px solid #E7E7ED', borderRadius: 7, fontSize: 12 }}>
              <span onClick={() => openAttachment(f.storedPath)} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, color: '#374151' }}>
                <FileText size={13} />{f.name}
              </span>
              <button onClick={() => removeAttachment(f.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#bbb', display: 'flex' }}>
                <X size={12} />
              </button>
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
    <LabeledRow label="소유형태">
      <SingleToggle options={HOUSING_OWNERSHIP_OPTIONS} value={form.housingOwnership ?? ''} onChange={v => set('housingOwnership', v)} />
    </LabeledRow>
    <LabeledRow label="주택유형">
      <SingleToggle options={HOUSING_TYPE_OPTIONS} value={form.housingType ?? ''} onChange={v => set('housingType', v)} />
    </LabeledRow>
    <LabeledRow label="청결상태">
      <MultiToggle options={HOUSING_CLEANLINESS_OPTIONS} value={form.housingCleanliness ?? []} onChange={v => set('housingCleanliness', v)} danger={HOUSING_CLEANLINESS_DANGER} />
    </LabeledRow>
    <LabeledRow label="공부환경">
      <MultiToggle options={STUDY_ENV_OPTIONS} value={form.studyEnvironment ?? []} onChange={v => set('studyEnvironment', v)} danger={STUDY_ENV_DANGER} />
    </LabeledRow>
    <div>
      <label style={lS}>주거시설</label>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <span style={{ fontSize: 14, color: '#6b7280' }}>평수(약)</span>
        <input value={form.housingPyeong ?? ''} onChange={e => set('housingPyeong', e.target.value)} placeholder="00" style={{ ...iS, ...grayInputStyle, width: 70, fontSize: 13.5, padding: '4px 10px' }} />
        <span style={{ fontSize: 14, color: '#6b7280' }}>평 · 방</span>
        <input value={form.housingRoomCount ?? ''} onChange={e => set('housingRoomCount', e.target.value)} placeholder="0" style={{ ...iS, ...grayInputStyle, width: 60, fontSize: 13.5, padding: '4px 10px' }} />
        <span style={{ fontSize: 14, color: '#6b7280' }}>개</span>
        <input value={form.housingRoomDetail ?? ''} onChange={e => set('housingRoomDetail', e.target.value)} placeholder="예) 주방,거실 각 1개 / 거실 없는 주방" style={{ ...iS, ...grayInputStyle, flex: 1, minWidth: 160, fontSize: 13.5, padding: '4px 10px' }} />
      </div>
      <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', marginTop: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 14, color: '#6b7280' }}>주방</span>
          <SingleToggle options={ROOM_LOCATION_OPTIONS} value={form.kitchenLocation ?? ''} onChange={v => set('kitchenLocation', v)} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 14, color: '#6b7280' }}>욕실</span>
          <SingleToggle options={ROOM_LOCATION_OPTIONS} value={form.bathLocation ?? ''} onChange={v => set('bathLocation', v)} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 14, color: '#6b7280' }}>화장실</span>
          <SingleToggle options={ROOM_LOCATION_OPTIONS} value={form.toiletLocation ?? ''} onChange={v => set('toiletLocation', v)} />
        </div>
      </div>
    </div>
    <LabeledRow label="특이사항">
      <input value={form.housingNote ?? ''} onChange={e => set('housingNote', e.target.value)} placeholder="가정 내 특이한 점, 주변환경, 대중교통 접근성 등 기술" style={{ ...iS, ...grayInputStyle, fontSize: 13.5, padding: '4px 10px' }} />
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
            <div style={{ position: 'relative', flex: 1, border: '1px solid #E7E7ED', borderRadius: 10, padding: '8px 6px', textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span onClick={() => openAttachment(photo.storedPath)} style={{ cursor: 'pointer', fontSize: 11, color: '#374151', wordBreak: 'break-all' }}>{photo.name}</span>
              <button onClick={() => removePhoto(i)} style={{ position: 'absolute', top: 4, right: 4, background: 'none', border: 'none', cursor: 'pointer', color: '#bbb', display: 'flex' }}>
                <X size={12} />
              </button>
            </div>
          ) : (
            <div onClick={() => photoInputRefs.current[i]?.click()}
              style={{ flex: 1, background: '#f9fafb', border: '1px dashed #E7E7ED', borderRadius: 10, textAlign: 'center', cursor: 'pointer', color: '#9ca3af', fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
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

// ─── 3. 방과후 보호 ───────────────────────────────────────────────────────────

export const AfterSchoolSection: React.FC<SectionProps> = ({ form, set }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
    <LabeledRow label="주 이용기관(1순위)">
      <SingleToggle options={AFTER_SCHOOL_OPTIONS} value={form.afterSchoolPrimary ?? ''} onChange={v => set('afterSchoolPrimary', v)} />
    </LabeledRow>
    <LabeledRow label="주 이용기관(2순위)">
      <SingleToggle options={AFTER_SCHOOL_OPTIONS} value={form.afterSchoolSecondary ?? ''} onChange={v => set('afterSchoolSecondary', v)} />
    </LabeledRow>
    <LabeledRow label="자택 체류 시 동반자">
      <SingleToggle options={HOME_ALONE_COMPANION_OPTIONS} value={form.homeAloneCompanion ?? ''} onChange={v => set('homeAloneCompanion', v)} />
    </LabeledRow>
  </div>
);

// ─── 4. 식사 해결 방법 ─────────────────────────────────────────────────────────

export const MealSection: React.FC<SectionProps> = ({ form, set }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
    <LabeledRow label="평일 저녁">
      <SingleToggle options={MEAL_OPTIONS} value={form.mealWeekday ?? ''} onChange={v => set('mealWeekday', v)} />
    </LabeledRow>
    <LabeledRow label="주말 식사 해결방식">
      <SingleToggle options={MEAL_OPTIONS} value={form.mealWeekend ?? ''} onChange={v => set('mealWeekend', v)} />
    </LabeledRow>
    <LabeledRow label="방학중">
      <SingleToggle options={MEAL_OPTIONS} value={form.mealVacation ?? ''} onChange={v => set('mealVacation', v)} />
    </LabeledRow>
    <LabeledRow label="메뉴형태">
      <SingleToggle options={MEAL_TYPE_OPTIONS} value={form.mealType ?? ''} onChange={v => set('mealType', v)} />
    </LabeledRow>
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
        <span style={{ fontWeight: 400, fontSize: 12.5, color: '#9ca3af' }}>(보호자가 느끼는 자녀의 가장 큰 어려움 및 학교에 바라는 점)</span>
      </label>
      <MultiToggle options={FAMILY_NEEDS_OPTIONS} value={form.familyNeeds ?? []} onChange={v => set('familyNeeds', v)} />
      <div style={{ fontSize: 13, color: '#6b7280', marginTop: 10, marginBottom: 4 }}>
        상세 서술: <span style={{ color: '#9ca3af' }}>(위 체크된 내용을 바탕으로 구체적인 상황 및 보호자의 주요 발언 기재)</span>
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
      <span style={{ fontSize: 14, color: '#6b7280' }}>추후 재방문 예정일</span>
      <input type="date" value={form.nextVisitDate ?? ''} onChange={e => { set('nextVisitDate', e.target.value); set('noNextVisitPlanned', false); }}
        style={{ ...iS, ...grayInputStyle, width: 170 }} disabled={!!form.noNextVisitPlanned} />
      <button onClick={() => { set('noNextVisitPlanned', !form.noNextVisitPlanned); if (!form.noNextVisitPlanned) set('nextVisitDate', ''); }}
        style={chipStyle(!!form.noNextVisitPlanned, false)}>
        재방문 계획 없음
      </button>
    </div>
  </div>
);
