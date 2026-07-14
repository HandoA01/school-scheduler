import React, { useState, useEffect, useRef } from 'react';
import { X, FileText, Printer, Pencil, Save } from 'lucide-react';
import { auth } from '../firebase';
import { readData, writeData, saveAttachment, readAttachmentBytes } from '../lib/storage';
import type { Student, StudentFormData, GradeInfo, FamilyMember, CounselingRecord } from '../types';
import { EMPTY_GRADE_INFO, EMPTY_DETAIL } from '../constants/student';
import type { ProgramRecord } from '../constants/program';
import { RESOURCE_CATEGORIES, type ResourceRecord } from '../constants/resource';
import FilePreviewModal from '../components/FilePreviewModal';

type FullStudent = Student & Partial<StudentFormData> & { userId?: string };

interface Props {
  studentId: string;
  onBack: () => void;
  onUpdated: () => void;
}

// ─── 공통 스타일 ────────────────────────────────────────────────────────────────

const cardS: React.CSSProperties = { background: '#fff', border: '1px solid #E7E7ED', borderRadius: 10, padding: 18, display: 'flex', flexDirection: 'column', gap: 12 };
const inputS: React.CSSProperties = { padding: '6px 9px', border: '1px solid #E7E7ED', borderRadius: 6, fontSize: 14, color: 'var(--text)', background: '#fff', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' };
const labelS: React.CSSProperties = { fontSize: 12.5, color: 'var(--text-muted)', flexShrink: 0 };
const textareaS: React.CSSProperties = { ...inputS, width: '100%', minHeight: 64, resize: 'vertical', lineHeight: 1.5 };
const thL: React.CSSProperties = { padding: '6px 8px', background: '#F4F6FA', border: '1px solid #E7E7ED', fontSize: 12.5, color: 'var(--text-muted)', fontWeight: 600, textAlign: 'center', whiteSpace: 'nowrap' };
const tdL: React.CSSProperties = { padding: '6px 8px', border: '1px solid #E7E7ED', fontSize: 13, textAlign: 'center', color: 'var(--text)' };

const CardTitle: React.FC<{ children: React.ReactNode; right?: React.ReactNode }> = ({ children, right }) => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{ width: 4, height: 16, background: '#2A6EF0', borderRadius: 2 }} />
      <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>{children}</span>
    </div>
    {right}
  </div>
);

const UpdatedBadge: React.FC<{ date: string }> = ({ date }) => !date ? null : (
  <span style={{ fontSize: 11.5, color: 'var(--text-muted)', background: '#F4F6FA', padding: '2px 8px', borderRadius: 10 }}>최신 변경일 {date}</span>
);

const Dot: React.FC<{ on: boolean }> = ({ on }) => <span style={{ color: on ? '#2A6EF0' : 'transparent', fontSize: 18, lineHeight: 1 }}>●</span>;

const CheckCell: React.FC<{ checked: boolean; editable: boolean; onToggle: () => void }> = ({ checked, editable, onToggle }) => (
  editable
    ? <input type="checkbox" checked={checked} onChange={onToggle} style={{ cursor: 'pointer' }} />
    : <Dot on={checked} />
);

