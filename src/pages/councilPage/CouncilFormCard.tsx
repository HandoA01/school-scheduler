import React from 'react';
import {
  FileText, Upload, ChevronRight, Home, Info, MessageSquare, Paperclip,
  Calendar, MapPin, Users, RotateCcw, Save, Trash2,
} from 'lucide-react';
import CalendarPicker from '../../components/ui/CalendarPicker';
import RichTextEditor from '../../components/ui/RichTextEditor';
import RemoveButton from '../../components/ui/RemoveButton';
import {
  COUNCIL_MAJOR_OPTIONS, COUNCIL_MAJOR_LABELS, COUNCIL_MIDDLE_OPTIONS,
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
  toggleResult?: (opt: string) => void;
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
  <div style={{ ...cardS, flex: 1, minWidth: 0 }}>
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
      <RichTextEditor
        value={selected.content}
        onChange={v => set('content', v)}
        placeholder="회의 내용을 입력해주세요."
        minHeight={150}
      />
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
