import React, { useState, useRef, useEffect } from 'react';
import { TitleBar } from '../ui/TitleMark';
import { FileText, Upload, Plus } from 'lucide-react';
import { saveAttachment, openAttachment, readData, writeData } from '../../lib/storage';
import { printSection } from '../../lib/print';
import { auth } from '../../firebase';
import CalendarPicker from '../ui/CalendarPicker';
import ActionButton from '../ui/ActionButton';
import Modal from '../ui/Modal';
import RichTextEditor from '../ui/RichTextEditor';
import RemoveButton from '../ui/RemoveButton';
import ConfirmDialog from '../ui/ConfirmDialog';
import {
  COUNCIL_MAJOR_OPTIONS, COUNCIL_MAJOR_LABELS, COUNCIL_MIDDLE_OPTIONS,
  SUBCATEGORY_COLORS, SUBCATEGORY_DEFAULT_COLOR, COUNCIL_METHOD_OPTIONS,
  COUNCIL_MEETING_TYPE_OPTIONS, COUNCIL_RESULT_OPTIONS, subDefaultAdults,
} from '../../constants/program';
import type { CouncilRecord, CouncilSubCategory, ProgramFile } from '../../constants/program';

interface Props {
  record: CouncilRecord;
  isNew: boolean;
  hideCategoryPicker?: boolean; // 프로그램 상세에서 열 때: 구분이 정해져 있어 위쪽 선택표가 필요 없다
  onSave: (record: CouncilRecord) => void;
  onDelete: () => void;
  onClose: () => void;
  onSubPicked?: (sub: CouncilSubCategory) => void; // 소분류를 골랐을 때 (기본 모드 참여자 목록 맞추기)
  aside?: React.ReactNode;   // 오른쪽 옆 칸 (협의회 페이지 기본 모드: 참여자 목록)
  asideDirty?: boolean;      // 옆 칸에서 고친 게 있으면 닫을 때 경고
}

const gridRowS: React.CSSProperties = { display: 'flex', borderBottom: '1px solid var(--border)' };
const gridLabelS: React.CSSProperties = {
  width: 130, flexShrink: 0, padding: '14px 16px', fontSize: 10, fontWeight: 600, color: 'var(--gray-700)',
  background: 'var(--surface-2)', borderRight: '1px solid var(--border)', display: 'flex', alignItems: 'center',
  justifyContent: 'center', textAlign: 'center',
};
const gridCellS: React.CSSProperties = { flex: 1, padding: '10px 16px', display: 'flex', alignItems: 'center', minWidth: 0 };
const bareInputS: React.CSSProperties = {
  width: '100%', border: 'none', outline: 'none', fontSize: 10, color: 'var(--gray-700)',
  background: 'transparent', fontFamily: 'inherit', padding: '4px 0',
};
// 드롭다운은 일자 칸과 같은 크기로 (10px는 눌러 고르기엔 작다)
const selectS: React.CSSProperties = { ...bareInputS, fontSize: 13, padding: '6px 0', cursor: 'pointer' };

