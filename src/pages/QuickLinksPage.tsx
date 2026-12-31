import React, { useEffect, useRef, useState } from 'react';
import { Pencil, X, FileText, Folder, List, LayoutGrid, ExternalLink, Copy } from 'lucide-react';
import PageTitle from '../components/ui/PageTitle';
import SectionCard from '../components/ui/SectionCard';
import ActionButton from '../components/ui/ActionButton';
import { fieldInput } from '../components/ui/FieldRow';
import { Table, Th, Td, Tr, EmptyRow } from '../components/ui/Table';
import { useAsk } from './bright/ProgramPanels';
import { auth } from '../firebase';
import { readData, writeData, openExternal, openPath, selectFolder, filePathOf } from '../lib/storage';
import {
  subscribeRegionLinks, addRegionLink, updateRegionLink, deleteRegionLink, isWebUrl, isLocalPath, nameFromTarget, parsePastedLinks,
  QUICK_LINKS_FILE, type RegionLink, type QuickLink,
} from '../lib/quickLinks';
import type { UserProfile, TodoColor } from '../types';
import { HIGHLIGHT } from '../components/home/TodoModal';

// 자원관리 > 자료 바로가기: 왼쪽 지역 공유 링크(같은 지역 복지사와 함께), 오른쪽 내 바로가기(이 PC에만)
type Row = { id: string; name: string; target: string; owner?: string; mine: boolean };
type Ask = ReturnType<typeof useAsk>[0];
type View = 'table' | 'card';
const VIEW_KEY = 'quicklinks-view';
// 구분 색: 달력 할 일 형광펜과 같은 6가지. 사람마다 이 PC에만 저장(공유 링크도 내 색은 나만 보임)
const COLORS_FILE = 'quickLinkColors.json';
type LinkColor = { id: string; userId: string; linkId: string; color: TodoColor };
const COLOR_KEYS: TodoColor[] = ['none', 'yellow', 'green', 'pink', 'blue', 'purple'];
const COLOR_NAME: Record<TodoColor, string> = { none: '없음', yellow: '노랑', green: '초록', pink: '분홍', blue: '파랑', purple: '보라' };
const tintOf = (c?: TodoColor) => (c && c !== 'none' ? HIGHLIGHT[c] : undefined);

// 이름 앞 동그라미: 누르면 색 6개가 뜨고 고르면 바로 저장
const ColorDot: React.FC<{ color?: TodoColor; onPick: (c: TodoColor) => void }> = ({ color, onPick }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);
  const dot = (c: TodoColor | undefined, size: number): React.CSSProperties => ({
    width: size, height: size, borderRadius: 'var(--r-10)', flexShrink: 0, cursor: 'pointer', padding: 0,
    background: tintOf(c) ?? 'var(--surface)', border: tintOf(c) ? '1px solid var(--text-light)' : '1px dashed var(--text-light)',
  });
  return (
    <span ref={ref} style={{ position: 'relative', display: 'inline-flex', flexShrink: 0 }} onClick={e => e.stopPropagation()}>
      <button type="button" title="색 고르기" aria-label="색 고르기" onClick={() => setOpen(o => !o)} style={dot(color, 14)} />
      {open && (
        <span data-color-menu style={{ position: 'absolute', top: '100%', left: 0, marginTop: 'var(--sp-4)', zIndex: 30, display: 'flex', gap: 'var(--sp-6)', padding: 'var(--sp-8)', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--r-8)', boxShadow: 'var(--shadow)' }}>
          {COLOR_KEYS.map(c => (
            <button key={c} type="button" title={COLOR_NAME[c]} aria-label={COLOR_NAME[c]} onClick={() => { onPick(c); setOpen(false); }}
              style={{ ...dot(c, 18), outline: (color ?? 'none') === c ? '2px solid var(--primary)' : undefined, outlineOffset: 1 }} />
          ))}
        </span>
      )}
    </span>
  );
};

const xBtn: React.CSSProperties = { border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--text-muted)', padding: 'var(--sp-4)', display: 'inline-flex' };
const ellipsis: React.CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };

