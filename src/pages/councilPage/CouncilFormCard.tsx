import React from 'react';
import TitleMark from '../../components/ui/TitleMark';
import { IconTile, MAJOR_TONE } from './common';
import Badge from '../../components/ui/Badge';
import {
  FileText, Info, MessageSquare, Paperclip, Upload,
  Calendar, MapPin, Users, ChevronDown,
} from 'lucide-react';
import CalendarPicker from '../../components/ui/CalendarPicker';
import RichTextEditor from '../../components/ui/RichTextEditor';
import RemoveButton from '../../components/ui/RemoveButton';
import { COUNCIL_MAJOR_LABELS } from '../../constants/program';
import type { CouncilRecord, CouncilSubCategory } from '../../constants/program';
import StaffNameInput from '../../components/teacher/StaffNameInput';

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
  display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10,
};

interface CouncilFormCardProps {
  selected: CouncilRecord;
  subCategories: CouncilSubCategory[];
  set: <K extends keyof CouncilRecord>(key: K, value: CouncilRecord[K]) => void;
  onFilesAdded: (fileList: FileList | null) => void;
  removeFile: (id: string) => void;
  onOpenFile: (storedPath: string) => void;
  onOpenCategoryModal: () => void;
  actions?: React.ReactNode; // 기본정보 줄 오른쪽 버튼(저장·삭제)
}

const CouncilFormCard: React.FC<CouncilFormCardProps> = ({
  selected, subCategories, set,
  onFilesAdded, removeFile, onOpenFile, onOpenCategoryModal, actions,
}) => (
  <div style={{ flex: 1, minWidth: 0, padding: '16px', overflowY: 'auto' }}>
    {/* 머리: 학생현황 프로필처럼 큰 문서 아이콘 + 회의명 + 날짜·구분 배지, 오른쪽에 저장·삭제 (이 카드는 컬러 모드에서만 보인다) */}
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
      <FileText size={56} strokeWidth={1.2} color="var(--text-light)" style={{ flexShrink: 0 }} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0 }}>
          <span style={{ fontSize: 19, fontWeight: 800, color: selected.topic ? 'var(--gray-700)' : 'var(--text-light)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{selected.topic || '새 회의록'}</span>
          {selected.date && <span style={{ fontSize: 11, color: 'var(--text-muted)', padding: '1px 8px', border: '1px solid var(--border)', borderRadius: 'var(--r-20)', whiteSpace: 'nowrap' }}>{selected.date.replace(/-/g, '.')}</span>}
        </div>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          {selected.majorCategory && (
            <span style={{ padding: '2px 9px', borderRadius: 'var(--r-20)', fontSize: 'var(--fs-9)', fontWeight: 600, background: MAJOR_TONE[selected.majorCategory]?.bg, color: MAJOR_TONE[selected.majorCategory]?.fg }}>
              {COUNCIL_MAJOR_LABELS[selected.majorCategory] ?? selected.majorCategory}
            </span>
          )}
          {selected.minorCategory && <Badge tone="info">{selected.minorCategory}</Badge>}
          {selected.subCategory && <Badge cat="caseconf">{selected.subCategory}</Badge>}
          {selected.location && <Badge>{selected.location}</Badge>}
        </div>
      </div>
      {actions && <div style={{ marginLeft: 'auto', display: 'flex', gap: 6, flexShrink: 0 }}>{actions}</div>}
    </div>

    {/* 기본정보 섹션 */}
    <div style={{ background: '#f7f9ff', border: '1px solid var(--border)', borderRadius: 10, padding: '12px 14px', marginBottom: 12 }}>
      <div style={sectionHeaderS}>
        <TitleMark icon={<IconTile tone="caseconf" size={26}><Info size={14} /></IconTile>} />
        <span style={{ fontSize: 'var(--fs-12)', fontWeight: 700, color: 'var(--text)' }}>기본정보</span>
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
          <label style={labelS}>회의구분 <span style={{ color: 'var(--danger)' }}>*</span></label>
          <button onClick={onOpenCategoryModal}
            style={{ ...fieldInputS, display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', textAlign: 'left' }}>
            {selected.majorCategory ? (
              <span style={{ color: 'var(--text)', fontSize: 11 }}>
                {COUNCIL_MAJOR_LABELS[selected.majorCategory]}
                {selected.minorCategory && ` > ${selected.minorCategory}`}
                {selected.subCategory && ` > ${selected.subCategory}`}
              </span>
            ) : (
              <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>회의구분 선택</span>
            )}
            <ChevronDown size={12} color="var(--text-muted)" style={{ flexShrink: 0 }} />
          </button>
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
            <StaffNameInput value={selected.participants} onChange={v => set('participants', v)} placeholder="예: 교감 김OO, 2-3 담임 (이름·직책으로 검색)"
              style={{ border: 'none', outline: 'none', fontSize: 11, background: 'transparent', fontFamily: 'inherit', color: 'var(--text)' }} />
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
        <TitleMark icon={<IconTile tone="counsel" size={26}><MessageSquare size={14} /></IconTile>} />
        <span style={{ fontSize: 'var(--fs-12)', fontWeight: 700, color: 'var(--text)' }}>회의내용</span>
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
        <TitleMark icon={<IconTile tone="resource" size={26}><Paperclip size={14} /></IconTile>} />
        <span style={{ fontSize: 'var(--fs-12)', fontWeight: 700, color: 'var(--text)' }}>첨부파일</span>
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
          <div style={{ color: 'var(--text-muted)', fontSize: 9.5, marginTop: 2 }}>(최대 10개, 각 10MB 이내)</div>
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
