import React, { useState, useRef } from 'react';
import { X, FileText, Upload } from 'lucide-react';
import { saveAttachment, openAttachment } from '../lib/storage';
import CalendarPicker from './CalendarPicker';
import {
  COUNCIL_MAJOR_OPTIONS, COUNCIL_MINOR_OPTIONS, COUNCIL_METHOD_OPTIONS,
  COUNCIL_RESULT_OPTIONS, COUNCIL_FOLLOWUP_OPTIONS,
} from '../constants/program';
import type { CouncilRecord, ProgramFile } from '../constants/program';

interface Props {
  record: CouncilRecord;
  isNew: boolean;
  onSave: (record: CouncilRecord, keepOpen: boolean) => void;
  onDelete: () => void;
  onClose: () => void;
}

const gridRowS: React.CSSProperties = { display: 'flex', borderBottom: '1px solid #E7E7ED' };
const gridLabelS: React.CSSProperties = {
  width: 130, flexShrink: 0, padding: '14px 16px', fontSize: 13, fontWeight: 600, color: '#374151',
  background: '#F8F9FB', borderRight: '1px solid #E7E7ED', display: 'flex', alignItems: 'center',
};
const gridCellS: React.CSSProperties = { flex: 1, padding: '10px 16px', display: 'flex', alignItems: 'center', minWidth: 0 };
const bareInputS: React.CSSProperties = {
  width: '100%', border: 'none', outline: 'none', fontSize: 13, color: '#374151',
  background: 'transparent', fontFamily: 'inherit', padding: '4px 0',
};