const CouncilModal: React.FC<Props> = ({ record, isNew, hideCategoryPicker, onSave, onDelete, onClose, onSubPicked, aside, asideDirty }) => {
  const [form, setForm] = useState<CouncilRecord>(record);
  const inputRef = useRef<HTMLInputElement>(null);

  const [subCategories, setSubCategories] = useState<CouncilSubCategory[]>([]);
  const [addSubTarget, setAddSubTarget] = useState<{ major: string; mid: string } | null>(null);
  const [newSubLabel, setNewSubLabel] = useState('');
  const [newSubColor, setNewSubColor] = useState('');

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    readData<CouncilSubCategory>('councilSubCategories.json').then(all => {
      setSubCategories(all.filter(s => s.userId === uid));
    });
  }, []);

  const set = <K extends keyof CouncilRecord>(key: K, value: CouncilRecord[K]) =>
    setForm(prev => ({ ...prev, [key]: value }));

  const toggleResult = (opt: string) =>
    setForm(prev => ({ ...prev, results: prev.results.includes(opt) ? prev.results.filter(r => r !== opt) : [...prev.results, opt] }));

  // 소분류에 기본 참여자를 정해 뒀으면 성인 참여자로 채운다 (없으면 그대로)
  const selectSub = (entry: CouncilSubCategory) => {
    setForm(prev => ({
      ...prev, majorCategory: entry.majorCategory, minorCategory: entry.middleCategory, subCategory: entry.label,
      adultParticipants: entry.defaultParticipants?.length ? subDefaultAdults(entry) : prev.adultParticipants,
    }));
    onSubPicked?.(entry);
  };

  const changeMajor = (major: string) => {
    const mid = COUNCIL_MIDDLE_OPTIONS[major]?.[0] ?? '';
    setForm(prev => ({ ...prev, majorCategory: major, minorCategory: mid, subCategory: '' }));
  };
  const changeMiddle = (mid: string) => setForm(prev => ({ ...prev, minorCategory: mid, subCategory: '' }));

  const openAddSub = (major: string, mid: string) => {
    setAddSubTarget({ major, mid });
    setNewSubLabel('');
    setNewSubColor('');
  };

  const saveNewSub = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid || !addSubTarget || !newSubLabel.trim()) return;
    const entry: CouncilSubCategory = {
      id: `sub-${Date.now()}`, userId: uid,
      majorCategory: addSubTarget.major, middleCategory: addSubTarget.mid,
      label: newSubLabel.trim(), color: newSubColor || SUBCATEGORY_DEFAULT_COLOR,
    };
    const all = await readData<CouncilSubCategory>('councilSubCategories.json');
    await writeData('councilSubCategories.json', [...all, entry]);
    setSubCategories(prev => [...prev, entry]);
    setAddSubTarget(null);
  };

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

  const isDirty = asideDirty || JSON.stringify(form) !== JSON.stringify(record);
  const [showCloseWarn, setShowCloseWarn] = useState(false);
  const handleClose = () => {
    if (isDirty) { setShowCloseWarn(true); return; }
    onClose();
  };
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  return (
    <Modal onClose={handleClose} title="네트워크 정보" barColor="var(--program)" maxWidth={aside ? 1480 : undefined} headerActions={<>
      {!isNew && (
        <ActionButton variant="danger" onClick={() => setShowDeleteConfirm(true)}>삭제</ActionButton>
      )}
      <ActionButton variant="primary" onClick={() => onSave(form)}>저장</ActionButton>
      <ActionButton variant="secondary" onClick={() => printSection('council-modal-print-area', '네트워크 정보')}>출력</ActionButton>
      <ActionButton variant="secondary" onClick={handleClose}>닫기</ActionButton>
    </>}>
        {/* 바디 */}
        <div style={{ display: 'flex', alignItems: 'stretch' }}>
        <div id="council-modal-print-area" style={{ flex: 1, minWidth: 0, background: 'var(--surface)', borderRadius: 'var(--r-14)', padding: '24px 28px', margin: '0 24px 24px', fontFamily: "'Malgun Gothic','Apple SD Gothic Neo',sans-serif" }}>

        {/* 대분류 → 중분류 → 소분류 관리/선택 (새로 추가할 때만 표시 — 이미 있는 항목은 아래 그리드에 값이 그대로 보임) */}
        {isNew && !hideCategoryPicker && (
        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 16, fontSize: 10, tableLayout: 'fixed' }}>
          <colgroup>
            <col style={{ width: 90 }} /><col style={{ width: 160 }} /><col />
          </colgroup>
          <tbody>
            {COUNCIL_MAJOR_OPTIONS.flatMap(major => {
              const mids = COUNCIL_MIDDLE_OPTIONS[major];
              return mids.map((mid, mi) => {
                const tags = subCategories.filter(s => s.majorCategory === major && s.middleCategory === mid);
                return (
                  <tr key={`${major}-${mid}`}>
                    {mi === 0 && (
                      <td rowSpan={mids.length} style={{ width: 90, padding: '10px 8px', border: '1px solid var(--border)', background: 'var(--surface-2)', fontSize: 10, fontWeight: 600, color: 'var(--gray-700)', textAlign: 'center', verticalAlign: 'middle' }}>
                        {COUNCIL_MAJOR_LABELS[major]}
                      </td>
                    )}
                    <td style={{ padding: '8px 10px', border: '1px solid var(--border)', background: 'var(--surface-2)', width: 160, position: 'relative' }}>
                      <div style={{ textAlign: 'center' }}>{mid}</div>
                      <button onClick={() => openAddSub(major, mid)} title="소분류 추가"
                        style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', width: 18, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid var(--border)', borderRadius: 4, background: 'var(--surface)', cursor: 'pointer', color: 'var(--text-muted)' }}>
                        <Plus size={11} />
                      </button>
                    </td>
                    <td style={{ padding: '8px 10px', border: '1px solid var(--border)' }}>
                      {tags.length === 0 ? (
                        <span style={{ color: 'var(--text-muted)', fontSize: 9.5 }}>—</span>
                      ) : (
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {tags.map(t => {
                            const selected = form.majorCategory === major && form.minorCategory === mid && form.subCategory === t.label;
                            return (
                              <button key={t.id} onClick={() => selectSub(t)}
                                style={{ padding: '3px 10px', borderRadius: 10, fontSize: 9, fontWeight: selected ? 700 : 500, cursor: 'pointer', fontFamily: 'inherit', border: 'none', background: t.color, color: 'var(--on-primary)', opacity: selected ? 1 : 0.85 }}>
                                {t.label}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              });
            })}
          </tbody>
        </table>
        )}

        {isNew && !hideCategoryPicker && addSubTarget && (
          <div style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 14, marginBottom: 16, background: 'var(--surface)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <TitleBar>소분류 추가</TitleBar>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>색상선택</span>
                {SUBCATEGORY_COLORS.map(c => (
                  <button key={c} onClick={() => setNewSubColor(c)}
                    style={{ width: 20, height: 20, borderRadius: '50%', background: c, border: newSubColor === c ? '2px solid var(--dark)' : '2px solid transparent', cursor: 'pointer', padding: 0 }} />
                ))}
                <button key="default" onClick={() => setNewSubColor('')}
                  style={{ width: 20, height: 20, borderRadius: '50%', background: SUBCATEGORY_DEFAULT_COLOR, border: newSubColor === '' ? '2px solid var(--dark)' : '2px solid transparent', cursor: 'pointer', padding: 0 }} />
                <ActionButton variant="primary" onClick={saveNewSub} disabled={!newSubLabel.trim()}>저장</ActionButton>
                <ActionButton variant="secondary" onClick={() => setAddSubTarget(null)}>취소</ActionButton>
              </div>
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 10 }}>
              <tbody>
                <tr>
                  <td style={{ padding: '10px 12px', border: '1px solid var(--border)', background: 'var(--surface-th)', fontWeight: 600, color: 'var(--gray-700)', textAlign: 'center', width: 70 }}>대분류</td>
                  <td style={{ padding: '10px 12px', border: '1px solid var(--border)', background: 'var(--surface)', textAlign: 'center', width: 90 }}>{COUNCIL_MAJOR_LABELS[addSubTarget.major]}</td>
                  <td style={{ padding: '10px 12px', border: '1px solid var(--border)', background: 'var(--surface-th)', fontWeight: 600, color: 'var(--gray-700)', textAlign: 'center', width: 70 }}>중분류</td>
                  <td style={{ padding: '10px 12px', border: '1px solid var(--border)', background: 'var(--surface)', textAlign: 'center', width: 140 }}>{addSubTarget.mid}</td>
                  <td style={{ padding: '10px 12px', border: '1px solid var(--border)', background: 'var(--surface-th)', fontWeight: 600, color: 'var(--gray-700)', textAlign: 'center', width: 150, whiteSpace: 'nowrap' }}>소분류 (협의회명)</td>
                  <td style={{ padding: '4px 12px', border: '1px solid var(--border)', background: 'var(--surface)', width: 220 }}>
                    <input value={newSubLabel} onChange={e => setNewSubLabel(e.target.value)} placeholder="입력"
                      style={{ width: '100%', padding: '6px 0', border: 'none', outline: 'none', fontSize: 10, fontFamily: 'inherit', background: 'transparent', textAlign: 'center' }} />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        <div style={{ border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden' }}>
          {/* 일자 / 대분류 / 중분류 / 소분류 */}
          <div style={gridRowS}>
            <div style={{ ...gridLabelS, width: 90 }}>일자</div>
            <div style={{ ...gridCellS, flex: 1, borderRight: '1px solid var(--border)' }}>
              <CalendarPicker singleDate defaultToday value={form.date} onChange={v => set('date', v)} style={{ ...bareInputS, fontSize: 13 }} />
            </div>
            <div style={{ ...gridLabelS, width: 80 }}>대분류</div>
            <div style={{ ...gridCellS, flex: 1, borderRight: '1px solid var(--border)' }}>
              <select value={form.majorCategory} onChange={e => changeMajor(e.target.value)} style={{ ...selectS, fontWeight: 600, color: 'var(--gray-700)' }}>
                <option value=""></option>
                {COUNCIL_MAJOR_OPTIONS.map(o => <option key={o} value={o}>{COUNCIL_MAJOR_LABELS[o]}</option>)}
              </select>
            </div>
            <div style={{ ...gridLabelS, width: 80 }}>중분류</div>
            <div style={{ ...gridCellS, flex: 1.3, borderRight: '1px solid var(--border)' }}>
              <select value={form.minorCategory} onChange={e => changeMiddle(e.target.value)} style={{ ...selectS, fontWeight: 600, color: 'var(--gray-700)' }}>
                {(COUNCIL_MIDDLE_OPTIONS[form.majorCategory] ?? []).map(o => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
            <div style={{ ...gridLabelS, width: 80 }}>소분류</div>
            <div style={{ ...gridCellS, flex: 1 }}>
              <select value={form.subCategory} onChange={e => set('subCategory', e.target.value)} style={{ ...selectS, fontWeight: 600, color: 'var(--gray-700)' }}>
                <option value=""></option>
                {subCategories.filter(s => s.majorCategory === form.majorCategory && s.middleCategory === form.minorCategory).map(s => (
                  <option key={s.id} value={s.label}>{s.label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* 주제 / 회의구분 */}
          <div style={gridRowS}>
            <div style={{ ...gridLabelS, width: 90 }}>주제</div>
            <div style={{ ...gridCellS, flex: 3, borderRight: '1px solid var(--border)' }}>
              <input value={form.topic} onChange={e => set('topic', e.target.value)} placeholder="입력" style={bareInputS} />
            </div>
            <div style={gridLabelS}>회의구분(선택)</div>
            <div style={{ ...gridCellS, flex: 2 }}>
              <select value={form.meetingType} onChange={e => set('meetingType', e.target.value)} style={{ ...selectS }}>
                <option value="">회의구분</option>
                {COUNCIL_MEETING_TYPE_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
          </div>

          {/* 장소 / 회의방식 */}
          <div style={gridRowS}>
            <div style={{ ...gridLabelS, width: 90 }}>장소</div>
            <div style={{ ...gridCellS, flex: 3, borderRight: '1px solid var(--border)' }}>
              <input value={form.location} onChange={e => set('location', e.target.value)} placeholder="입력" style={bareInputS} />
            </div>
            <div style={gridLabelS}>회의방식</div>
            <div style={{ ...gridCellS, flex: 2 }}>
              <select value={form.method} onChange={e => set('method', e.target.value)} style={{ ...selectS }}>
                {COUNCIL_METHOD_OPTIONS.map(o => <option key={o}>{o}</option>)}
              </select>
            </div>
          </div>

          {/* 주요 내용 */}
          <div style={gridRowS}>
            <div style={{ ...gridLabelS, width: 90 }}>주요 내용</div>
            <div style={{ ...gridCellS, alignItems: 'flex-start', padding: '10px 16px' }}>
              {/* 컬러 모드 협의회 화면이 서식 있는 글(HTML)로 저장하므로 같은 편집기로 보여 준다 */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <RichTextEditor value={form.content} onChange={v => set('content', v)} placeholder="입력" minHeight={100} />
              </div>
            </div>
          </div>

          {/* 회의 결과 / 후속 조치여부 */}
          <div style={gridRowS}>
            <div style={{ ...gridLabelS, width: 90 }}>회의 결과</div>
            <div style={{ ...gridCellS, flexDirection: 'column', alignItems: 'flex-start', gap: 10, padding: '12px 16px' }}>
              <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
                {COUNCIL_RESULT_OPTIONS.map(opt => (
                  <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10, color: 'var(--gray-700)', cursor: 'pointer' }}>
                    <input type="checkbox" checked={form.results.includes(opt)} onChange={() => toggleResult(opt)} />
                    {opt}
                  </label>
                ))}
              </div>
              <input value={form.followUp} onChange={e => set('followUp', e.target.value)} placeholder="입력"
                style={{ width: '100%', padding: '6px 10px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 10, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' }} />
            </div>
          </div>

          {/* 추가 입력 */}
          <div style={{ display: 'flex' }}>
            <div style={{ ...gridLabelS, width: 90, borderBottom: 'none', lineHeight: 1.4 }}>추가 입력<br />(선택)</div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', borderBottom: '1px solid var(--border)' }}>
                <div style={{ ...gridLabelS, width: 100, fontWeight: 500 }}>관련 학생</div>
                <div style={{ ...gridCellS, borderRight: '1px solid var(--border)' }}>
                  <input value={form.relatedStudent} onChange={e => set('relatedStudent', e.target.value)} placeholder="입력" style={bareInputS} />
                </div>
                <div style={{ ...gridLabelS, width: 100, fontWeight: 500 }}>기관정보</div>
                <div style={gridCellS}>
                  <input value={form.orgInfo} onChange={e => set('orgInfo', e.target.value)} placeholder="입력" style={bareInputS} />
                </div>
              </div>
              <div style={{ display: 'flex' }}>
                <div style={{ ...gridLabelS, width: 100, fontWeight: 500, borderBottom: 'none' }}>관련 공문</div>
                <div style={{ ...gridCellS, borderRight: '1px solid var(--border)' }}>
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
          style={{ marginTop: 16, background: '#F5F7FF', border: '1px solid var(--border)', borderRadius: 12, padding: '28px 16px', textAlign: 'center', cursor: 'pointer' }}>
          <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#E3E9FD', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 10px' }}>
            <Upload size={18} color="#2A6EF0" />
          </div>
          <span style={{ color: 'var(--text-muted)', fontSize: 10 }}>클릭하여 파일을 업로드하거나 드래그 앤 드롭하세요</span>
        </div>
        {form.files.length > 0 && (
          <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {form.files.map(f => (
              <div key={f.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 9 }}>
                <span onClick={() => openAttachment(f.storedPath)} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, color: 'var(--gray-700)' }}>
                  <FileText size={13} />{f.name}
                </span>
                <RemoveButton onClick={() => removeFile(f.id)} size={12} />
              </div>
            ))}
          </div>
        )}
        <input ref={inputRef} type="file" multiple style={{ display: 'none' }} onChange={e => { handleFiles(e.target.files); e.target.value = ''; }} />

        </div>
        {aside && <div style={{ display: 'flex', marginRight: 24, marginBottom: 24 }}>{aside}</div>}
        </div>
      <ConfirmDialog open={showCloseWarn} title="네트워크 정보" barColor="var(--program)" confirmVariant="primary"
        message={'저장하지 않은 변경사항이 있습니다.\n닫으시겠습니까?'}
        onConfirm={() => { setShowCloseWarn(false); onClose(); }}
        onCancel={() => setShowCloseWarn(false)} />
      <ConfirmDialog open={showDeleteConfirm} title="네트워크 정보" barColor="var(--program)"
        message="정말 삭제하시겠습니까?"
        onConfirm={() => { setShowDeleteConfirm(false); onDelete(); }}
        onCancel={() => setShowDeleteConfirm(false)} />
    </Modal>
  );
};

export default CouncilModal;
