import React, { useState, useEffect, useRef } from 'react';
import { X, FileText } from 'lucide-react';
import { auth } from '../firebase';
import { readData, writeData, saveAttachment, readAttachmentBytes } from '../lib/storage';
import type { Student, StudentFormData, GradeInfo, FamilyMember, CounselingRecord, SiblingRef } from '../types';
import { EMPTY_GRADE_INFO, EMPTY_DETAIL } from '../constants/student';
import type { ProgramRecord } from '../constants/program';
import { RESOURCE_CATEGORIES, type ResourceRecord } from '../constants/resource';
import { RELATION_OPTIONS } from '../constants/counseling';
import FilePreviewModal from '../components/FilePreviewModal';
import ActionButton from '../components/ActionButton';
import LabelBox from '../components/LabelBox';

type FullStudent = Student & Partial<StudentFormData> & { userId?: string };

interface Props {
  studentId: string;
  onBack: () => void;
  onUpdated: () => void;
}

const formatTime = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 4);
  if (d.length <= 2) return d;
  return `${d.slice(0, 2)}:${d.slice(2)}`;
};

const parseHM = (s: string): number | null => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
};

const formatPhone = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 7) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
};

const sleepDuration = (bedTime: string, wakeTime: string): string => {
  const bed = parseHM(bedTime);
  const wake = parseHM(wakeTime);
  if (bed === null || wake === null) return '';
  let diff = wake - bed;
  if (diff <= 0) diff += 24 * 60;
  return `평균 ${Math.floor(diff / 60)}시간 ${String(diff % 60).padStart(2, '0')}분`;
};

// ─── 공통 스타일 ────────────────────────────────────────────────────────────────

const cardS: React.CSSProperties = { background: '#fff', border: '1px solid #E7E7ED', borderRadius: 12, padding: 14, display: 'flex', flexDirection: 'column', gap: 8 };
const inputS: React.CSSProperties = { padding: '5px 8px', border: '1px solid #E7E7ED', borderRadius: 6, fontSize: 13, color: 'var(--text)', background: '#fff', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' };
const labelS: React.CSSProperties = { fontSize: 12, color: 'var(--text-muted)', flexShrink: 0 };
const textareaS: React.CSSProperties = { ...inputS, width: '100%', minHeight: 40, resize: 'vertical', lineHeight: 1.4, fontSize: 13.5 };
const textDisplayS: React.CSSProperties = { ...textareaS, border: '1px solid transparent', background: 'transparent', whiteSpace: 'pre-wrap' };
const thL: React.CSSProperties = { padding: '4px 6px', background: '#F4F6FA', border: '1px solid #E7E7ED', fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, textAlign: 'center', whiteSpace: 'nowrap' };
const tdL: React.CSSProperties = { padding: '4px 6px', border: '1px solid #E7E7ED', fontSize: 12.5, textAlign: 'center', color: 'var(--text)' };
const TITLE_H = 24;
const SUB_H = 18;
const HEADER_H = 46;
const HEADER_H_TALL = HEADER_H + SUB_H;
const thV: React.CSSProperties = { ...thL, writingMode: 'vertical-rl', textOrientation: 'upright', padding: '5px 2px', letterSpacing: 1, minWidth: 22, height: HEADER_H, verticalAlign: 'middle' };
const thV2: React.CSSProperties = { ...thL, whiteSpace: 'pre-line', lineHeight: 1.25, padding: '4px 3px', minWidth: 22, height: HEADER_H, verticalAlign: 'middle' };
const thVTall: React.CSSProperties = { ...thV, height: HEADER_H_TALL };
const thV2Tall: React.CSSProperties = { ...thV2, height: HEADER_H_TALL };
const tdCompact: React.CSSProperties = { ...tdL, padding: '5px 4px', minWidth: 22 };
const COL_W = 38;
const COL_W_QUAL = 32;
const grayBoxS: React.CSSProperties = { background: '#f9fafb', border: '1px solid #E7E7ED', borderRadius: 8, padding: '8px 12px', fontSize: 14, color: 'var(--text)' };
const inputGrayS: React.CSSProperties = { ...inputS, padding: '8px 12px', fontSize: 14, borderRadius: 8 };

const CardTitle: React.FC<{ children: React.ReactNode; right?: React.ReactNode }> = ({ children, right }) => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{ width: 4, height: 18, background: '#2A6EF0', borderRadius: 2 }} />
      <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>{children}</span>
    </div>
    {right}
  </div>
);

const UpdatedBadge: React.FC<{ date: string }> = ({ date }) => !date ? null : (
  <span style={{ fontSize: 11, color: 'var(--text-muted)', background: '#F4F6FA', padding: '2px 8px', borderRadius: 10 }}>최신 변경일 {date}</span>
);

