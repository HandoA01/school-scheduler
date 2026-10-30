import React from 'react';
import { FileText, Upload } from 'lucide-react';
import CalendarPicker from '../../components/ui/CalendarPicker';
import RemoveButton from '../../components/ui/RemoveButton';
import {
  COUNCIL_MAJOR_OPTIONS, COUNCIL_MAJOR_LABELS, COUNCIL_MIDDLE_OPTIONS,
  COUNCIL_METHOD_OPTIONS, COUNCIL_MEETING_TYPE_OPTIONS, COUNCIL_RESULT_OPTIONS,
} from '../../constants/program';
import type { CouncilRecord, CouncilSubCategory } from '../../constants/program';
import { cardS, gridRowS, gridLabelS, gridCellS, bareInputS, BlueBar } from './common';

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
}

const CouncilFormCard: React.FC<CouncilFormCardProps> = ({
  selected, subCategories, set, changeMajor, changeMiddle, toggleResult, onFilesAdded, removeFile, onOpenFile,
}) => (
  <div style={{ ...cardS, flex: 1.6, minWidth: 0 }}>
    <BlueBar title="네트워크 목록" />
    <div style={{ border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden' }}>
      <div style={gridRowS}>
        <div style={gridLabelS}>일자</div>
        <div style={{ ...gridCellS, flex: 1, borderRight: '1px solid var(--border)' }}>
          <CalendarPicker singleDate value={selected.date} onChange={v => set('date', v)} style={bareInputS} />
        </div>
        <div style={gridLabelS}>대분류</div>
        <div style={{ ...gridCellS, flex: 1, borderRight: '1px solid var(--border)' }}>
          <select value={selected.majorCategory} onChange={e => changeMajor(e.target.value)} style={{ ...bareInputS, cursor: 'pointer' }}>
            <option value=""></option>
            {COUNCIL_MAJOR_OPTIONS.map(o => <option key={o} value={o}>{COUNCIL_MAJOR_LABELS[o]}</option>)}
          </select>
        </div>
        <div style={gridLabelS}>중분류</div>
        <div style={{ ...gridCellS, flex: 1, borderRight: '1px solid var(--border)' }}>
          <select value={selected.minorCategory} onChange={e => changeMiddle(e.target.value)} style={{ ...bareInputS, cursor: 'pointer' }}>
            {(COUNCIL_MIDDLE_OPTIONS[selected.majorCategory] ?? []).map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        </div>
        <div style={gridLabelS}>소분류</div>
        <div style={{ ...gridCellS, flex: 1 }}>
          <select value={selected.subCategory} onChange={e => set('subCategory', e.target.value)} style={{ ...bareInputS, cursor: 'pointer' }}>
            <option value=""></option>
            {subCategories.filter(s => s.majorCategory === selected.majorCategory && s.middleCategory === selected.minorCategory).map(s => (
              <option key={s.id} value={s.label}>{s.label}</option>
            ))}
          </select>
        </div>
      </div>

      <div style={gridRowS}>
        <div style={gridLabelS}>주제</div>
        <div style={{ ...gridCellS, flex: 3, borderRight: '1px solid var(--border)' }}>
          <input value={selected.topic} onChange={e => set('topic', e.target.value)} placeholder="입력" style={bareInputS} />
        </div>
        <div style={{ ...gridLabelS, width: 135 }}>회의구분(선택)</div>
        <div style={{ ...gridCellS, flex: 1.3 }}>
          <select value={selected.meetingType} onChange={e => set('meetingType', e.target.value)} style={{ ...bareInputS, cursor: 'pointer' }}>
            <option value="">회의구분</option>
            {COUNCIL_MEETING_TYPE_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        </div>
      </div>

      <div style={gridRowS}>
        <div style={gridLabelS}>장소</div>
        <div style={{ ...gridCellS, flex: 3, borderRight: '1px solid var(--border)' }}>
          <input value={selected.location} onChange={e => set('location', e.target.value)} placeholder="입력" style={bareInputS} />
        </div>
        <div style={{ ...gridLabelS, width: 135 }}>회의방식</div>
        <div style={{ ...gridCellS, flex: 1.3 }}>
          <select value={selected.method} onChange={e => set('method', e.target.value)} style={{ ...bareInputS, cursor: 'pointer' }}>
            {COUNCIL_METHOD_OPTIONS.map(o => <option key={o}>{o}</option>)}
          </select>
        </div>
      </div>

      <div style={gridRowS}>
        <div style={gridLabelS}>주요 내용</div>
        <div style={{ ...gridCellS, alignItems: 'flex-start', padding: '10px 12px' }}>
          <textarea value={selected.content} onChange={e => set('content', e.target.value)} rows={4}
            style={{ ...bareInputS, resize: 'vertical', lineHeight: 1.6 }} placeholder="입력" />
        </div>
      </div>

      <div style={gridRowS}>
        <div style={gridLabelS}>회의 결과</div>
        <div style={{ ...gridCellS, flexDirection: 'column', alignItems: 'flex-start', gap: 10, padding: '10px 12px' }}>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            {COUNCIL_RESULT_OPTIONS.map(opt => (
              <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10, color: 'var(--gray-700)', cursor: 'pointer' }}>
                <input type="checkbox" checked={selected.results.includes(opt)} onChange={() => toggleResult(opt)} />
                {opt}
              </label>
            ))}
          </div>
          <input value={selected.followUp} onChange={e => set('followUp', e.target.value)} placeholder="입력"
            style={{ width: '100%', padding: '6px 10px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 10, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' }} />
        </div>
      </div>

      <div style={{ display: 'flex' }}>
        <div style={{ ...gridLabelS, width: 90, borderBottom: 'none', lineHeight: 1.4 }}>추가 입력<br />(선택)</div>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', borderBottom: '1px solid var(--border)' }}>
            <div style={{ ...gridLabelS, width: 90, fontWeight: 500 }}>관련 학생</div>
            <div style={{ ...gridCellS, borderRight: '1px solid var(--border)' }}>
              <input value={selected.relatedStudent} onChange={e => set('relatedStudent', e.target.value)} placeholder="입력" style={bareInputS} />
            </div>
            <div style={{ ...gridLabelS, width: 90, fontWeight: 500 }}>기관정보</div>
            <div style={gridCellS}>
              <input value={selected.orgInfo} onChange={e => set('orgInfo', e.target.value)} placeholder="입력" style={bareInputS} />
            </div>
          </div>
          <div style={{ display: 'flex' }}>
            <div style={{ ...gridLabelS, width: 90, fontWeight: 500, borderBottom: 'none' }}>관련 공문</div>
            <div style={{ ...gridCellS, borderRight: '1px solid var(--border)' }}>
              <input value={selected.relatedDoc} onChange={e => set('relatedDoc', e.target.value)} placeholder="입력" style={bareInputS} />
            </div>
            <div style={{ ...gridLabelS, width: 90, fontWeight: 500, borderBottom: 'none' }}>비고</div>
            <div style={gridCellS}>
              <input value={selected.note} onChange={e => set('note', e.target.value)} placeholder="입력" style={bareInputS} />
            </div>
          </div>
        </div>
      </div>
    </div>

    <div
      onDragOver={e => e.preventDefault()}
      onDrop={e => { e.preventDefault(); onFilesAdded(e.dataTransfer.files); }}
      style={{ marginTop: 14, background: '#F5F7FF', border: '1px solid var(--border)', borderRadius: 12, padding: '20px 16px', textAlign: 'center' }}>
      <label style={{ cursor: 'pointer', display: 'block' }}>
        <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#E3E9FD', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 8px' }}>
          <Upload size={16} color="#2A6EF0" />
        </div>
        <span style={{ color: 'var(--text-muted)', fontSize: 10 }}>클릭하여 파일을 업로드하거나 드래그 앤 드롭하세요</span>
        <input type="file" multiple style={{ display: 'none' }} onChange={e => { onFilesAdded(e.target.files); e.target.value = ''; }} />
      </label>
    </div>
    {selected.files.length > 0 && (
      <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {selected.files.map(f => (
          <div key={f.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 9 }}>
            <span onClick={() => onOpenFile(f.storedPath)} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, color: 'var(--gray-700)' }}>
              <FileText size={13} />{f.name}
            </span>
            <RemoveButton onClick={() => removeFile(f.id)} size={12} />
          </div>
        ))}
      </div>
    )}
  </div>
);

export default CouncilFormCard;