const CouncilModal: React.FC<Props> = ({ record, isNew, onSave, onDelete, onClose }) => {
  const [form, setForm] = useState<CouncilRecord>(record);
  const inputRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof CouncilRecord>(key: K, value: CouncilRecord[K]) =>
    setForm(prev => ({ ...prev, [key]: value }));

  const toggleResult = (opt: string) =>
    setForm(prev => ({ ...prev, results: prev.results.includes(opt) ? prev.results.filter(r => r !== opt) : [...prev.results, opt] }));

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList) return;
    const added: ProgramFile[] = [];
    for (const f of Array.from(fileList)) {
      const p = (f as any).path;
      if (!p) continue;
      const saved = await saveAttachment(p);
      if (saved) added.push({ id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name: saved.name, storedPath: saved.storedPath });
    }
    if (added.length) setForm(prev => ({ ...prev, files: [...prev.files, ...added] }));
  };

  const removeFile = (id: string) => setForm(prev => ({ ...prev, files: prev.files.filter(f => f.id !== id) }));

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div style={{ background: '#fff', borderRadius: 12, width: '100%', maxWidth: 900, maxHeight: '92vh', overflowY: 'auto', padding: '20px 28px', fontFamily: "'Malgun Gothic','Apple SD Gothic Neo',sans-serif" }}>

        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 18 }}>
          <span style={{ fontSize: 17, fontWeight: 700, color: '#1a1a2e' }}>[네트워크 정보]</span>
          <div style={{ flex: 1 }} />
          <div style={{ display: 'flex', gap: 8 }}>
            {!isNew && (
              <button onClick={onDelete}
                style={{ padding: '7px 16px', background: '#ef4444', color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
                삭제
              </button>
            )}
            <button onClick={() => onSave(form, true)}
              style={{ padding: '7px 16px', background: '#E5E7EB', color: '#6B7280', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
              임시저장
            </button>
            <button onClick={() => onSave(form, false)}
              style={{ padding: '7px 16px', background: '#2A6EF0', color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
              저장
            </button>
            <button onClick={() => window.print()}
              style={{ padding: '7px 16px', background: '#374151', color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
              출력
            </button>
            <button onClick={onClose}
              style={{ width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: '1px solid #E7E7ED', borderRadius: 8, cursor: 'pointer' }}>
              <X size={15} />
            </button>
          </div>
        </div>

        <div style={{ border: '1px solid #E7E7ED', borderRadius: 12, overflow: 'hidden' }}>
          {/* 일자 / 대분류 / 소분류 */}
          <div style={gridRowS}>
            <div style={gridLabelS}>일자</div>
            <div style={{ ...gridCellS, flex: 2, borderRight: '1px solid #E7E7ED' }}>
              <CalendarPicker singleDate value={form.date} onChange={v => set('date', v)} style={bareInputS} />
            </div>
            <div style={gridLabelS}>대분류</div>
            <div style={{ ...gridCellS, flex: 1, borderRight: '1px solid #E7E7ED' }}>
              <select value={form.majorCategory} onChange={e => set('majorCategory', e.target.value)} style={{ ...bareInputS, cursor: 'pointer' }}>
                {COUNCIL_MAJOR_OPTIONS.map(o => <option key={o}>{o}</option>)}
              </select>
            </div>
            <div style={gridLabelS}>소분류</div>
            <div style={{ ...gridCellS, flex: 1 }}>
              <select value={form.minorCategory} onChange={e => set('minorCategory', e.target.value)} style={{ ...bareInputS, cursor: 'pointer' }}>
                {COUNCIL_MINOR_OPTIONS.map(o => <option key={o}>{o}</option>)}
              </select>
            </div>
          </div>

          {/* 주제 */}
          <div style={gridRowS}>
            <div style={gridLabelS}>주제</div>
            <div style={gridCellS}>
              <input value={form.topic} onChange={e => set('topic', e.target.value)} placeholder="입력" style={bareInputS} />
            </div>
          </div>

          {/* 장소 / 회의방식 */}
          <div style={gridRowS}>
            <div style={gridLabelS}>장소</div>
            <div style={{ ...gridCellS, borderRight: '1px solid #E7E7ED' }}>
              <input value={form.location} onChange={e => set('location', e.target.value)} placeholder="입력" style={bareInputS} />
            </div>
            <div style={gridLabelS}>회의방식</div>
            <div style={{ ...gridCellS, flex: 1 }}>
              <select value={form.method} onChange={e => set('method', e.target.value)} style={{ ...bareInputS, cursor: 'pointer' }}>
                {COUNCIL_METHOD_OPTIONS.map(o => <option key={o}>{o}</option>)}
              </select>
            </div>
          </div>

          {/* 참가자 */}
          <div style={gridRowS}>
            <div style={gridLabelS}>참가자</div>
            <div style={gridCellS}>
              <input value={form.participants} onChange={e => set('participants', e.target.value)} placeholder="이름을 쉼표로 구분해 입력" style={bareInputS} />
            </div>
          </div>

          {/* 주요 내용 */}
          <div style={gridRowS}>
            <div style={gridLabelS}>주요 내용</div>
            <div style={{ ...gridCellS, alignItems: 'flex-start', padding: '10px 16px' }}>
              <textarea value={form.content} onChange={e => set('content', e.target.value)} rows={4}
                style={{ ...bareInputS, resize: 'vertical', lineHeight: 1.6 }} placeholder="입력" />
            </div>
          </div>

          {/* 회의 결과 / 후속 조치여부 */}
          <div style={gridRowS}>
            <div style={gridLabelS}>회의 결과</div>
            <div style={{ ...gridCellS, flexDirection: 'column', alignItems: 'flex-start', gap: 10, padding: '12px 16px' }}>
              <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
                {COUNCIL_RESULT_OPTIONS.map(opt => (
                  <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#374151', cursor: 'pointer' }}>
                    <input type="checkbox" checked={form.results.includes(opt)} onChange={() => toggleResult(opt)} />
                    {opt}
                  </label>
                ))}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: '#374151' }}>후속 조치여부</span>
                {COUNCIL_FOLLOWUP_OPTIONS.map(opt => (
                  <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#374151', cursor: 'pointer' }}>
                    <input type="checkbox" checked={form.followUp === opt} onChange={() => set('followUp', opt)} />
                    {opt}
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* 추가 입력 */}
          <div style={{ display: 'flex' }}>
            <div style={{ ...gridLabelS, borderBottom: 'none', textAlign: 'center', lineHeight: 1.4 }}>추가 입력<br />(선택입력사항)</div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', borderBottom: '1px solid #E7E7ED' }}>
                <div style={{ ...gridLabelS, width: 100, fontWeight: 500 }}>관련 학생</div>
                <div style={{ ...gridCellS, borderRight: '1px solid #E7E7ED' }}>
                  <input value={form.relatedStudent} onChange={e => set('relatedStudent', e.target.value)} placeholder="입력" style={bareInputS} />
                </div>
                <div style={{ ...gridLabelS, width: 100, fontWeight: 500 }}>기관정보</div>
                <div style={gridCellS}>
                  <input value={form.orgInfo} onChange={e => set('orgInfo', e.target.value)} placeholder="입력" style={bareInputS} />
                </div>
              </div>
              <div style={{ display: 'flex' }}>
                <div style={{ ...gridLabelS, width: 100, fontWeight: 500, borderBottom: 'none' }}>관련 공문</div>
                <div style={{ ...gridCellS, borderRight: '1px solid #E7E7ED' }}>
                  <input value={form.relatedDoc} onChange={e => set('relatedDoc', e.target.value)} placeholder="입력" style={bareInputS} />
                </div>
                <div style={{ ...gridLabelS, width: 100, fontWeight: 500, borderBottom: 'none' }}>비고</div>
                <div style={gridCellS}>
                  <input value={form.note} onChange={e => set('note', e.target.value)} placeholder="입력" style={bareInputS} />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div
          onDragOver={e => e.preventDefault()}
          onDrop={e => { e.preventDefault(); handleFiles(e.dataTransfer.files); }}
          onClick={() => inputRef.current?.click()}
          style={{ marginTop: 16, background: '#F5F7FF', border: '1px solid #E7E7ED', borderRadius: 12, padding: '28px 16px', textAlign: 'center', cursor: 'pointer' }}>
          <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#E3E9FD', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 10px' }}>
            <Upload size={18} color="#2A6EF0" />
          </div>
          <span style={{ color: '#6B7280', fontSize: 13 }}>클릭하여 파일을 업로드하거나 드래그 앤 드롭하세요</span>
        </div>
        {form.files.length > 0 && (
          <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {form.files.map(f => (
              <div key={f.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '7px 10px', border: '1px solid #E7E7ED', borderRadius: 7, fontSize: 12 }}>
                <span onClick={() => openAttachment(f.storedPath)} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, color: '#374151' }}>
                  <FileText size={13} />{f.name}
                </span>
                <button onClick={() => removeFile(f.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#bbb', display: 'flex' }}>
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        )}
        <input ref={inputRef} type="file" multiple style={{ display: 'none' }} onChange={e => { handleFiles(e.target.files); e.target.value = ''; }} />
      </div>
    </div>
  );
};

export default CouncilModal;
