import React from 'react';
import {
  FileText, Upload, ChevronRight, Home, Info, MessageSquare, Paperclip,
  Calendar, MapPin, Users, RotateCcw, Save, Trash2,
} from 'lucide-react';
import CalendarPicker from '../../components/ui/CalendarPicker';
import RemoveButton from '../../components/ui/RemoveButton';
import {
  COUNCIL_MAJOR_OPTIONS, COUNCIL_MAJOR_LABELS, COUNCIL_MIDDLE_OPTIONS,
  COUNCIL_METHOD_OPTIONS, COUNCIL_MEETING_TYPE_OPTIONS, COUNCIL_RESULT_OPTIONS,
} from '../../constants/program';
import type { CouncilRecord, CouncilSubCategory } from '../../constants/program';
import { cardS } from './common';

const labelS: React.CSSProperties = {
  display: 'block', fontSize: 10, fontWeight: 600, color: 'var(--gray-700)', marginBottom: 4,
};
const fieldInputS: React.CSSProperties = {
  width: '100%', padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 7,
  fontSize: 11, color: 'var(--text)', background: 'var(--surface)', outline: 'none',
  fontFamily: 'inherit', boxSizing: 'border-box',
};
const iconFieldS: React.CSSProperties = {
  display: 'flex', alignItems: 'center', gap: 6,
  padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 7,
  background: 'var(--surface)',
};
const sectionHeaderS: React.CSSProperties = {
  display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10,
};

interface CouncilFormCardProps {
  selected: CouncilRecord;
  subCategories: CouncilSubCategory[];
  set: <K extends keyof CouncilRecord>(key: K, value: CouncilRecord[K]) => void;
  changeMajor: (major: string) => void;
  changeMiddle: (mid: string) => void;
  toggleResult: (opt: string) => void;
  onFilesAdded: (fileList: FileList | null) => void;
  removeFile: (id: string) => void;
  onOpenFile: (storedPath: string) => void;
  onReset: () => void;
  onSave: () => void;
  onDelete: () => void;
  isExisting: boolean;
  showSaveDelete: boolean;
}