const TagList: React.FC<{ tags: string[]; editable: boolean; color?: string; onChange?: (tags: string[]) => void }> = ({ tags, editable, color = '#2A6EF0', onChange }) => {
  const [input, setInput] = useState('');
  const add = () => {
    const v = input.trim();
    if (!v || !onChange) return;
    onChange([...tags, v]);
    setInput('');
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
        <input value={input} onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
          placeholder="+ 추가" style={{ border: '1px dashed #C7CBD6', borderRadius: 14, padding: '4px 10px', fontSize: 12.5, outline: 'none', width: 90, fontFamily: 'inherit' }} />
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
      <div style={{ border: '1px solid #E7E7ED', borderRadius: 8, overflow: 'hidden' }}>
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
      style={{ width: 96, height: 120, flexShrink: 0, borderRadius: 8, background: '#F4F6FA', border: '1px dashed #C7CBD6', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', cursor: editable ? 'pointer' : 'default' }}>
      {url ? <img src={url} alt="프로필" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span style={{ fontSize: 12.5, color: 'var(--text-muted)', textAlign: 'center' }}>프로필<br />사진</span>}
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

  const [activeGrade, setActiveGrade]     = useState(1);
  const [familyTab, setFamilyTab]         = useState('가족관계');
  const [schoolTab, setSchoolTab]         = useState('상담/프로그램 내역');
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
      const merged: FullStudent = {
        ...draft,
        detail: {
          ...EMPTY_DETAIL(),
          ...draft.detail,
          noteUpdatedAt: draft.detail?.note !== record?.detail?.note ? now : (draft.detail?.noteUpdatedAt || ''),
          familyUpdatedAt: JSON.stringify(draft.detail?.familyMembers) !== JSON.stringify(record?.detail?.familyMembers) ? now : (draft.detail?.familyUpdatedAt || ''),
          welfareOpinionUpdatedAt: draft.detail?.welfareOpinion !== record?.detail?.welfareOpinion ? now : (draft.detail?.welfareOpinionUpdatedAt || ''),
          teacherOpinionUpdatedAt: draft.detail?.teacherOpinion !== record?.detail?.teacherOpinion ? now : (draft.detail?.teacherOpinionUpdatedAt || ''),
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

  if (loading || !cur) {
    return (
      <div style={{ position: 'fixed', inset: 0, background: '#fff', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {loading ? '불러오는 중...' : '학생 정보를 찾을 수 없습니다.'}
      </div>
    );
  }

  const detail = cur.detail ?? EMPTY_DETAIL();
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

  const roleOptions: Array<NonNullable<GradeInfo['role']> | ''> = ['PM', "W'er", 'Agt'];

  const boolField = (key: keyof Student) => !!(cur as any)[key];
  const toggleBool = (key: keyof Student) => setField(key as keyof FullStudent, !boolField(key) as any);

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#fff', zIndex: 100, overflow: 'auto' }}>
      <div style={{ padding: '20px 28px 40px' }}>
        <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0, height: 48, marginBottom: 8 }}>
          <span onClick={onBack} style={{ fontSize: 22, fontWeight: 700, color: 'var(--text)', cursor: 'pointer' }}>학생정보</span>
          <span style={{ fontSize: 14, color: 'var(--text-muted)', marginLeft: 12 }}>
            <span onClick={onBack} style={{ cursor: 'pointer' }}>학생관리</span> {'>'} <span onClick={onBack} style={{ cursor: 'pointer' }}>학생정보</span> {'>'} {cur.name}
          </span>
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
            {editMode ? (
              <>
                <button onClick={cancelEdit} style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '7px 16px', borderRadius: 8, fontSize: 14, fontWeight: 500, cursor: 'pointer', border: 'none', background: 'var(--surface-2)', color: 'var(--text)' }}>취소</button>
                <button onClick={handleSave} disabled={saving} style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '7px 16px', borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: 'pointer', border: 'none', background: '#2A6EF0', color: '#fff', opacity: saving ? 0.7 : 1 }}><Save size={14} />{saving ? '저장 중...' : '저장'}</button>
              </>
            ) : (
              <>
                <button onClick={handlePrint} style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '7px 16px', borderRadius: 8, fontSize: 14, fontWeight: 500, cursor: 'pointer', border: 'none', background: 'var(--surface-2)', color: 'var(--text)' }}><Printer size={14} />프린터</button>
                <button onClick={startEdit} style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '7px 16px', borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: 'pointer', border: 'none', background: '#2A6EF0', color: '#fff' }}><Pencil size={14} />수정하기</button>
              </>
            )}
          </div>
        </div>
        <div style={{ height: 1, background: 'var(--border)', marginBottom: 16 }} />

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>

          {/* ── 기본정보 영역 ── */}
          <div style={cardS}>
            <CardTitle>기본정보 영역</CardTitle>

            <div style={{ display: 'flex', gap: 14 }}>
              <ProfilePhoto path={detail.photoPath} editable={editMode} onPick={p => setDetail('photoPath', p)} />
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                  {editMode ? (
                    <input value={cur.name} onChange={e => setField('name', e.target.value)} style={{ ...inputS, fontSize: 20, fontWeight: 800, width: 140 }} />
                  ) : (
                    <span style={{ fontSize: 22, fontWeight: 800 }}>{cur.name}</span>
                  )}
                  <div style={{ display: 'flex', gap: 3 }}>
                    {roleOptions.map(r => (
                      <button key={r} disabled={!editMode}
                        onClick={() => setGradeField(activeGrade, 'role', r)}
                        style={{ padding: '2px 9px', borderRadius: 6, fontSize: 12, fontWeight: 700, cursor: editMode ? 'pointer' : 'default', border: '1px solid #E7E7ED', background: gd.role === r ? '#2A6EF0' : '#F4F6FA', color: gd.role === r ? '#fff' : 'var(--text-muted)' }}>
                        {r}
                      </button>
                    ))}
                  </div>
                  <span style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>{cur.gender} · {age !== null ? `${age}세` : '나이 미상'}</span>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {[
                    ['가구자격', `${cur.householdQual || '—'}${cur.incomeRatio ? ` (${cur.incomeRatio}%)` : ''}`],
                    ['가정유형', cur.familyType || '—'],
                    ['주양육자', detail.guardianRelation || '—'],
                    ['참여P/G', `${cur.programCount || 0}개`],
                    ['장학', `${detail.scholarshipCount || 0}회`],
                  ].map(([label, value]) => (
                    <div key={label} style={{ border: '1px solid #E7E7ED', borderRadius: 8, padding: '5px 10px', textAlign: 'center', minWidth: 64 }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{label}</div>
                      <div style={{ fontSize: 13.5, fontWeight: 700 }}>{value}</div>
                    </div>
                  ))}
                </div>

                {editMode && (
                  <div style={{ display: 'flex', gap: 8, fontSize: 12.5 }}>
                    <label style={labelS}>주양육자</label>
                    <input value={detail.guardianRelation} onChange={e => setDetail('guardianRelation', e.target.value)} style={{ ...inputS, width: 70 }} placeholder="조모" />
                    <label style={labelS}>장학(회)</label>
                    <input value={detail.scholarshipCount} onChange={e => setDetail('scholarshipCount', e.target.value)} style={{ ...inputS, width: 50 }} />
                  </div>
                )}

                <TagList tags={detail.statusTags} editable={editMode} color="#e07b00" onChange={t => setDetail('statusTags', t)} />
              </div>
            </div>

            <div>
              <div style={{ ...labelS, marginBottom: 4 }}>필요 복지서비스</div>
              <TagList tags={detail.welfareServices} editable={editMode} onChange={t => setDetail('welfareServices', t)} />
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <span style={labelS}>학생 연락처</span>
                  {editMode ? <input value={gd.studentPhone} onChange={e => setGradeField(activeGrade, 'studentPhone', e.target.value)} style={{ ...inputS, flex: 1 }} /> : <span style={{ fontSize: 14 }}>{gd.studentPhone || '—'}</span>}
                </div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <span style={labelS}>주양육자 연락처</span>
                  {editMode ? <input value={gd.guardianPhone} onChange={e => setGradeField(activeGrade, 'guardianPhone', e.target.value)} style={{ ...inputS, flex: 1 }} /> : <span style={{ fontSize: 14 }}>{gd.guardianPhone || '—'}</span>}
                </div>
              </div>
              <div style={{ flex: 1.4, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span style={labelS}>주소</span>
                {editMode ? <input value={gd.address} onChange={e => setGradeField(activeGrade, 'address', e.target.value)} style={inputS} /> : <span style={{ fontSize: 14 }}>{gd.address || '—'}</span>}
              </div>
            </div>

            <table style={{ borderCollapse: 'collapse', width: '100%' }}>
              <thead>
                <tr>
                  <th style={thL} rowSpan={2}>학년도</th>
                  <th style={thL} rowSpan={2}>학년·반</th>
                  <th style={thL} rowSpan={2}>담임교사</th>
                  <th style={thL} rowSpan={2}>가구자격</th>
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
                        {editMode ? <input value={row.teacher} onChange={e => setGradeField(g, 'teacher', e.target.value)} style={{ ...inputS, width: '100%', textAlign: 'center' }} /> : (row.teacher || '—')}
                      </td>
                      <td style={tdL}>{row.householdQualification || cur.householdQual || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <table style={{ borderCollapse: 'collapse', width: '100%' }}>
              <thead>
                <tr>
                  <th style={thL} colSpan={4}>수급자</th>
                  <th style={thL} rowSpan={2}>한부모</th>
                  <th style={thL} rowSpan={2}>차상위</th>
                  <th style={thL} rowSpan={2}>{'60%\n이하'}</th>
                  <th style={thL} rowSpan={2}>{'학교장\n추천'}</th>
                  <th style={thL} rowSpan={2}>잠재적</th>
                  <th style={thL} rowSpan={2}>일반</th>
                </tr>
                <tr>
                  <th style={thL}>생계</th><th style={thL}>의료</th><th style={thL}>주거</th><th style={thL}>교육</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={tdL}><CheckCell checked={boolField('welfare_생계')} editable={editMode} onToggle={() => toggleBool('welfare_생계')} /></td>
                  <td style={tdL}><CheckCell checked={boolField('welfare_의료')} editable={editMode} onToggle={() => toggleBool('welfare_의료')} /></td>
                  <td style={tdL}><CheckCell checked={boolField('welfare_주거')} editable={editMode} onToggle={() => toggleBool('welfare_주거')} /></td>
                  <td style={tdL}><CheckCell checked={boolField('welfare_교육')} editable={editMode} onToggle={() => toggleBool('welfare_교육')} /></td>
                  <td style={tdL}><CheckCell checked={boolField('welfare_한부모')} editable={editMode} onToggle={() => toggleBool('welfare_한부모')} /></td>
                  <td style={tdL}><CheckCell checked={boolField('welfare_차상위')} editable={editMode} onToggle={() => toggleBool('welfare_차상위')} /></td>
                  <td style={tdL}><Dot on={qualified60} /></td>
                  <td style={tdL}><CheckCell checked={boolField('welfare_학교장')} editable={editMode} onToggle={() => toggleBool('welfare_학교장')} /></td>
                  <td style={tdL}><Dot on={isPotential} /></td>
                  <td style={tdL}><Dot on={isGeneralQual} /></td>
                </tr>
              </tbody>
            </table>

            <table style={{ borderCollapse: 'collapse', width: '100%' }}>
              <thead>
                <tr>
                  <th style={thL} colSpan={3}>돌봄취약</th>
                  <th style={thL} colSpan={4}>이주배경</th>
                  <th style={thL} colSpan={2}>예우</th>
                  <th style={thL}>양육가중</th>
                </tr>
                <tr>
                  <th style={thL}>위탁</th><th style={thL}>조부모</th><th style={thL}>한부모</th>
                  <th style={thL}>탈북</th><th style={thL}>난민</th><th style={thL}>다문화</th><th style={thL}>외국인</th>
                  <th style={thL}>{'국가보훈\n유공'}</th><th style={thL}>{'특수교육\n대상'}</th>
                  <th style={thL}>다자녀</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={tdL}><CheckCell checked={boolField('welfare_위탁')} editable={editMode} onToggle={() => toggleBool('welfare_위탁')} /></td>
                  <td style={tdL}><CheckCell checked={boolField('welfare_조손')} editable={editMode} onToggle={() => toggleBool('welfare_조손')} /></td>
                  <td style={tdL}><CheckCell checked={boolField('welfare_한부모')} editable={editMode} onToggle={() => toggleBool('welfare_한부모')} /></td>
                  <td style={tdL}><CheckCell checked={boolField('welfare_탈북')} editable={editMode} onToggle={() => toggleBool('welfare_탈북')} /></td>
                  <td style={tdL}><CheckCell checked={boolField('welfare_난민')} editable={editMode} onToggle={() => toggleBool('welfare_난민')} /></td>
                  <td style={tdL}><CheckCell checked={boolField('welfare_다문화')} editable={editMode} onToggle={() => toggleBool('welfare_다문화')} /></td>
                  <td style={tdL}><CheckCell checked={boolField('welfare_외국인')} editable={editMode} onToggle={() => toggleBool('welfare_외국인')} /></td>
                  <td style={tdL}><CheckCell checked={boolField('welfare_국가유형')} editable={editMode} onToggle={() => toggleBool('welfare_국가유형')} /></td>
                  <td style={tdL}><CheckCell checked={boolField('welfare_특수')} editable={editMode} onToggle={() => toggleBool('welfare_특수')} /></td>
                  <td style={tdL}><CheckCell checked={boolField('welfare_다자녀')} editable={editMode} onToggle={() => toggleBool('welfare_다자녀')} /></td>
                </tr>
              </tbody>
            </table>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={labelS}>비고</span>
                <UpdatedBadge date={detail.noteUpdatedAt} />
              </div>
              {editMode ? <textarea value={detail.note} onChange={e => setDetail('note', e.target.value)} style={textareaS} /> : <div style={{ fontSize: 13.5, whiteSpace: 'pre-wrap', color: 'var(--text)' }}>{detail.note || '—'}</div>}
            </div>
          </div>

          {/* ── 가족 영역 ── */}
          <div style={cardS}>
            <CardTitle>1. 가족 영역</CardTitle>

            <div>
              <div style={{ ...labelS, marginBottom: 4 }}>양육환경</div>
              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 13.5 }}>
                {(['한부모', '조손', '일반', '기타'] as const).map(t => (
                  <label key={t} style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: editMode ? 'pointer' : 'default' }}>
                    <input type="checkbox" disabled={!editMode} checked={detail.familyEnvType === t} onChange={() => setDetail('familyEnvType', t)} />
                    {t}
                  </label>
                ))}
                {editMode && <input value={detail.familyEnvSub} onChange={e => setDetail('familyEnvSub', e.target.value)} placeholder="세부(부/모, 조부/조모 등)" style={{ ...inputS, flex: 1, minWidth: 120 }} />}
                {!editMode && detail.familyEnvSub && <span style={{ color: 'var(--text-muted)' }}>({detail.familyEnvSub})</span>}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <span style={labelS}>취침시간</span>
              {editMode ? <input value={detail.sleepTime} onChange={e => setDetail('sleepTime', e.target.value)} style={{ ...inputS, flex: 1 }} placeholder="취침 23:30 ~ 기상 07:00" /> : <span style={{ fontSize: 13.5 }}>{detail.sleepTime || '—'}</span>}
            </div>

            <div>
              <div style={{ ...labelS, marginBottom: 4 }}>식사 여부</div>
              {(['semester', 'vacation'] as const).map(period => (
                <div key={period} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 4, fontSize: 13 }}>
                  <span style={{ ...labelS, width: 46 }}>{period === 'semester' ? '학기 중' : '방학 중'}</span>
                  {(['breakfast', 'lunch', 'dinner'] as const).map(meal => (
                    <label key={meal} style={{ display: 'flex', alignItems: 'center', gap: 3, cursor: editMode ? 'pointer' : 'default' }}>
                      <input type="checkbox" disabled={!editMode} checked={detail.meal[period][meal]}
                        onChange={() => setDetail('meal', { ...detail.meal, [period]: { ...detail.meal[period], [meal]: !detail.meal[period][meal] } })} />
                      {meal === 'breakfast' ? '아침식사' : meal === 'lunch' ? '점심식사' : '저녁식사'}
                    </label>
                  ))}
                  {editMode ? (
                    <input value={period === 'semester' ? detail.meal.methodSemester : detail.meal.methodVacation}
                      onChange={e => setDetail('meal', { ...detail.meal, [period === 'semester' ? 'methodSemester' : 'methodVacation']: e.target.value })}
                      style={{ ...inputS, flex: 1 }} placeholder="평균식사 횟수, 누구와 어떻게 먹는가" />
                  ) : (
                    <span style={{ color: 'var(--text-muted)', flex: 1 }}>{(period === 'semester' ? detail.meal.methodSemester : detail.meal.methodVacation) || '—'}</span>
                  )}
                </div>
              ))}
            </div>

            <div>
              <SubTabBar tabs={['가족관계', '주거환경', '메모']} active={familyTab} onChange={setFamilyTab} />
              <div style={{ paddingTop: 10 }}>
                {familyTab === '가족관계' ? (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ borderCollapse: 'collapse', width: '100%' }}>
                      <thead>
                        <tr>
                          <th style={thL}>성명</th><th style={thL}>관계</th><th style={thL}>연령</th><th style={thL}>직업</th>
                          <th style={thL}>동거</th><th style={thL}>연락처</th><th style={thL}>비고</th>
                          {editMode && <th style={thL} />}
                        </tr>
                      </thead>
                      <tbody>
                        {detail.familyMembers.length === 0 && !editMode && (
                          <tr><td style={tdL} colSpan={7}>등록된 가족관계가 없습니다.</td></tr>
                        )}
                        {detail.familyMembers.map((m, i) => (
                          <tr key={m.id}>
                            {(['name', 'relation', 'age', 'job'] as const).map(k => (
                              <td key={k} style={tdL}>
                                {editMode ? <input value={m[k]} onChange={e => setDetail('familyMembers', detail.familyMembers.map((x, j) => j === i ? { ...x, [k]: e.target.value } : x))} style={{ ...inputS, width: '100%', textAlign: 'center' }} /> : m[k] || '—'}
                              </td>
                            ))}
                            <td style={tdL}><CheckCell checked={m.cohabiting} editable={editMode} onToggle={() => setDetail('familyMembers', detail.familyMembers.map((x, j) => j === i ? { ...x, cohabiting: !x.cohabiting } : x))} /></td>
                            <td style={tdL}>
                              {editMode ? <input value={m.contact} onChange={e => setDetail('familyMembers', detail.familyMembers.map((x, j) => j === i ? { ...x, contact: e.target.value } : x))} style={{ ...inputS, width: '100%', textAlign: 'center' }} /> : m.contact || '—'}
                            </td>
                            <td style={tdL}>
                              {editMode ? <input value={m.note} onChange={e => setDetail('familyMembers', detail.familyMembers.map((x, j) => j === i ? { ...x, note: e.target.value } : x))} style={{ ...inputS, width: '100%', textAlign: 'center' }} /> : m.note || '—'}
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
                      <button onClick={() => setDetail('familyMembers', [...detail.familyMembers, { id: `fm-${Date.now()}`, name: '', relation: '', age: '', job: '', cohabiting: false, contact: '', note: '' } as FamilyMember])}
                        style={{ marginTop: 6, padding: '5px 12px', border: '1px dashed #C7CBD6', borderRadius: 6, background: 'none', cursor: 'pointer', fontSize: 12.5, color: 'var(--text-muted)' }}>+ 가족 추가</button>
                    )}
                  </div>
                ) : familyTab === '주거환경' ? (
                  editMode ? <textarea value={detail.housingEnv} onChange={e => setDetail('housingEnv', e.target.value)} style={textareaS} /> : <div style={{ fontSize: 13.5, whiteSpace: 'pre-wrap' }}>{detail.housingEnv || '—'}</div>
                ) : (
                  editMode ? <textarea value={detail.familyMemo} onChange={e => setDetail('familyMemo', e.target.value)} style={textareaS} /> : <div style={{ fontSize: 13.5, whiteSpace: 'pre-wrap' }}>{detail.familyMemo || '—'}</div>
                )}
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                <span style={labelS}>가정방문 기록지</span>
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
              <div style={{ paddingTop: 10, maxHeight: 260, overflow: 'auto' }}>
                {schoolTab === '상담/프로그램 내역' ? (
                  counseling.length === 0 ? <div style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>등록된 상담 기록이 없습니다.</div> : (
                    <table style={{ borderCollapse: 'collapse', width: '100%' }}>
                      <thead>
                        <tr><th style={thL}>날짜</th><th style={thL}>관계</th><th style={thL}>상담유형</th><th style={thL}>내용</th></tr>
                      </thead>
                      <tbody>
                        {counseling.sort((a, b) => b.date.localeCompare(a.date)).map(c => (
                          <tr key={c.id}>
                            <td style={{ ...tdL, whiteSpace: 'nowrap' }}>{c.date}</td>
                            <td style={tdL}>{c.relations?.join(', ') || '—'}</td>
                            <td style={tdL}>{c.counselingType || '—'}</td>
                            <td style={{ ...tdL, textAlign: 'left' }}>{c.content || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )
                ) : schoolTab === '학교생활' ? (
                  editMode ? <textarea value={detail.schoolLife} onChange={e => setDetail('schoolLife', e.target.value)} style={textareaS} /> : <div style={{ fontSize: 13.5, whiteSpace: 'pre-wrap' }}>{detail.schoolLife || '—'}</div>
                ) : (
                  editMode ? <textarea value={detail.schoolOpinion} onChange={e => setDetail('schoolOpinion', e.target.value)} style={textareaS} /> : <div style={{ fontSize: 13.5, whiteSpace: 'pre-wrap' }}>{detail.schoolOpinion || '—'}</div>
                )}
              </div>
            </div>

            <div>
              <div style={{ ...labelS, marginBottom: 4 }}>교내 프로그램</div>
              {programs.length === 0 ? <div style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>참여 중인 교내 프로그램이 없습니다.</div> : (
                <table style={{ borderCollapse: 'collapse', width: '100%' }}>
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

          {/* ── 지역사회 영역 ── */}
          <div style={cardS}>
            <CardTitle>3. 지역사회 영역</CardTitle>

            <div>
              <div style={{ ...labelS, marginBottom: 4 }}>방과후 활동</div>
              <TagList tags={detail.afterSchoolTags} editable={editMode} onChange={t => setDetail('afterSchoolTags', t)} />
            </div>

            <div>
              <div style={{ ...labelS, marginBottom: 4 }}>서비스 연계 (기관연계·장학금·긴급지원금 등)</div>
              {resources.length === 0 ? <div style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>등록된 서비스 연계 내역이 없습니다.</div> : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ borderCollapse: 'collapse', width: '100%' }}>
                    <thead><tr><th style={thL}>신청일</th><th style={thL}>구분</th><th style={thL}>연계내용</th><th style={thL}>금액</th><th style={thL}>비고</th></tr></thead>
                    <tbody>
                      {resources.slice().sort((a, b) => b.appliedDate.localeCompare(a.appliedDate)).map(r => (
                        <tr key={r.id}>
                          <td style={tdL}>{r.appliedDate || '—'}</td>
                          <td style={tdL}>{RESOURCE_CATEGORIES.find(c => c.id === r.categoryId)?.label || '—'}</td>
                          <td style={tdL}>{[r.orgName, r.content].filter(Boolean).join(' · ') || '—'}</td>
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
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={labelS}>교육복지사 의견</span>
                  <UpdatedBadge date={detail.welfareOpinionUpdatedAt} />
                </div>
                {editMode ? <textarea value={detail.welfareOpinion} onChange={e => setDetail('welfareOpinion', e.target.value)} style={textareaS} /> : <div style={{ fontSize: 13.5, whiteSpace: 'pre-wrap' }}>{detail.welfareOpinion || '—'}</div>}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={labelS}>담임교사 및 외부담당자 의견</span>
                  <UpdatedBadge date={detail.teacherOpinionUpdatedAt} />
                </div>
                {editMode ? <textarea value={detail.teacherOpinion} onChange={e => setDetail('teacherOpinion', e.target.value)} style={textareaS} /> : <div style={{ fontSize: 13.5, whiteSpace: 'pre-wrap' }}>{detail.teacherOpinion || '—'}</div>}
              </div>
            </div>
          </div>

        </div>
      </div>

      {previewFile && <FilePreviewModal file={previewFile as any} onClose={() => setPreviewFile(null)} />}
    </div>
  );
}