const LinkCard: React.FC<{
  title: string; note: string; rows: Row[]; allowPath: boolean; ask: Ask; showOwner?: boolean; view: View;
  colors: Record<string, TodoColor>; onColor: (id: string, c: TodoColor) => void;
  onAdd: (items: { name: string; target: string }[]) => Promise<void>;
  onSave: (id: string, v: { name: string; target: string }) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
  removeMessage: string;
}> = ({ title, note, rows, allowPath, ask, showOwner, view, colors, onColor, onAdd, onSave, onRemove, removeMessage }) => {
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const reset = () => { setName(''); setTarget(''); setEditId(null); };
  const valid = (t: string) => isWebUrl(t) || (allowPath && isLocalPath(t));
  const bad = allowPath ? '주소는 https://로 시작하거나 C:\\ 같은 파일·폴더 위치여야 해요.' : '공유 링크는 https://로 시작하는 웹 주소만 넣어요. 파일 위치는 오른쪽 내 바로가기에 넣어요.';
  const submit = async () => {
    const t = target.trim();
    if (!valid(t)) { ask({ message: bad, alert: true }); return; }
    const v = { name: name.trim() || nameFromTarget(t), target: t };
    if (editId) await onSave(editId, v); else await onAdd([v]);
    setMsg(''); reset();
  };
  // 엑셀에서 여러 줄을 복사해 붙여넣으면 한 번에 추가 (이미 있는 주소는 건너뜀)
  const onPaste = async (e: React.ClipboardEvent) => {
    if (editId) return;
    const text = e.clipboardData.getData('text');
    if (!/[\n\t]/.test(text.trim())) return;
    e.preventDefault();
    const have = new Set(rows.map(r => r.target));
    const items = parsePastedLinks(text, allowPath).filter(i => !have.has(i.target) && (have.add(i.target), true));
    if (!items.length) { ask({ message: '붙여넣은 내용에서 추가할 주소를 찾지 못했어요. 줄마다 이름과 주소(또는 주소만)가 있어야 해요.', alert: true }); return; }
    await onAdd(items);
    setMsg(`${items.length}개를 한 번에 추가했어요.`);
  };
  const open = async (t: string) => {
    if (isWebUrl(t)) { await openExternal(t); return; }
    const err = await openPath(t);
    if (err) ask({ message: err, alert: true });
  };
  const cols = showOwner ? 5 : 4;
  // 연필을 한 번 더 누르면 고치기 취소
  const edit = (r: Row) => { if (editId === r.id) { reset(); return; } setEditId(r.id); setName(r.name); setTarget(r.target); setMsg(''); };
  const remove = (r: Row) => ask({ message: `'${r.name}'${removeMessage}`, confirmLabel: '삭제', run: () => { if (editId === r.id) reset(); onRemove(r.id); } });
  const copy = async (r: Row) => { try { await navigator.clipboard.writeText(r.target); setMsg(`'${r.name}' 주소를 복사했어요.`); } catch { /* 복사 못 하면 조용히 */ } };
  const empty = '아직 없어요. 위에 주소를 적고 [추가]를 눌러요.';
  return (
    <SectionCard title={title}>
      <div style={{ fontSize: 'var(--fs-10)', color: 'var(--text-muted)', marginBottom: 'var(--sp-10)', lineHeight: 1.6 }}>{note}</div>
      <div style={{ display: 'flex', gap: 'var(--sp-6)', marginBottom: 'var(--sp-6)' }}>
        <input value={name} onChange={e => setName(e.target.value)} onPaste={onPaste} placeholder="이름 (비우면 주소로)" aria-label="이름" style={{ ...fieldInput, width: '34%' }} />
        <input value={target} onChange={e => setTarget(e.target.value)} onPaste={onPaste} onKeyDown={e => { if (e.key === 'Enter') submit(); }}
          placeholder={allowPath ? 'https://… 또는 파일·폴더 위치' : 'https://…'} aria-label="주소" style={{ ...fieldInput, flex: 1 }} />
        {allowPath && <>
          <input ref={fileRef} type="file" hidden onChange={e => { const f = e.target.files?.[0]; if (f) { const p = filePathOf(f); setTarget(p); if (!name) setName(nameFromTarget(p)); } e.target.value = ''; }} />
          <ActionButton variant="secondary" title="파일 고르기" onClick={() => fileRef.current?.click()}><FileText size={13} /></ActionButton>
          <ActionButton variant="secondary" title="폴더 고르기" onClick={async () => { const p = await selectFolder('바로가기로 둘 폴더'); if (p) { setTarget(p); if (!name) setName(nameFromTarget(p)); } }}><Folder size={13} /></ActionButton>
        </>}
        {editId && <ActionButton variant="secondary" onClick={reset}>취소</ActionButton>}
        <ActionButton variant="primary" onClick={submit} disabled={!target.trim()}>{editId ? '저장' : '추가'}</ActionButton>
      </div>
      <div style={{ fontSize: 'var(--fs-10)', color: msg ? 'var(--primary)' : 'var(--text-muted)', marginBottom: 'var(--sp-10)' }}>
        {msg || '엑셀에서 이름·주소 칸을 여러 줄 복사해 위 칸에 붙여넣으면 한 번에 추가돼요.'}
      </div>
      {view === 'card' ? (
        <div data-view="card" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 'var(--sp-8)' }}>
          {rows.map(r => (
            <div key={r.id} style={{ border: `1px solid ${r.id === editId ? 'var(--primary)' : 'var(--border)'}`, borderRadius: 'var(--r-8)', padding: 'var(--sp-10)', background: tintOf(colors[r.id]) ?? 'var(--surface)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)', minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-4)' }}>
                <ColorDot color={colors[r.id]} onPick={c => onColor(r.id, c)} />
                <b style={{ fontSize: 'var(--fs-12)', color: 'var(--text)', ...ellipsis, flex: 1 }}>{r.name}</b>
                {r.mine && <button type="button" title={editId === r.id ? '고치기 취소' : '고치기'} style={xBtn} onClick={() => edit(r)}><Pencil size={12} /></button>}
                {r.mine && <button type="button" title="지우기" style={xBtn} onClick={() => remove(r)}><X size={12} /></button>}
              </div>
              <div style={{ fontSize: 'var(--fs-10)', color: 'var(--text-muted)', ...ellipsis }} title={r.target}>{r.target}</div>
              {showOwner && <div style={{ fontSize: 'var(--fs-10)', color: 'var(--text-muted)', ...ellipsis }}>{r.owner}</div>}
              <div style={{ display: 'flex', gap: 'var(--sp-6)', marginTop: 'var(--sp-4)' }}>
                <ActionButton variant="primary" onClick={() => open(r.target)} style={{ flex: 1, justifyContent: 'center' }}><ExternalLink size={12} /> 열기</ActionButton>
                <ActionButton variant="secondary" title="주소 복사" onClick={() => copy(r)}><Copy size={12} /></ActionButton>
              </div>
            </div>
          ))}
          {rows.length === 0 && <div style={{ gridColumn: '1 / -1', fontSize: 'var(--fs-11)', color: 'var(--text-muted)', textAlign: 'center', padding: 'var(--sp-24) 0' }}>{empty}</div>}
        </div>
      ) : (
      <Table fixed>
        <thead><tr><Th style={{ width: '30%' }}>이름</Th><Th>주소</Th>{showOwner && <Th style={{ width: '22%' }}>올린 사람</Th>}<Th style={{ width: 60 }} /><Th style={{ width: 30 }} /></tr></thead>
        <tbody>
          {rows.map(r => (
            <Tr key={r.id} selected={r.id === editId} onClick={() => open(r.target)} style={{ cursor: 'pointer', ...(r.id !== editId && tintOf(colors[r.id]) ? { background: tintOf(colors[r.id]) } : {}) }} title="누르면 열려요">
              <Td style={{ fontWeight: 600 }}><div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-6)', minWidth: 0 }}><ColorDot color={colors[r.id]} onPick={c => onColor(r.id, c)} /><span style={ellipsis}>{r.name}</span></div></Td>
              <Td style={{ ...ellipsis, color: 'var(--text-muted)' }}>{r.target}</Td>
              {showOwner && <Td style={{ ...ellipsis, color: 'var(--text-muted)' }}>{r.owner}</Td>}
              <Td>{r.mine && <button type="button" title={editId === r.id ? '고치기 취소' : '고치기'} style={xBtn} onClick={e => { e.stopPropagation(); edit(r); }}><Pencil size={12} /></button>}</Td>
              <Td>{r.mine && <button type="button" title="지우기" style={xBtn} onClick={e => { e.stopPropagation(); remove(r); }}><X size={12} /></button>}</Td>
            </Tr>
          ))}
          {rows.length === 0 && <EmptyRow colSpan={cols}>{empty}</EmptyRow>}
        </tbody>
      </Table>
      )}
    </SectionCard>
  );
};