const CouncilFormCard: React.FC<CouncilFormCardProps> = ({
  selected, subCategories, set, changeMajor, changeMiddle, toggleResult,
  onFilesAdded, removeFile, onOpenFile, onReset, onSave, onDelete, isExisting, showSaveDelete,
}) => (
  <div style={{ ...cardS, flex: 1.6, minWidth: 0 }}>
    {/* 브레드크럼 + 액션 버튼 */}
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, color: 'var(--text-muted)' }}>
        <Home size={11} />
        <span>홈</span>
        <ChevronRight size={10} />
        <span>협의회</span>
        <ChevronRight size={10} />
        <span style={{ color: 'var(--primary)', fontWeight: 600 }}>회의록 입력</span>
      </div>
      <div style={{ display: 'flex', gap: 6 }}>
        <button onClick={onReset}
          style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '5px 11px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 11, cursor: 'pointer', background: 'var(--surface)', color: 'var(--text-muted)' }}>
          <RotateCcw size={11} /> 초기화
        </button>
        {showSaveDelete && (
          <>
            <button onClick={onSave}
              style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '5px 14px', border: 'none', borderRadius: 7, fontSize: 11, cursor: 'pointer', background: 'var(--primary)', color: 'white', fontWeight: 600 }}>
              <Save size={11} /> 저장
            </button>
            {isExisting && (
              <button onClick={onDelete}
                style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '5px 11px', border: '1px solid var(--danger)', borderRadius: 7, fontSize: 11, cursor: 'pointer', background: 'var(--surface)', color: 'var(--danger)' }}>
                <Trash2 size={11} /> 삭제
              </button>
            )}
          </>
        )}
      </div>
    </div>

    {/* 카드 제목 */}
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
      <div style={{ width: 34, height: 34, borderRadius: 9, background: 'var(--accent-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <FileText size={16} color="var(--primary)" />
      </div>
      <div>
        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>회의록 입력</div>
        <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>회의 내용을 입력하고 저장합니다.</div>
      </div>
    </div>

    {/* 기본정보 섹션 */}
    <div style={{ background: '#f7f9ff', border: '1px solid var(--border)', borderRadius: 10, padding: '12px 14px', marginBottom: 12 }}>
      <div style={sectionHeaderS}>
        <Info size={13} color="var(--primary)" />
        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary)' }}>기본정보</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        {/* 회의일자 */}
        <div>
          <label style={labelS}>회의일자 <span style={{ color: 'var(--danger)' }}>*</span></label>
          <div style={iconFieldS}>
            <Calendar size={12} color="var(--text-muted)" style={{ flexShrink: 0 }} />
            <CalendarPicker singleDate value={selected.date} onChange={v => set('date', v)}
              style={{ flex: 1, border: 'none', outline: 'none', fontSize: 11, background: 'transparent', fontFamily: 'inherit', color: 'var(--text)' }} />
          </div>
        </div>
        {/* 회의구분 */}
        <div>
          <label style={labelS}>회의구분</label>
          <div style={{ display: 'flex', gap: 5 }}>
            <select value={selected.majorCategory} onChange={e => changeMajor(e.target.value)}
              style={{ ...fieldInputS, flex: 1 }}>
              <option value="">대분류</option>
              {COUNCIL_MAJOR_OPTIONS.map(o => <option key={o} value={o}>{COUNCIL_MAJOR_LABELS[o]}</option>)}
            </select>
            <select value={selected.minorCategory} onChange={e => changeMiddle(e.target.value)}
              style={{ ...fieldInputS, flex: 1 }}>
              <option value="">중분류</option>
              {(COUNCIL_MIDDLE_OPTIONS[selected.majorCategory] ?? []).map(o => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>
        </div>
        {/* 회의장소 */}
        <div>
          <label style={labelS}>회의장소</label>
          <div style={iconFieldS}>
            <MapPin size={12} color="var(--text-muted)" style={{ flexShrink: 0 }} />
            <input value={selected.location} onChange={e => set('location', e.target.value)} placeholder="장소 입력"
              style={{ flex: 1, border: 'none', outline: 'none', fontSize: 11, background: 'transparent', fontFamily: 'inherit', color: 'var(--text)' }} />
          </div>
        </div>
        {/* 참석자 */}
        <div>
          <label style={labelS}>참석자</label>
          <div style={iconFieldS}>
            <Users size={12} color="var(--text-muted)" style={{ flexShrink: 0 }} />
            <input value={selected.participants} onChange={e => set('participants', e.target.value)} placeholder="예: 김OO 외 5명"
              style={{ flex: 1, border: 'none', outline: 'none', fontSize: 11, background: 'transparent', fontFamily: 'inherit', color: 'var(--text)' }} />
          </div>
        </div>
        {/* 소분류 */}
        <div>
          <label style={labelS}>소분류</label>
          <select value={selected.subCategory} onChange={e => set('subCategory', e.target.value)} style={fieldInputS}>
            <option value="">소분류 선택</option>
            {subCategories.filter(s => s.majorCategory === selected.majorCategory && s.middleCategory === selected.minorCategory).map(s => (
              <option key={s.id} value={s.label}>{s.label}</option>
            ))}
          </select>
        </div>
        {/* 회의방식 */}
        <div>
          <label style={labelS}>회의방식</label>
          <div style={{ display: 'flex', gap: 5 }}>
            <select value={selected.method} onChange={e => set('method', e.target.value)} style={{ ...fieldInputS, flex: 1 }}>
              {COUNCIL_METHOD_OPTIONS.map(o => <option key={o}>{o}</option>)}
            </select>
            {COUNCIL_MEETING_TYPE_OPTIONS.length > 0 && (
              <select value={selected.meetingType} onChange={e => set('meetingType', e.target.value)} style={{ ...fieldInputS, flex: 1 }}>
                <option value="">회의구분</option>
                {COUNCIL_MEETING_TYPE_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
              </select>
            )}
          </div>
        </div>
      </div>
    </div>

    {/* 회의명 */}
    <div style={{ marginBottom: 12 }}>
      <label style={labelS}>회의명 <span style={{ color: 'var(--danger)' }}>*</span></label>
      <input value={selected.topic} onChange={e => set('topic', e.target.value)}
        placeholder="회의명을 입력하세요."
        style={fieldInputS} />
    </div>

    {/* 회의내용 섹션 */}
    <div style={{ marginBottom: 12 }}>
      <div style={sectionHeaderS}>
        <MessageSquare size={13} color="var(--primary)" />
        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary)' }}>회의내용</span>
      </div>
      <textarea value={selected.content} onChange={e => set('content', e.target.value)}
        placeholder="회의 내용을 입력해주세요."
        rows={5}
        style={{ ...fieldInputS, resize: 'vertical', lineHeight: 1.6, padding: '10px 12px' }} />
      <div style={{ textAlign: 'right', fontSize: 9.5, color: 'var(--text-muted)', marginTop: 3 }}>
        {selected.content.length}자
      </div>
    </div>

    {/* 회의결과 */}
    <div style={{ background: '#f7f9ff', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 14px', marginBottom: 12 }}>
      <label style={{ ...labelS, marginBottom: 8 }}>회의 결과</label>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginBottom: 8 }}>
        {COUNCIL_RESULT_OPTIONS.map(opt => (
          <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10, color: 'var(--gray-700)', cursor: 'pointer' }}>
            <input type="checkbox" checked={selected.results.includes(opt)} onChange={() => toggleResult(opt)} />
            {opt}
          </label>
        ))}
      </div>
      <input value={selected.followUp} onChange={e => set('followUp', e.target.value)}
        placeholder="후속 조치 입력"
        style={fieldInputS} />
    </div>

    {/* 추가 입력 */}
    <div style={{ background: '#f7f9ff', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 14px', marginBottom: 12 }}>
      <label style={{ ...labelS, marginBottom: 8 }}>추가 입력 (선택)</label>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <div>
          <label style={{ ...labelS, fontWeight: 500 }}>관련 학생</label>
          <input value={selected.relatedStudent} onChange={e => set('relatedStudent', e.target.value)} placeholder="입력" style={fieldInputS} />
        </div>
        <div>
          <label style={{ ...labelS, fontWeight: 500 }}>기관정보</label>
          <input value={selected.orgInfo} onChange={e => set('orgInfo', e.target.value)} placeholder="입력" style={fieldInputS} />
        </div>
        <div>
          <label style={{ ...labelS, fontWeight: 500 }}>관련 공문</label>
          <input value={selected.relatedDoc} onChange={e => set('relatedDoc', e.target.value)} placeholder="입력" style={fieldInputS} />
        </div>
        <div>
          <label style={{ ...labelS, fontWeight: 500 }}>비고</label>
          <input value={selected.note} onChange={e => set('note', e.target.value)} placeholder="입력" style={fieldInputS} />
        </div>
      </div>
    </div>

    {/* 첨부파일 섹션 */}
    <div>
      <div style={sectionHeaderS}>
        <Paperclip size={13} color="var(--primary)" />
        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary)' }}>첨부파일</span>
      </div>
      <div
        onDragOver={e => e.preventDefault()}
        onDrop={e => { e.preventDefault(); onFilesAdded(e.dataTransfer.files); }}
        style={{ background: '#f7f9ff', border: '1.5px dashed var(--border)', borderRadius: 10, padding: '18px 16px', textAlign: 'center' }}>
        <label style={{ cursor: 'pointer', display: 'block' }}>
          <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--accent-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 6px' }}>
            <Upload size={16} color="var(--primary)" />
          </div>
          <span style={{ color: 'var(--text-muted)', fontSize: 10 }}>클릭하여 파일을 업로드하거나 드래그 앤 드롭하세요</span>
          <input type="file" multiple style={{ display: 'none' }} onChange={e => { onFilesAdded(e.target.files); e.target.value = ''; }} />
        </label>
      </div>
      {selected.files.length > 0 && (
        <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 5 }}>
          {selected.files.map(f => (
            <div key={f.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 10px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 9.5 }}>
              <span onClick={() => onOpenFile(f.storedPath)} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, color: 'var(--gray-700)' }}>
                <FileText size={12} />{f.name}
              </span>
              <RemoveButton onClick={() => removeFile(f.id)} size={12} />
            </div>
          ))}
        </div>
      )}
    </div>
  </div>
);

export default CouncilFormCard;