const Tooltip: React.FC<{ text: string }> = ({ text }) => {
  const [show, setShow] = useState(false);
  return (
    <span style={{ position: 'relative', display: 'inline-flex' }}
      onMouseEnter={() => setShow(true)} onMouseLeave={() => setShow(false)}>
      <span style={{ fontSize: 11, color: 'var(--text-muted)', cursor: 'help' }}>(?)</span>
      {show && (
        <div style={{ position: 'absolute', top: '130%', left: 0, zIndex: 20, width: 210, background: '#1A1A2E', color: '#fff', fontSize: 11.5, lineHeight: 1.5, padding: '8px 10px', borderRadius: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.18)', whiteSpace: 'normal' }}>
          {text}
        </div>
      )}
    </span>
  );
};

const SiblingPicker: React.FC<{
  refs: SiblingRef[]; editable: boolean; students: Student[]; selfId: string; onChange: (refs: SiblingRef[]) => void;
}> = ({ refs, editable, students, selfId, onChange }) => {
  const [search, setSearch] = useState('');
  const [showList, setShowList] = useState(false);

  const resolve = (studentId: string) => students.find(s => s.id === studentId);
  const matches = search.trim()
    ? students.filter(s => s.id !== selfId && s.name.includes(search.trim()) && !refs.some(r => r.studentId === s.id)).slice(0, 8)
    : [];

  const addSibling = (s: Student) => {
    onChange([...refs, { id: `sib-${Date.now()}`, studentId: s.id, relation: '' }]);
    setSearch('');
    setShowList(false);
  };
  const updateRelation = (id: string, relation: string) => onChange(refs.map(r => r.id === id ? { ...r, relation } : r));
  const removeSibling = (id: string) => onChange(refs.filter(r => r.id !== id));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {refs.map(r => {
        const s = resolve(r.studentId);
        return (
          <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: 'var(--text-muted)' }}>
            {editable ? (
              <input value={r.relation} onChange={e => updateRelation(r.id, e.target.value)} placeholder="관계" style={{ ...inputS, fontSize: 11, padding: '2px 5px', width: 54 }} />
            ) : (
              <span>{r.relation || '형제'}</span>
            )}
            <span>· {s ? `${s.name}(${s.grade}-${s.cls})` : '학생 정보 없음'}</span>
            {editable && <X size={11} style={{ cursor: 'pointer' }} onClick={() => removeSibling(r.id)} />}
          </div>
        );
      })}
      {editable && (
        <div style={{ position: 'relative' }}>
          <input value={search} onChange={e => { setSearch(e.target.value); setShowList(true); }}
            onFocus={() => setShowList(true)}
            placeholder="형제자매 추가" style={{ ...inputS, fontSize: 11.5, padding: '3px 6px', width: 90 }} />
          {showList && search.trim() && (
            <div style={{ position: 'absolute', top: '110%', left: 0, zIndex: 10, background: '#fff', border: '1px solid #E7E7ED', borderRadius: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.08)', maxHeight: 160, overflowY: 'auto', width: 160 }}>
              {matches.length === 0 ? (
                <div style={{ padding: '6px 8px', fontSize: 12, color: 'var(--text-muted)' }}>검색 결과 없음</div>
              ) : matches.map(s => (
                <div key={s.id} onClick={() => addSibling(s)} style={{ padding: '5px 8px', fontSize: 12, cursor: 'pointer' }}>
                  {s.name} ({s.grade}-{s.cls})
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {!editable && refs.length === 0 && <span style={{ fontSize: 11.5, color: '#A0A0B8' }}>—</span>}
    </div>
  );
};

// 속이 빈 도넛 모양 표시(체크/충족 표시)
const Dot: React.FC<{ on: boolean }> = ({ on }) => (
  <span style={{ display: 'inline-block', width: 12, height: 12, borderRadius: '50%', border: `2.5px solid ${on ? '#2A6EF0' : 'transparent'}`, boxSizing: 'border-box' }} />
);

const CheckCell: React.FC<{ checked: boolean; editable: boolean; onToggle: () => void }> = ({ checked, editable, onToggle }) => (
  editable ? (
    <span onClick={onToggle} style={{ display: 'inline-block', width: 13, height: 13, borderRadius: '50%', border: `2.5px solid ${checked ? '#2A6EF0' : '#C7CBD6'}`, boxSizing: 'border-box', cursor: 'pointer' }} />
  ) : (
    <Dot on={checked} />
  )
);

const TagList: React.FC<{ tags: string[]; editable: boolean; color?: string; onChange?: (tags: string[]) => void }> = ({ tags, editable, color = '#2A6EF0', onChange }) => {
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
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
      {tags.map((t, i) => (
        <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 10px', borderRadius: 14, background: `${color}18`, color, fontSize: 12.5, fontWeight: 600 }}>
          {t}
          {editable && onChange && <X size={11} style={{ cursor: 'pointer' }} onClick={() => onChange(tags.filter((_, j) => j !== i))} />}
        </span>
      ))}
      {editable && onChange && (
        open ? (
          <input autoFocus value={input} onChange={e => setInput(e.target.value)}
            onBlur={() => { add(); setOpen(false); }}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } if (e.key === 'Escape') { setInput(''); setOpen(false); } }}
            placeholder="입력 후 Enter" style={{ border: '1px dashed #C7CBD6', borderRadius: 14, padding: '4px 10px', fontSize: 12.5, outline: 'none', width: 90, fontFamily: 'inherit' }} />
        ) : (
          <button onClick={() => setOpen(true)}
            style={{ width: 22, height: 22, borderRadius: '50%', border: '1px dashed #C7CBD6', background: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 14, lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>+</button>
        )
      )}
      {tags.length === 0 && !editable && <span style={{ fontSize: 13, color: '#A0A0B8' }}>—</span>}
    </div>
  );
};

const WELFARE_SERVICE_OPTIONS = ['학습·교육지원', '심리정서', '경제지원', '방과후 돌봄'];

const PickerTagList: React.FC<{ tags: string[]; editable: boolean; options: string[]; onChange?: (tags: string[]) => void }> = ({ tags, editable, options, onChange }) => {
  const [open, setOpen] = useState(false);
  const [customInput, setCustomInput] = useState('');
  const toggle = (opt: string) => {
    if (!onChange) return;
    onChange(tags.includes(opt) ? tags.filter(t => t !== opt) : [...tags, opt]);
  };
  const addCustom = () => {
    const v = customInput.trim();
    if (!v || !onChange) return;
    if (!tags.includes(v)) onChange([...tags, v]);
    setCustomInput('');
  };
  return (
    <div style={{ display: 'flex', flexWrap: 'nowrap', gap: 6, alignItems: 'center' }}>
      {tags.map((t, i) => (
        <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 10px', borderRadius: 8, background: '#EFF4FF', color: '#2A6EF0', fontSize: 12.5, fontWeight: 600, whiteSpace: 'nowrap' }}>
          {t}
          {editable && onChange && <X size={11} style={{ cursor: 'pointer' }} onClick={() => onChange(tags.filter((_, j) => j !== i))} />}
        </span>
      ))}
      {editable && onChange && (
        <div style={{ position: 'relative' }}>
          <button onClick={() => setOpen(p => !p)}
            style={{ width: 22, height: 22, borderRadius: '50%', border: '1px dashed #C7CBD6', background: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 14, lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>+</button>
          {open && (
            <div style={{ position: 'absolute', top: '110%', left: 0, zIndex: 10, background: '#fff', border: '1px solid #E7E7ED', borderRadius: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.08)', padding: 6, display: 'flex', flexDirection: 'column', gap: 2, whiteSpace: 'nowrap' }}>
              {options.map(opt => (
                <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, padding: '4px 8px', borderRadius: 6, cursor: 'pointer', background: tags.includes(opt) ? '#F4F6FA' : 'transparent' }}>
                  <input type="checkbox" checked={tags.includes(opt)} onChange={() => toggle(opt)} />
                  {opt}
                </label>
              ))}
              <div style={{ height: 1, background: '#E7E7ED', margin: '2px 0' }} />
              <input value={customInput} onChange={e => setCustomInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCustom(); } }}
                placeholder="직접 입력 후 Enter" style={{ border: '1px solid #E7E7ED', borderRadius: 6, padding: '4px 8px', fontSize: 12.5, outline: 'none', fontFamily: 'inherit' }} />
            </div>
          )}
        </div>
      )}
      {tags.length === 0 && !editable && <span style={{ fontSize: 13, color: '#A0A0B8' }}>—</span>}
    </div>
  );
};

const SubTabBar: React.FC<{ tabs: string[]; active: string; onChange: (t: string) => void }> = ({ tabs, active, onChange }) => (
  <div style={{ display: 'flex', gap: 4, borderBottom: '1px solid #E7E7ED' }}>
    {tabs.map(t => (
      <button key={t} onClick={() => onChange(t)}
        style={{ padding: '7px 12px', border: 'none', background: 'none', cursor: 'pointer', fontSize: 13.5, fontFamily: 'inherit',
          fontWeight: active === t ? 700 : 500, color: active === t ? '#2A6EF0' : 'var(--text-muted)',
          borderBottom: active === t ? '2px solid #2A6EF0' : '2px solid transparent', marginBottom: -1 }}>
        {t}
      </button>
    ))}
  </div>
);

const FileUploadField: React.FC<{
  files: { id: string; name: string; storedPath: string }[];
  editable: boolean;
  onAdd: (file: { name: string; path: string }) => void;
  onRemove: (id: string) => void;
  onOpen: (file: { id: string; name: string; storedPath: string }) => void;
}> = ({ files, editable, onAdd, onRemove, onOpen }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const handleFiles = (fileList: FileList | null) => {
    if (!fileList) return;
    Array.from(fileList).forEach(f => {
      const p = (f as any).path;
      if (p) onAdd({ name: f.name, path: p });
    });
  };
  const rowS: React.CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', fontSize: 13.5 };
  return (
    <div>
      <div style={{ background: '#F4F6FA', border: '1px solid #E7E7ED', borderRadius: 8, overflow: 'hidden' }}>
        {files.length === 0 ? (
          <div
            onDragOver={e => editable && e.preventDefault()}
            onDrop={e => { if (!editable) return; e.preventDefault(); handleFiles(e.dataTransfer.files); }}
            onClick={() => editable && inputRef.current?.click()}
            style={{ ...rowS, cursor: editable ? 'pointer' : 'default', color: 'var(--text-muted)' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><FileText size={13} />첨부된 파일 없음</span>
            {editable && <span>파일 끌어놓기 / 업로드</span>}
          </div>
        ) : (
          files.map((f, i) => (
            <div key={f.id}
              onDragOver={e => editable && e.preventDefault()}
              onDrop={e => { if (!editable) return; e.preventDefault(); handleFiles(e.dataTransfer.files); }}
              style={{ ...rowS, color: 'var(--text)', borderTop: i > 0 ? '1px solid #E7E7ED' : 'none' }}>
              <span onClick={() => onOpen(f)} style={{ cursor: 'pointer', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                <FileText size={13} style={{ flexShrink: 0 }} />{f.name}
              </span>
              {editable && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                  <span onClick={() => inputRef.current?.click()} style={{ cursor: 'pointer', color: 'var(--text-muted)' }}>파일 끌어놓기 / 업로드</span>
                  <button onClick={() => onRemove(f.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#bbb', padding: 0, display: 'flex' }}><X size={12} /></button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
      {editable && <input ref={inputRef} type="file" multiple style={{ display: 'none' }} onChange={e => { handleFiles(e.target.files); e.target.value = ''; }} />}
    </div>
  );
};

const ProfilePhoto: React.FC<{ path: string; editable: boolean; onPick: (path: string) => void }> = ({ path, editable, onPick }) => {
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
    const f = fileList?.[0] as any;
    if (!f?.path) return;
    const saved = await saveAttachment(f.path);
    if (saved) onPick(saved.storedPath);
  };

  return (
    <div
      onClick={() => editable && inputRef.current?.click()}
      style={{ width: 88, height: 110, flexShrink: 0, borderRadius: 8, background: '#F4F6FA', border: '1px dashed #C7CBD6', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', cursor: editable ? 'pointer' : 'default' }}>
      {url ? <img src={url} alt="프로필" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center' }}>프로필<br />사진</span>}
      {editable && <input ref={inputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={e => { handlePick(e.target.files); e.target.value = ''; }} />}
    </div>
  );
};

// ─── 메인 컴포넌트 ───────────────────────────────────────────────────────────────

export default function StudentDetail({ studentId, onBack, onUpdated }: Props) {
  const [record, setRecord]   = useState<FullStudent | null>(null);
  const [draft, setDraft]     = useState<FullStudent | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [saving, setSaving]   = useState(false);
  const [loading, setLoading] = useState(true);

  const [resources, setResources] = useState<ResourceRecord[]>([]);
  const [programs, setPrograms]   = useState<ProgramRecord[]>([]);
  const [counseling, setCounseling] = useState<CounselingRecord[]>([]);
  const [studentDirectory, setStudentDirectory] = useState<FullStudent[]>([]);

  const [activeGrade, setActiveGrade]     = useState(1);
  const [familyTab, setFamilyTab]         = useState('가족관계');
  const [schoolTab, setSchoolTab]         = useState('상담/프로그램 내역');
  const [pageTab, setPageTab]             = useState<'basic' | 'assessment'>('basic');
  const [previewFile, setPreviewFile]     = useState<{ id: string; name: string; storedPath: string } | null>(null);

  const load = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setLoading(true);
    const [allStudents, allRes, allProgs, allCouns] = await Promise.all([
      readData<FullStudent>('students.json'),
      readData<ResourceRecord & { userId: string }>('resources.json'),
      readData<ProgramRecord>('programs.json'),
      readData<CounselingRecord>('counseling.json'),
    ]);
    const found = allStudents.find(s => s.id === studentId) ?? null;
    setRecord(found);
    setActiveGrade(found?.currentGrade ?? Number(found?.grade) ?? 1);
    setResources(allRes.filter(r => (r.userId === uid || r.userId === '') && r.studentId === studentId));
    setPrograms(allProgs.filter(p => (p.userId === uid || p.userId === '') && p.participantStudentIds?.includes(studentId)));
    setCounseling(allCouns.filter(c => c.userId === uid && found && c.studentName === found.name));
    setStudentDirectory(allStudents.filter(s => (s as any).userId === uid || (s as any).userId === ''));
    setLoading(false);
  };

  useEffect(() => { load(); }, [studentId]);

  const startEdit = () => { setDraft(record ? JSON.parse(JSON.stringify(record)) : null); setEditMode(true); };
  const cancelEdit = () => { setDraft(null); setEditMode(false); };

  const handleSave = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      const all = await readData<FullStudent>('students.json');
      const now = new Date().toISOString().slice(0, 10);
      const curGrade = draft.currentGrade ?? activeGrade;
      const curGd = draft.gradeData?.[curGrade] ?? EMPTY_GRADE_INFO;
      const merged: FullStudent = {
        ...draft,
        contact: curGd.guardianPhone ?? '',
        studentPhone: curGd.studentPhone ?? '',
        detail: {
          ...EMPTY_DETAIL(),
          ...draft.detail,
          noteUpdatedAt: draft.detail?.note !== record?.detail?.note ? now : (draft.detail?.noteUpdatedAt || ''),
          familyUpdatedAt: JSON.stringify(draft.detail?.familyMembers) !== JSON.stringify(record?.detail?.familyMembers) ? now : (draft.detail?.familyUpdatedAt || ''),
          welfareOpinionUpdatedAt: draft.detail?.welfareOpinion !== record?.detail?.welfareOpinion ? now : (draft.detail?.welfareOpinionUpdatedAt || ''),
          teacherOpinionUpdatedAt: draft.detail?.teacherOpinion !== record?.detail?.teacherOpinion ? now : (draft.detail?.teacherOpinionUpdatedAt || ''),
          schoolOpinionUpdatedAt: draft.detail?.schoolOpinion !== record?.detail?.schoolOpinion ? now : (draft.detail?.schoolOpinionUpdatedAt || ''),
        },
      };
      await writeData('students.json', all.map(s => s.id === studentId ? { ...s, ...merged } : s));
      setRecord(merged);
      setDraft(null);
      setEditMode(false);
      onUpdated();
    } finally {
      setSaving(false);
    }
  };

  const handlePrint = async () => {
    if (!(window as any).electron?.savePDF) { alert('PDF 저장은 앱에서만 지원됩니다.'); return; }
    const result = await (window as any).electron.savePDF();
    if (result?.success) alert(`PDF 저장 완료!\n${result.filePath}`);
    else if (!result?.canceled) alert('PDF 저장 실패: ' + result?.error);
  };

  const cur = editMode ? draft : record;

  const setDetail = <K extends keyof NonNullable<FullStudent['detail']>>(key: K, value: NonNullable<FullStudent['detail']>[K]) => {
    setDraft(prev => prev ? { ...prev, detail: { ...EMPTY_DETAIL(), ...prev.detail, [key]: value } } : prev);
  };
  const setField = <K extends keyof FullStudent>(key: K, value: FullStudent[K]) => {
    setDraft(prev => prev ? { ...prev, [key]: value } : prev);
  };
  const setGradeField = <K extends keyof GradeInfo>(grade: number, key: K, value: GradeInfo[K]) => {
    setDraft(prev => {
      if (!prev) return prev;
      const gd = prev.gradeData ?? {};
      return { ...prev, gradeData: { ...gd, [grade]: { ...EMPTY_GRADE_INFO, ...gd[grade], [key]: value } } };
    });
  };

  const handleClose = () => {
    if (editMode && JSON.stringify(draft) !== JSON.stringify(record)) {
      if (!window.confirm('저장하지 않은 내용이 있습니다.\n닫으시겠습니까?')) return;
    }
    onBack();
  };

  if (loading || !cur) {
    return (
      <div style={{ position: 'fixed', top: 0, left: 'var(--sidebar-width)', right: 0, bottom: 0, background: 'var(--bg)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {loading ? '불러오는 중...' : '학생 정보를 찾을 수 없습니다.'}
      </div>
    );
  }

  const detail = { ...EMPTY_DETAIL(), ...cur.detail };
  const gradeData = cur.gradeData ?? {};
  const gradeNums = Array.from(new Set([...Object.keys(gradeData).map(Number), activeGrade, cur.currentGrade ?? 0].filter(n => n > 0))).sort((a, b) => a - b);
  const gd = gradeData[activeGrade] ?? EMPTY_GRADE_INFO;
  const age = cur.birthDate ? (new Date().getFullYear() - Number(cur.birthDate.slice(0, 4)) + 1) : null;
  const thisYear = new Date().getFullYear();
  const baseGrade = cur.currentGrade ?? (Number(cur.grade) || activeGrade);
  const gradeYear = (g: number) => thisYear - (baseGrade - g);

  const qualified60 = (() => { const r = parseFloat(cur.incomeRatio || ''); return !isNaN(r) && r <= 60; })();
  const legalQualified = cur.welfare_생계 || cur.welfare_의료 || cur.welfare_주거 || cur.welfare_교육 || cur.welfare_한부모 || cur.welfare_차상위 || qualified60;
  const nonLegalWelfare = cur.welfare_국가유형 || cur.welfare_다문화 || cur.welfare_조손 || cur.welfare_특수 || cur.welfare_기타 ||
    cur.welfare_다자녀 || cur.welfare_탈북 || cur.welfare_소년소녀 || cur.welfare_보훈대상 || cur.welfare_난민 || cur.welfare_위탁 || cur.welfare_외국인;
  const isPotential = !legalQualified && !cur.welfare_학교장 && nonLegalWelfare;
  const isGeneralQual = !legalQualified && !cur.welfare_학교장 && !nonLegalWelfare;

  const roleOptions: Array<NonNullable<GradeInfo['role']> | ''> = ["W'er", 'Agt', 'PM'];
  const curEnrollStatus: '전학' | '유예' | '재학' = cur.enrollStatus ?? (cur.enrolled === false ? '전학' : '재학');

  const boolField = (key: keyof Student) => !!(cur as any)[key];
  const toggleBool = (key: keyof Student) => setField(key as keyof FullStudent, !boolField(key) as any);

  const householdQualCols: Array<{ label: string; on: boolean }> = [
    { label: '생계', on: boolField('welfare_생계') },
    { label: '의료', on: boolField('welfare_의료') },
    { label: '주거', on: boolField('welfare_주거') },
    { label: '교육', on: boolField('welfare_교육') },
    { label: '한부모', on: boolField('welfare_한부모') },
    { label: '차상위', on: boolField('welfare_차상위') },
    { label: '60%이하', on: qualified60 },
    { label: '학교장', on: boolField('welfare_학교장') },
    { label: '잠재적', on: isPotential },
    { label: '일반', on: isGeneralQual },
  ];
  const computedHouseholdQual = householdQualCols.find(c => c.on)?.label || '—';

  const familyTypeGroups: Array<{ title: string; tooltip?: string; cols: Array<{ label: string; key: keyof Student; wrap?: boolean }> }> = [
    { title: '돌봄취약', tooltip: "'돌봄공백'과 '경제적취약성'이 발생하기 쉬운 가정입니다.\n기초생계지원과 방과후 돌봄, 정서적 멘토링이 우선적으로 필요한 가정입니다.", cols: [
      { label: '위탁', key: 'welfare_위탁' },
      { label: '조부모', key: 'welfare_조손' },
      { label: '한부모', key: 'welfare_한부모' },
    ] },
    { title: '이주배경', cols: [
      { label: '탈북', key: 'welfare_탈북' },
      { label: '난민', key: 'welfare_난민' },
      { label: '다\n문화', key: 'welfare_다문화', wrap: true },
      { label: '외국\n인', key: 'welfare_외국인', wrap: true },
    ] },
    { title: '예우', cols: [
      { label: '국가\n유공', key: 'welfare_국가유형', wrap: true },
      { label: '보훈\n대상', key: 'welfare_보훈대상', wrap: true },
    ] },
    { title: '양육가중', cols: [
      { label: '특수\n교육', key: 'welfare_특수', wrap: true },
      { label: '다자녀', key: 'welfare_다자녀' },
    ] },
  ];
  const computedFamilyType = familyTypeGroups.flatMap(g => g.cols).find(c => boolField(c.key))?.label.replace('\n', '') || '—';
  const computedGuardianRelation = detail.familyMembers.find(m => m.isPrimary)?.relation || '—';

  const autoProgramCount = programs.length;
  const autoScholarshipCount = resources.filter(r => (r.content || '').includes('장학') || (r.orgName || '').includes('장학')).length;

  return (
    <div style={{ position: 'fixed', top: 0, left: 'var(--sidebar-width)', right: 0, bottom: 0, background: 'var(--bg)', zIndex: 100, overflowY: 'auto' }}>
      <div style={{ position: 'fixed', top: 100, right: 10, zIndex: -1, display: 'flex', flexDirection: 'column' }}>
        <button onClick={() => setPageTab('basic')} style={{
          writingMode: 'vertical-rl', textOrientation: 'upright', letterSpacing: 2,
          padding: '16px 10px', minHeight: 140, border: 'none', borderRadius: '0 10px 10px 0',
          fontSize: 15, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer',
          background: pageTab === 'basic' ? '#2A6EF0' : '#EEF1F8',
          color: pageTab === 'basic' ? '#fff' : '#9aa3b5',
        }}>
          기본정보
        </button>
        <button onClick={() => setPageTab('assessment')} style={{
          writingMode: 'vertical-rl', textOrientation: 'upright', letterSpacing: 2,
          padding: '16px 10px', minHeight: 200, border: 'none', borderRadius: '0 10px 10px 0',
          fontSize: 15, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer',
          background: pageTab === 'assessment' ? '#2A6EF0' : '#EEF1F8',
          color: pageTab === 'assessment' ? '#fff' : '#9aa3b5',
        }}>
          사정Assessment
        </button>
      </div>
      <div style={{ padding: '24px 52px 20px 28px', pointerEvents: 'none' }}>
        <div style={{ display: 'flex', flexDirection: 'column', flexShrink: 0, height: 60, boxSizing: 'border-box', pointerEvents: 'auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', flex: 1 }}>
            <span onClick={handleClose} style={{ fontSize: 22, fontWeight: 700, color: 'var(--text)', cursor: 'pointer', lineHeight: 1 }}>학생세부정보</span>
            <span style={{ fontSize: 14, color: 'var(--text-muted)', marginLeft: 12, lineHeight: 1 }}>
              <span onClick={handleClose} style={{ cursor: 'pointer' }}>학생관리</span> {'>'} <span onClick={handleClose} style={{ cursor: 'pointer' }}>학생정보</span> {'>'} {cur.name}
            </span>
            <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
              {editMode ? (
                <>
                  <ActionButton variant="secondary" onClick={cancelEdit}>취소</ActionButton>
                  <ActionButton variant="primary" onClick={handleSave} disabled={saving}>{saving ? '저장 중...' : '저장'}</ActionButton>
                </>
              ) : (
                <>
                  <ActionButton variant="primary" onClick={handlePrint}>프린터</ActionButton>
                  <ActionButton variant="primary" onClick={startEdit}>수정</ActionButton>
                </>
              )}
              <ActionButton variant="secondary" onClick={handleClose}>닫기</ActionButton>
            </div>
          </div>
          <div style={{ height: 1, background: 'var(--border)' }} />
        </div>

        {pageTab === 'basic' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.05fr) minmax(0,0.95fr)', gridAutoRows: 'auto', gap: 14, marginTop: 12, pointerEvents: 'auto' }}>

          {/* ── 기본정보 영역 ── */}
          <div style={cardS}>
            <CardTitle right={
              <div style={{ display: 'flex', gap: 8 }}>
                <div style={{ display: 'flex', border: '1px solid #E7E7ED', borderRadius: 7, overflow: 'hidden' }}>
                  {(['전학', '유예', '재학'] as const).map((opt, i) => (
                    <button key={opt} disabled={!editMode}
                      onClick={() => { setField('enrollStatus', opt); setField('enrolled', opt === '재학'); }}
                      style={{ padding: '3px 22px', border: 'none', borderRight: i < 2 ? '1px solid #E7E7ED' : 'none', background: curEnrollStatus === opt ? '#2A6EF0' : '#fff', color: curEnrollStatus === opt ? '#fff' : 'var(--text-muted)', fontSize: 12.5, fontWeight: 600, cursor: editMode ? 'pointer' : 'default' }}>
                      {opt}
                    </button>
                  ))}
                </div>
                <div style={{ border: '1px solid #E7E7ED', borderRadius: 7, overflow: 'hidden', minWidth: 240 }}>
                  <div style={{ display: 'flex', fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textAlign: 'center', background: '#F4F6FA', whiteSpace: 'nowrap' }}>
                    <div style={{ flex: 2, padding: '1px 0', borderRight: '1px solid #E7E7ED' }}>사례관리</div>
                    <div style={{ flex: 1, padding: '1px 0' }}>프로그램 관리</div>
                  </div>
                  <div style={{ display: 'flex' }}>
                    {roleOptions.map((r, i) => (
                      <button key={r} disabled={!editMode}
                        onClick={() => setGradeField(activeGrade, 'role', r)}
                        style={{ flex: 1, padding: '3px 12px', border: 'none', borderRight: i < roleOptions.length - 1 ? '1px solid #E7E7ED' : 'none', background: gd.role === r ? '#2A6EF0' : '#fff', color: gd.role === r ? '#fff' : 'var(--text-muted)', fontSize: 11, fontWeight: 700, cursor: editMode ? 'pointer' : 'default' }}>
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            }>기본정보 영역</CardTitle>

            <div style={{ border: '1px solid #E7E7ED', borderRadius: 10, padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', gap: 14 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, justifyContent: 'center', minWidth: 100, flexShrink: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 20, fontWeight: 800 }}>{cur.name}</span>
                      {gd.role && <span style={{ padding: '2px 9px', borderRadius: 6, fontSize: 11.5, fontWeight: 700, background: '#2A6EF0', color: '#fff' }}>{gd.role}</span>}
                    </div>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{cur.gender} · {age !== null ? `${age}세` : '나이 미상'}{cur.birthDate ? `(${cur.birthDate})` : ''}</span>
                    <div style={{ height: 8 }} />
                    <SiblingPicker refs={detail.siblingRefs} editable={editMode} students={studentDirectory} selfId={studentId} onChange={t => setDetail('siblingRefs', t)} />
                  </div>

                  <div style={{ width: 1, background: '#E7E7ED', flexShrink: 0 }} />

                  <div style={{ flex: 1, display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 22 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>가구자격</div>
                      <div style={{ fontSize: 15, fontWeight: 700 }}>{computedHouseholdQual}</div>
                      {cur.incomeRatio && <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text)' }}>({cur.incomeRatio}%)</div>}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>가정유형</div>
                      <div style={{ fontSize: 15, fontWeight: 700 }}>{computedFamilyType}</div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>주양육자</div>
                      <div style={{ fontSize: 15, fontWeight: 700 }}>{computedGuardianRelation}</div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>참여P/G</div>
                      <div style={{ fontSize: 15, fontWeight: 700 }}>{autoProgramCount}개</div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>장학금</div>
                      <div style={{ fontSize: 15, fontWeight: 700 }}>{autoScholarshipCount}회</div>
                    </div>
                  </div>

                  <table style={{ borderCollapse: 'collapse', flex: 1.1, height: 'fit-content', border: '1px solid #E7E7ED' }}>
                    <thead>
                      <tr>
                        <th style={{ ...thL, width: 68 }} rowSpan={2}>학년도</th>
                        <th style={{ ...thL, width: 68 }} rowSpan={2}>학년·반</th>
                        <th style={{ ...thL, width: 68 }} rowSpan={2}>담임교사</th>
                        <th style={{ ...thL, width: 68 }} rowSpan={2}>가구자격</th>
                      </tr>
                    </thead>
                    <tbody>
                      {gradeNums.slice().reverse().map(g => {
                        const row = gradeData[g] ?? EMPTY_GRADE_INFO;
                        return (
                          <tr key={g}>
                            <td style={tdL}>{gradeYear(g)}</td>
                            <td style={tdL}>{g}-{row.class ?? '—'}</td>
                            <td style={tdL}>
                              {editMode ? <input value={row.teacher} onChange={e => setGradeField(g, 'teacher', e.target.value)} style={{ ...inputS, width: '100%', textAlign: 'center', padding: '4px 6px', fontSize: 12.5, borderRadius: 0 }} /> : (row.teacher || '—')}
                            </td>
                            <td style={tdL}>{row.householdQualification || cur.householdQual || '—'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {editMode && (
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>가구자격/가정유형은 아래 표 체크값, 주양육자는 가족 영역 가족관계 표 체크값, 참여P/G·장학금은 자동 집계됩니다</div>
                )}

                <div style={{ height: 1, background: '#E7E7ED' }} />

                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, flexShrink: 0 }}>필요 복지서비스</span>
                  <PickerTagList tags={detail.welfareServices} editable={editMode} options={WELFARE_SERVICE_OPTIONS} onChange={t => setDetail('welfareServices', t)} />
                </div>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <div style={{ flex: 0.6, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={labelS}>학생 연락처</span>
                {editMode ? <input value={gd.studentPhone} onChange={e => setGradeField(activeGrade, 'studentPhone', formatPhone(e.target.value))} style={inputGrayS} /> : <div style={grayBoxS}>{gd.studentPhone || '—'}</div>}
              </div>
              <div style={{ flex: 0.6, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={labelS}>주양육자 연락처</span>
                {editMode ? <input value={gd.guardianPhone} onChange={e => setGradeField(activeGrade, 'guardianPhone', formatPhone(e.target.value))} style={inputGrayS} /> : <div style={grayBoxS}>{gd.guardianPhone || '—'}</div>}
              </div>
              <div style={{ flex: 2.1, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={labelS}>주소</span>
                {editMode ? (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input value={gd.zipCode} onChange={e => setGradeField(activeGrade, 'zipCode', e.target.value)} placeholder="우편번호" style={{ ...inputGrayS, width: 90 }} />
                    <input value={gd.address} onChange={e => setGradeField(activeGrade, 'address', e.target.value)} style={{ ...inputGrayS, flex: 1 }} />
                  </div>
                ) : (
                  <div style={grayBoxS}>{gd.address ? `${gd.zipCode ? `(우.${gd.zipCode}) ` : ''}${gd.address}` : '—'}</div>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 14, alignItems: 'stretch', marginTop: 10 }}>
              <ProfilePhoto path={detail.photoPath} editable={editMode} onPick={p => setDetail('photoPath', p)} />

              {/* 학생자격 */}
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>
                  학생자격 <span style={{ fontWeight: 700, fontSize: 11.5, color: 'var(--text-muted)' }}>(중위소득: <span style={{ color: 'var(--text)' }}>{cur.incomeRatio || '00'}%</span>)</span>
                </div>
                <table style={{ borderCollapse: 'collapse', tableLayout: 'fixed' }}>
                  <colgroup>{Array.from({ length: 10 }, (_, i) => <col key={i} style={{ width: COL_W_QUAL }} />)}</colgroup>
                  <thead>
                    <tr>
                      <th style={{ ...thL, height: TITLE_H }} colSpan={4}>수급자</th>
                      <th style={thV} rowSpan={2}>한부모</th>
                      <th style={thV} rowSpan={2}>차상위</th>
                      <th style={thV} rowSpan={2}>60%</th>
                      <th style={thV} rowSpan={2}>학교장</th>
                      <th style={thV} rowSpan={2}>잠재적</th>
                      <th style={thV} rowSpan={2}>일반</th>
                    </tr>
                    <tr>
                      <th style={thVTall}>생계</th><th style={thVTall}>의료</th><th style={thVTall}>주거</th><th style={thVTall}>교육</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td style={tdCompact}><CheckCell checked={boolField('welfare_생계')} editable={editMode} onToggle={() => toggleBool('welfare_생계')} /></td>
                      <td style={tdCompact}><CheckCell checked={boolField('welfare_의료')} editable={editMode} onToggle={() => toggleBool('welfare_의료')} /></td>
                      <td style={tdCompact}><CheckCell checked={boolField('welfare_주거')} editable={editMode} onToggle={() => toggleBool('welfare_주거')} /></td>
                      <td style={tdCompact}><CheckCell checked={boolField('welfare_교육')} editable={editMode} onToggle={() => toggleBool('welfare_교육')} /></td>
                      <td style={tdCompact}><CheckCell checked={boolField('welfare_한부모')} editable={editMode} onToggle={() => toggleBool('welfare_한부모')} /></td>
                      <td style={tdCompact}><CheckCell checked={boolField('welfare_차상위')} editable={editMode} onToggle={() => toggleBool('welfare_차상위')} /></td>
                      <td style={tdCompact}><Dot on={qualified60} /></td>
                      <td style={tdCompact}><CheckCell checked={boolField('welfare_학교장')} editable={editMode} onToggle={() => toggleBool('welfare_학교장')} /></td>
                      <td style={tdCompact}><Dot on={isPotential} /></td>
                      <td style={tdCompact}><Dot on={isGeneralQual} /></td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* 가정유형: 돌봄취약/이주배경/예우/양육가중 4개 표 */}
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>
                  가정유형 <span style={{ fontWeight: 400, fontSize: 11, color: 'var(--text-muted)' }}>(일반가정 포함)중복체크 가능</span>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'nowrap' }}>
                  {familyTypeGroups.map(group => (
                    <table key={group.title} style={{ borderCollapse: 'collapse', border: '1px solid #E7E7ED', tableLayout: 'fixed' }}>
                      <colgroup>{group.cols.map((c, i) => <col key={i} style={{ width: COL_W }} />)}</colgroup>
                      <thead>
                        <tr>
                          <th style={{ ...thL, whiteSpace: 'nowrap', height: TITLE_H }} colSpan={group.cols.length}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>{group.title}{group.tooltip && <Tooltip text={group.tooltip} />}</span>
                          </th>
                        </tr>
                        {group.title === '이주배경' && (
                          <tr>
                            <th style={{ ...thL, fontWeight: 400, padding: '0 4px', fontSize: 10.5, height: SUB_H }} colSpan={group.cols.length}>
                              {editMode ? (
                                <input value={detail.migrationCountry} onChange={e => setDetail('migrationCountry', e.target.value)} placeholder="국가명" style={{ ...inputS, fontSize: 10.5, padding: '0px 3px', width: 40, height: 14, textAlign: 'center' }} />
                              ) : (
                                <>국가: {detail.migrationCountry || '—'}</>
                              )}
                            </th>
                          </tr>
                        )}
                        <tr>{group.cols.map(c => {
                          const isCountry = group.title === '이주배경';
                          const s = c.wrap ? (isCountry ? thV2 : thV2Tall) : (isCountry ? thV : thVTall);
                          return <th key={c.label} style={s}>{c.label}</th>;
                        })}</tr>
                      </thead>
                      <tbody>
                        <tr>{group.cols.map(c => (
                          <td key={c.label} style={tdCompact}>
                            <CheckCell checked={boolField(c.key)} editable={editMode} onToggle={() => toggleBool(c.key)} />
                          </td>
                        ))}</tr>
                      </tbody>
                    </table>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, marginBottom: 4 }}>
                <span style={{ fontSize: 14, fontWeight: 700 }}>비고</span>
                <UpdatedBadge date={detail.noteUpdatedAt} />
              </div>
              {editMode ? (
                <textarea value={detail.note} onChange={e => setDetail('note', e.target.value)} style={{ ...textareaS, ...grayBoxS }} />
              ) : (
                <div style={{ ...grayBoxS, fontSize: 13.5, whiteSpace: 'pre-wrap', minHeight: 40 }}>{detail.note || '—'}</div>
              )}
            </div>
          </div>

          {/* ── 가족 영역 ── */}
          <div style={cardS}>
            <CardTitle>1. 가족 영역</CardTitle>

            <div>
              <div style={{ fontSize: 14, fontWeight: 700, marginTop: 10, marginBottom: 4 }}>양육환경</div>
              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 13.5, alignItems: 'center' }}>
                {([
                  { key: '한부모' as const, subs: ['부', '모'] },
                  { key: '조손' as const, subs: ['조부', '조모'] },
                  { key: '일반' as const, subs: ['부', '모'] },
                  { key: '기타' as const, subs: [] as string[] },
                ]).map(opt => (
                  <div key={opt.key} style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: editMode ? 'pointer' : 'default' }}>
                      <input type="checkbox" readOnly={!editMode} tabIndex={editMode ? 0 : -1} checked={detail.familyEnvType === opt.key} onChange={() => editMode && setDetail('familyEnvType', opt.key)} style={{ accentColor: '#2A6EF0', pointerEvents: editMode ? 'auto' : 'none' }} />
                      {opt.key}
                    </label>
                    {opt.subs.length > 0 && (
                      <span style={{ display: 'flex', alignItems: 'center' }}>
                        (
                        {opt.subs.map((sub, i) => (
                          <label key={sub} style={{ display: 'flex', alignItems: 'center', gap: 2, cursor: editMode ? 'pointer' : 'default', marginLeft: i > 0 ? 4 : 0 }}>
                            <input type="checkbox" readOnly={!editMode} tabIndex={editMode ? 0 : -1}
                              checked={detail.familyEnvType === opt.key && detail.familyEnvSub === sub}
                              onChange={() => { if (!editMode) return; setDetail('familyEnvType', opt.key); setDetail('familyEnvSub', sub); }}
                              style={{ accentColor: '#2A6EF0', pointerEvents: editMode ? 'auto' : 'none' }} />
                            {sub}
                          </label>
                        ))}
                        )
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 10 }}>
              <span style={{ fontSize: 14, fontWeight: 700 }}>취침시간</span>
              <div style={{ ...grayBoxS, display: 'flex', alignItems: 'center', gap: 5, fontSize: 13.5, flex: 1 }}>
                {editMode ? (
                  <>
                    <span>취침</span>
                    <input value={detail.bedTime} onChange={e => setDetail('bedTime', formatTime(e.target.value))} style={{ ...inputS, background: 'transparent', border: 'none', padding: 0, fontSize: 13.5, width: 36, textAlign: 'center' }} maxLength={5} />
                    <span>~ 기상</span>
                    <input value={detail.wakeTime} onChange={e => setDetail('wakeTime', formatTime(e.target.value))} style={{ ...inputS, background: 'transparent', border: 'none', padding: 0, fontSize: 13.5, width: 36, textAlign: 'center' }} maxLength={5} />
                  </>
                ) : (
                  <span>{detail.bedTime || detail.wakeTime ? `취침 ${detail.bedTime || '—'} ~ 기상 ${detail.wakeTime || '—'}` : '—'}</span>
                )}
                {sleepDuration(detail.bedTime, detail.wakeTime) && <span style={{ color: 'var(--text-muted)', fontSize: 12.5 }}>({sleepDuration(detail.bedTime, detail.wakeTime)})</span>}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 20 }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 700, marginTop: 10, marginBottom: 4 }}>식사 여부</div>
                {(['semester', 'vacation'] as const).map(period => (
                  <div key={period} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 4, fontSize: 13, minHeight: 34, boxSizing: 'border-box' }}>
                    <LabelBox width={69}>{period === 'semester' ? '학기 중' : '방학 중'}</LabelBox>
                    {(['breakfast', 'lunch', 'dinner'] as const).map(meal => (
                      <label key={meal} style={{ display: 'flex', alignItems: 'center', gap: 3, cursor: editMode ? 'pointer' : 'default' }}>
                        <input type="checkbox" readOnly={!editMode} tabIndex={editMode ? 0 : -1} checked={detail.meal[period][meal]}
                          onChange={() => { if (!editMode) return; setDetail('meal', { ...detail.meal, [period]: { ...detail.meal[period], [meal]: !detail.meal[period][meal] } }); }}
                          style={{ accentColor: '#2A6EF0', pointerEvents: editMode ? 'auto' : 'none' }} />
                        {meal === 'breakfast' ? '아침식사' : meal === 'lunch' ? '점심식사' : '저녁식사'}
                      </label>
                    ))}
                  </div>
                ))}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 700, marginTop: 10, marginBottom: 4 }}>식사방법</div>
                {(['semester', 'vacation'] as const).map(period => (
                  <div key={period} style={{ marginBottom: 4, minHeight: 34, boxSizing: 'border-box', display: 'flex', alignItems: 'center' }}>
                    {editMode ? (
                      <input value={period === 'semester' ? detail.meal.methodSemester : detail.meal.methodVacation}
                        onChange={e => setDetail('meal', { ...detail.meal, [period === 'semester' ? 'methodSemester' : 'methodVacation']: e.target.value })}
                        style={{ ...inputGrayS, width: '100%', boxSizing: 'border-box' }} placeholder="평균식사 횟수, 누구와 어떻게 먹는가" />
                    ) : (
                      <div style={{ ...grayBoxS, width: '100%', boxSizing: 'border-box', color: (period === 'semester' ? detail.meal.methodSemester : detail.meal.methodVacation) ? 'var(--text)' : 'var(--text-muted)' }}>
                        {(period === 'semester' ? detail.meal.methodSemester : detail.meal.methodVacation) || '평균식사 횟수, 누구와 어떻게 먹는가'}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <SubTabBar tabs={['가족관계', '주거환경', '메모']} active={familyTab} onChange={setFamilyTab} />
              <div style={{ paddingTop: 10 }}>
                {familyTab === '가족관계' ? (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ borderCollapse: 'collapse', width: '100%' }}>
                      <colgroup>
                        <col style={{ width: 44 }} /><col style={{ width: 70 }} /><col style={{ width: 64 }} /><col style={{ width: 50 }} />
                        <col style={{ width: 70 }} /><col style={{ width: 40 }} /><col style={{ width: 125 }} /><col />
                        {editMode && <col style={{ width: 28 }} />}
                      </colgroup>
                      <thead>
                        <tr>
                          <th style={thL}>주양육자</th>
                          <th style={thL}>성명</th><th style={thL}>관계</th><th style={thL}>연령</th><th style={thL}>직업</th>
                          <th style={thL}>동거</th><th style={thL}>연락처</th><th style={thL}>비고 (건강·국적·형제)</th>
                          {editMode && <th style={thL} />}
                        </tr>
                      </thead>
                      <tbody>
                        {detail.familyMembers.length === 0 && !editMode && (
                          <tr><td style={tdL} colSpan={8}>등록된 가족관계가 없습니다.</td></tr>
                        )}
                        {detail.familyMembers.map((m, i) => (
                          <tr key={m.id}>
                            <td style={tdL}>
                              <CheckCell checked={m.isPrimary} editable={editMode} onToggle={() => setDetail('familyMembers', detail.familyMembers.map((x, j) => ({ ...x, isPrimary: j === i })))} />
                            </td>
                            {(['name', 'relation', 'age', 'job'] as const).map(k => (
                              <td key={k} style={tdL}>
                                {editMode ? <input value={m[k]} onChange={e => setDetail('familyMembers', detail.familyMembers.map((x, j) => j === i ? { ...x, [k]: e.target.value } : x))} style={{ ...inputS, width: '100%', textAlign: 'center' }} /> : m[k] || '—'}
                              </td>
                            ))}
                            <td style={tdL}>
                              <span onClick={() => editMode && setDetail('familyMembers', detail.familyMembers.map((x, j) => j === i ? { ...x, cohabiting: !x.cohabiting } : x))} style={{ cursor: editMode ? 'pointer' : 'default' }}>
                                {m.cohabiting ? 'O' : 'X'}
                              </span>
                            </td>
                            <td style={tdL}>
                              {editMode ? <input value={m.contact} onChange={e => setDetail('familyMembers', detail.familyMembers.map((x, j) => j === i ? { ...x, contact: formatPhone(e.target.value) } : x))} style={{ ...inputS, width: '100%', textAlign: 'center' }} /> : m.contact || '—'}
                            </td>
                            <td style={{ ...tdL, textAlign: 'left' }}>
                              {editMode ? <input value={m.note} onChange={e => setDetail('familyMembers', detail.familyMembers.map((x, j) => j === i ? { ...x, note: e.target.value } : x))} style={{ ...inputS, width: '100%' }} /> : m.note || '—'}
                            </td>
                            {editMode && (
                              <td style={tdL}>
                                <button onClick={() => setDetail('familyMembers', detail.familyMembers.filter((_, j) => j !== i))} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#bbb' }}><X size={13} /></button>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {editMode && (
                      <button onClick={() => setDetail('familyMembers', [...detail.familyMembers, { id: `fm-${Date.now()}`, name: '', relation: '', age: '', job: '', cohabiting: false, contact: '', note: '', isPrimary: detail.familyMembers.length === 0 } as FamilyMember])}
                        style={{ marginTop: 6, padding: '5px 12px', border: '1px dashed #C7CBD6', borderRadius: 6, background: 'none', cursor: 'pointer', fontSize: 12.5, color: 'var(--text-muted)' }}>+ 가족 추가</button>
                    )}
                  </div>
                ) : familyTab === '주거환경' ? (
                  editMode ? <textarea value={detail.housingEnv} onChange={e => setDetail('housingEnv', e.target.value)} style={textareaS} /> : <div style={textDisplayS}>{detail.housingEnv || '—'}</div>
                ) : (
                  editMode ? (
                    <textarea value={detail.familyMemo} onChange={e => setDetail('familyMemo', e.target.value)} style={{ ...textareaS, ...grayBoxS }} />
                  ) : (
                    <div style={{ ...grayBoxS, fontSize: 13.5, whiteSpace: 'pre-wrap', minHeight: 40 }}>{detail.familyMemo || '—'}</div>
                  )
                )}
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 10, marginBottom: 4 }}>
                <span style={{ color: '#e11d48', fontSize: 14, fontWeight: 700 }}>*</span>
                <span style={{ fontSize: 14, fontWeight: 700 }}>가정방문 기록지</span>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>(양식지 참고)</span>
              </div>
              <FileUploadField
                files={detail.homeVisitFiles}
                editable={editMode}
                onOpen={f => setPreviewFile(f)}
                onAdd={async f => {
                  const saved = await saveAttachment(f.path);
                  if (saved) setDetail('homeVisitFiles', [...detail.homeVisitFiles, { id: `hv-${Date.now()}`, name: saved.name, storedPath: saved.storedPath }]);
                }}
                onRemove={id => setDetail('homeVisitFiles', detail.homeVisitFiles.filter(f => f.id !== id))}
              />
            </div>
          </div>

          {/* ── 학교 영역 ── */}
          <div style={cardS}>
            <CardTitle>2. 학교 영역</CardTitle>

            <div>
              <SubTabBar tabs={['상담/프로그램 내역', '학교생활', '메모 및 의견']} active={schoolTab} onChange={setSchoolTab} />
              <div style={{ paddingTop: 10 }}>
                {schoolTab === '상담/프로그램 내역' ? (
                  <div style={{ display: 'flex', gap: 14, marginTop: 10 }}>
                    <div style={{ flex: 3, minWidth: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>상담 내역</div>
                      {counseling.length === 0 ? <div style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>등록된 상담 기록이 없습니다.</div> : (
                        <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
                          <colgroup>
                            <col style={{ width: 68 }} /><col style={{ width: 34 }} /><col style={{ width: 96 }} /><col />
                          </colgroup>
                          <thead>
                            <tr><th style={thL}>날짜</th><th style={thL}>관계</th><th style={thL}>상담유형</th><th style={thL}>내용</th></tr>
                          </thead>
                          <tbody>
                            {counseling.sort((a, b) => b.date.localeCompare(a.date)).map(c => (
                              <tr key={c.id}>
                                <td style={{ ...tdL, whiteSpace: 'nowrap' }}>{c.date.replace(/^20/, '')}</td>
                                <td style={tdL}>{c.relations?.map(r => RELATION_OPTIONS.find(o => o.key === r)?.short || r).join(',') || '—'}</td>
                                <td style={tdL}>{c.counselingType || '—'}</td>
                                <td style={{ ...tdL, textAlign: 'left' }}>{c.content || '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>

                    <div style={{ width: 1, background: '#E7E7ED', flexShrink: 0 }} />

                    <div style={{ flex: 2, minWidth: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>교내 프로그램</div>
                      {programs.length === 0 ? <div style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>참여 중인 교내 프로그램이 없습니다.</div> : (
                        <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
                          <colgroup>
                            <col style={{ width: 42 }} /><col /><col style={{ width: 70 }} /><col style={{ width: 60 }} />
                          </colgroup>
                          <thead><tr><th style={thL}>날짜</th><th style={thL}>프로그램 명</th><th style={thL}>횟수</th><th style={thL}>비고</th></tr></thead>
                          <tbody>
                            {programs.slice().sort((a, b) => b.year.localeCompare(a.year)).map(p => {
                              const total = (p.sessionDates || []).filter(Boolean).length;
                              const attended = (p.attendance?.[studentId] || []).filter(Boolean).length;
                              return (
                                <tr key={p.id}>
                                  <td style={tdL}>{p.year}</td>
                                  <td style={tdL}>{p.name}</td>
                                  <td style={tdL}>{total}강/{attended}회</td>
                                  <td style={tdL}>{p.division || '—'}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </div>
                ) : schoolTab === '학교생활' ? (
                  editMode ? <textarea value={detail.schoolLife} onChange={e => setDetail('schoolLife', e.target.value)} style={textareaS} /> : <div style={textDisplayS}>{detail.schoolLife || '—'}</div>
                ) : (
                  <div style={{ display: 'flex', gap: 14 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 14, fontWeight: 700, marginTop: 10, marginBottom: 4 }}>메모</div>
                      {editMode ? (
                        <textarea value={detail.schoolMemo} onChange={e => setDetail('schoolMemo', e.target.value)} style={{ ...textareaS, ...grayBoxS }} />
                      ) : (
                        <div style={{ ...grayBoxS, fontSize: 13.5, whiteSpace: 'pre-wrap', minHeight: 40 }}>{detail.schoolMemo || '—'}</div>
                      )}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, marginBottom: 4 }}>
                        <span style={{ fontSize: 14, fontWeight: 700 }}>의견</span>
                        <UpdatedBadge date={detail.schoolOpinionUpdatedAt} />
                      </div>
                      {editMode ? (
                        <textarea value={detail.schoolOpinion} onChange={e => setDetail('schoolOpinion', e.target.value)} style={{ ...textareaS, ...grayBoxS }} />
                      ) : (
                        <div style={{ ...grayBoxS, fontSize: 13.5, whiteSpace: 'pre-wrap', minHeight: 40 }}>{detail.schoolOpinion || '—'}</div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ── 지역사회 영역 ── */}
          <div style={cardS}>
            <CardTitle>3. 지역사회 영역</CardTitle>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10 }}>
              <span style={{ fontSize: 12, fontWeight: 700, flexShrink: 0 }}>방과후 활동</span>
              <TagList tags={detail.afterSchoolTags} editable={editMode} onChange={t => setDetail('afterSchoolTags', t)} />
            </div>

            <div>
              <div style={{ fontSize: 14, fontWeight: 700, marginTop: 10, marginBottom: 4 }}>서비스 연계 <span style={{ fontWeight: 400, fontSize: 11, color: 'var(--text-muted)' }}>(기관연계·장학금·긴급지원금 등)</span></div>
              {resources.length === 0 ? <div style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>등록된 서비스 연계 내역이 없습니다.</div> : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
                    <colgroup>
                      <col style={{ width: 70 }} /><col style={{ width: 46 }} /><col /><col style={{ width: 76 }} /><col style={{ width: 70 }} />
                    </colgroup>
                    <thead><tr><th style={thL}>신청일</th><th style={thL}>구분</th><th style={thL}>연계내용</th><th style={thL}>금액</th><th style={thL}>비고</th></tr></thead>
                    <tbody>
                      {resources.slice().sort((a, b) => b.appliedDate.localeCompare(a.appliedDate)).map(r => (
                        <tr key={r.id}>
                          <td style={tdL}>{r.appliedDate || '—'}</td>
                          <td style={tdL}>{RESOURCE_CATEGORIES.find(c => c.id === r.categoryId)?.label || '—'}</td>
                          <td style={{ ...tdL, textAlign: 'left', padding: '4px 6px 4px 10px' }}>
                            {r.orgName && <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{r.orgName}</div>}
                            <div>{r.content || '—'}</div>
                          </td>
                          <td style={tdL}>{r.amount ? Number(r.amount).toLocaleString() : '—'}</td>
                          <td style={tdL}>{r.note || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: 12 }}>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, marginBottom: 4 }}>
                  <span style={{ fontSize: 14, fontWeight: 700 }}>교육복지사 의견</span>
                  <UpdatedBadge date={detail.welfareOpinionUpdatedAt} />
                </div>
                {editMode ? (
                  <textarea value={detail.welfareOpinion} onChange={e => setDetail('welfareOpinion', e.target.value)} style={{ ...textareaS, ...grayBoxS }} />
                ) : (
                  <div style={{ ...grayBoxS, fontSize: 13.5, whiteSpace: 'pre-wrap', minHeight: 40 }}>{detail.welfareOpinion || '—'}</div>
                )}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, marginBottom: 4 }}>
                  <span style={{ fontSize: 14, fontWeight: 700 }}>담임교사 및 외부담당자 의견</span>
                  <UpdatedBadge date={detail.teacherOpinionUpdatedAt} />
                </div>
                {editMode ? (
                  <textarea value={detail.teacherOpinion} onChange={e => setDetail('teacherOpinion', e.target.value)} style={{ ...textareaS, ...grayBoxS }} />
                ) : (
                  <div style={{ ...grayBoxS, fontSize: 13.5, whiteSpace: 'pre-wrap', minHeight: 40 }}>{detail.teacherOpinion || '—'}</div>
                )}
              </div>
            </div>
          </div>

        </div>
        )}

        {pageTab === 'assessment' && (
          <div style={{ ...cardS, marginTop: 12, alignItems: 'center', justifyContent: 'center', minHeight: 300, color: 'var(--text-muted)', fontSize: 15, pointerEvents: 'auto' }}>
            사정 Assessment 영역은 준비 중입니다.
          </div>
        )}
      </div>

      {previewFile && <FilePreviewModal file={previewFile as any} onClose={() => setPreviewFile(null)} />}
    </div>
  );
}