const QuickLinksPage: React.FC<{ profile: UserProfile }> = ({ profile }) => {
  const uid = auth.currentUser?.uid ?? '';
  const { province = '', region = '' } = profile;
  const [ask, dialog] = useAsk();
  const [shared, setShared] = useState<RegionLink[]>([]);
  const [mine, setMine] = useState<QuickLink[]>([]);
  const [colors, setColors] = useState<Record<string, TodoColor>>({});
  useEffect(() => { readData<LinkColor>(COLORS_FILE).then(all => setColors(Object.fromEntries(all.filter(c => c.userId === uid).map(c => [c.linkId, c.color])))); }, [uid]);
  const setColor = async (linkId: string, color: TodoColor) => {
    setColors(prev => ({ ...prev, [linkId]: color }));
    const all = (await readData<LinkColor>(COLORS_FILE)).filter(c => !(c.userId === uid && c.linkId === linkId));
    await writeData(COLORS_FILE, color === 'none' ? all : [...all, { id: `${uid}:${linkId}`, userId: uid, linkId, color }]);
  };
  // 표 / 카드 보기 (이 PC에 기억)
  const [view, setViewState] = useState<View>(() => { try { return localStorage.getItem(VIEW_KEY) === 'card' ? 'card' : 'table'; } catch { return 'table'; } });
  const setView = (v: View) => { setViewState(v); try { localStorage.setItem(VIEW_KEY, v); } catch { /* 이번 실행에만 */ } };

  useEffect(() => (province && region ? subscribeRegionLinks(province, region, setShared) : undefined), [province, region]);
  const loadMine = async () => setMine((await readData<QuickLink>(QUICK_LINKS_FILE)).filter(l => l.userId === uid));
  useEffect(() => { loadMine(); }, [uid]);
  // 다른 계정 것은 그대로 두고 내 것만 바꿔 쓴다
  const writeMine = async (fn: (list: QuickLink[]) => QuickLink[]) => {
    const all = await readData<QuickLink>(QUICK_LINKS_FILE);
    await writeData(QUICK_LINKS_FILE, [...all.filter(l => l.userId !== uid), ...fn(all.filter(l => l.userId === uid))]);
    await loadMine();
  };
  const newId = () => `ql-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const failed = () => ask({ message: '저장하지 못했어요. 인터넷 연결을 확인하고 다시 해 주세요.', alert: true });

  const sharedRows: Row[] = [...shared].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map(l => ({ id: l.id, name: l.name, target: l.url, owner: [l.ownerSchool, l.ownerName].filter(Boolean).join(' '), mine: l.ownerUid === uid }));

  return (
    <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%' }}>
      <PageTitle title="자료 바로가기" breadcrumb={['자원관리', '자료 바로가기']} actions={
        <div style={{ display: 'flex', gap: 'var(--sp-6)' }}>
          <ActionButton variant={view === 'table' ? 'primary' : 'secondary'} onClick={() => setView('table')}><List size={13} /> 표</ActionButton>
          <ActionButton variant={view === 'card' ? 'primary' : 'secondary'} onClick={() => setView('card')}><LayoutGrid size={13} /> 카드</ActionButton>
        </div>} />
      {dialog}
      <div style={{ display: 'flex', gap: 'var(--sp-16)', flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div style={{ flex: '1 1 520px', minWidth: 0 }}>
          {province && region ? (
            <LinkCard title={`[공유] 지역 링크 · ${province} ${region}`} ask={ask} view={view} colors={colors} onColor={setColor} showOwner allowPath={false} rows={sharedRows}
              note="같은 지역 복지사 모두가 보는 링크예요. 학생 정보가 담긴 문서는 넣지 마세요. 고치기·지우기는 올린 사람만 할 수 있어요."
              removeMessage="을 지울까요? 같은 지역 모두에게서 사라져요."
              onAdd={async items => {
                try {
                  const createdAt = new Date().toISOString();
                  await Promise.all(items.map(i => addRegionLink({ province, region, name: i.name, url: i.target, ownerUid: uid, ownerName: profile.name ?? '', ownerSchool: profile.school ?? '', createdAt })));
                } catch { failed(); }
              }}
              onSave={async (id, v) => { try { await updateRegionLink(id, { name: v.name, url: v.target }); } catch { failed(); } }}
              onRemove={async id => { try { await deleteRegionLink(id); } catch { failed(); } }} />
          ) : (
            <SectionCard title="[공유] 지역 링크">
              <div style={{ fontSize: 'var(--fs-11)', color: 'var(--text-muted)', textAlign: 'center', padding: 'var(--sp-24) 0' }}>내 프로필에 지역(도/시)이 없어 공유 링크를 불러올 수 없어요. 설정에서 지역을 넣어 주세요.</div>
            </SectionCard>
          )}
        </div>
        <div style={{ flex: '1 1 520px', minWidth: 0 }}>
          <LinkCard title="내 바로가기" ask={ask} view={view} colors={colors} onColor={setColor} allowPath rows={mine.map(l => ({ ...l, mine: true }))}
            note="이 PC에만 저장돼요. 웹 주소와 자주 여는 파일·폴더 위치를 넣어 두고 누르면 바로 열려요."
            removeMessage="을 지울까요?"
            onAdd={items => writeMine(list => [...list, ...items.map(i => ({ id: newId(), userId: uid, ...i }))])}
            onSave={(id, v) => writeMine(list => list.map(l => l.id === id ? { ...l, ...v } : l))}
            onRemove={id => writeMine(list => list.filter(l => l.id !== id))} />
        </div>
      </div>
    </div>
  );
};

export default QuickLinksPage;
