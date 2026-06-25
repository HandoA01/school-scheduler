import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Plus, X, Trash2 } from 'lucide-react';

// ─── 타입 ──────────────────────────────────────────────────
interface Program {
  id: string;
  name: string;
  status: '진행중' | '종료' | '계획중';
}

interface Category {
  id: string;
  label: string;
  programs: Program[];
}

// ─── 초기 데이터 ───────────────────────────────────────────
const initCategories: Category[] = [
  {
    id: 'cat-program', label: '프로그램',
    programs: [
      { id: 'p1', name: '[사제동행] T&T',      status: '진행중' },
      { id: 'p2', name: '[문화체험] 문화의향기', status: '진행중' },
    ],
  },
  {
    id: 'cat-case', label: '사례관리',
    programs: [
      { id: 'c1', name: '[가족기능강화] 패밀리톡톡',  status: '진행중' },
      { id: 'c2', name: '[기초조사] 라포티',          status: '진행중' },
      { id: 'c3', name: '안경지원',                   status: '진행중' },
      { id: 'c4', name: '긴급 및 장학지원',           status: '진행중' },
      { id: 'c5', name: '[대안교실] 마음스케치',       status: '진행중' },
      { id: 'c6', name: '맞춤형통합사례관리',          status: '진행중' },
      { id: 'c7', name: '[교내] 통합사례관리 협의회',  status: '진행중' },
    ],
  },
  {
    id: 'cat-network', label: '네트워크',
    programs: [
      { id: 'n1',  name: '[교외] 통합사례관리 협의회',       status: '진행중' },
      { id: 'n2',  name: '교육복지 실무지원 협의체',         status: '진행중' },
      { id: 'n3',  name: '교육복지 연구지원 협의체',         status: '진행중' },
      { id: 'n4',  name: '기관장 네트워크 협의체',           status: '진행중' },
      { id: 'n5',  name: '실무자 네트워크 협의체',           status: '진행중' },
      { id: 'n6',  name: '함크 공동사업 협의체',             status: '진행중' },
      { id: 'n7',  name: '나만산성 공동사업 협의체',         status: '진행중' },
      { id: 'n8',  name: '지역청소년교육복지네트워크 협의체', status: '진행중' },
      { id: 'n9',  name: '[느린학습자] 나만산성',            status: '진행중' },
      { id: 'n10', name: '[중등] 유스플레이',                status: '진행중' },
      { id: 'n11', name: '누리보듬기획 - 봉사단',            status: '진행중' },
    ],
  },
  {
    id: 'cat-support', label: '운영지원',
    programs: [],
  },
];

const STATUS_OPTIONS: Program['status'][] = ['진행중', '계획중', '종료'];

const STATUS_COLOR: Record<Program['status'], { bg: string; text: string }> = {
  '진행중': { bg: '#EBF2FF', text: '#2A6EF0' },
  '계획중': { bg: '#FFF7ED', text: '#EA8C00' },
  '종료':   { bg: '#F3F4F6', text: '#6B7280' },
};

// ─── 메인 ──────────────────────────────────────────────────
const ProgramManagePage: React.FC = () => {
  const [categories, setCategories]       = useState<Category[]>(initCategories);
  const [expandedIds, setExpandedIds]     = useState<Set<string>>(new Set(initCategories.map(c => c.id)));
  const [selectedId, setSelectedId]       = useState<string | null>('p1');
  const [addingCatId, setAddingCatId]     = useState<string | null>(null);
  const [newName, setNewName]             = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const selectedProgram   = categories.flatMap(c => c.programs).find(p => p.id === selectedId) ?? null;
  const selectedCatLabel  = categories.find(c => c.programs.some(p => p.id === selectedId))?.label ?? '';

  const toggleExpand = (id: string) => {
    setExpandedIds(prev => {
      const s = new Set(prev);
      s.has(id) ? s.delete(id) : s.add(id);
      return s;
    });
  };

  const handleAddProgram = (catId: string) => {
    if (!newName.trim()) return;
    const newId = `prog-${Date.now()}`;
    setCategories(prev => prev.map(c =>
      c.id === catId
        ? { ...c, programs: [...c.programs, { id: newId, name: newName.trim(), status: '계획중' }] }
        : c
    ));
    setSelectedId(newId);
    setNewName('');
    setAddingCatId(null);
  };

  const handleDelete = () => {
    if (!selectedId) return;
    setCategories(prev => prev.map(c => ({
      ...c,
      programs: c.programs.filter(p => p.id !== selectedId),
    })));
    setSelectedId(null);
    setConfirmDelete(false);
  };

  const updateProgram = (id: string, patch: Partial<Program>) => {
    setCategories(prev => prev.map(c => ({
      ...c,
      programs: c.programs.map(p => p.id === id ? { ...p, ...patch } : p),
    })));
  };

  return (
    <div style={{ display: 'flex', height: '100%', background: 'var(--bg)', overflow: 'hidden' }}>

      {/* ── 왼쪽: 프로그램 목록 ── */}
      <aside style={{ width: 240, minWidth: 240, background: 'var(--surface)', borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <div style={{ padding: '16px 16px 10px', fontSize: 15, fontWeight: 700, color: 'var(--text)', borderBottom: '1px solid var(--border)', flexShrink: 0 }}>
          프로그램 목록
        </div>

        <div style={{ overflowY: 'auto', flex: 1, padding: '10px 0' }}>
          <div style={{ padding: '4px 16px 8px', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
            <ChevronDown size={13} />
            사업 분류
          </div>

          {categories.map(cat => (
            <div key={cat.id}>
              {/* 영역 헤더 */}
              <div style={{ display: 'flex', alignItems: 'center', padding: '5px 12px 5px 20px', gap: 4 }}>
                <button
                  onClick={() => toggleExpand(cat.id)}
                  style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'none', border: 'none', cursor: 'pointer', flex: 1, textAlign: 'left', padding: 0 }}
                >
                  {expandedIds.has(cat.id)
                    ? <ChevronDown size={13} color="var(--text-muted)" />
                    : <ChevronRight size={13} color="var(--text-muted)" />
                  }
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{cat.label}</span>
                </button>
                <button
                  onClick={() => {
                    setAddingCatId(cat.id);
                    setNewName('');
                    setExpandedIds(prev => { const s = new Set(prev); s.add(cat.id); return s; });
                  }}
                  title="프로그램 추가"
                  style={{ width: 20, height: 20, borderRadius: 4, border: '1px solid var(--border)', background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}
                >
                  <Plus size={11} color="var(--text-muted)" />
                </button>
              </div>

              {/* 프로그램 목록 */}
              {expandedIds.has(cat.id) && (
                <div>
                  {cat.programs.map(prog => (
                    <div
                      key={prog.id}
                      onClick={() => setSelectedId(prog.id)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 6,
                        padding: '5px 12px 5px 38px',
                        fontSize: 12, cursor: 'pointer',
                        color: selectedId === prog.id ? '#2A6EF0' : 'var(--text-muted)',
                        background: selectedId === prog.id ? '#EBF2FF' : 'transparent',
                        fontWeight: selectedId === prog.id ? 600 : 400,
                        transition: 'background .1s',
                      }}
                      onMouseEnter={e => { if (selectedId !== prog.id) (e.currentTarget as HTMLDivElement).style.background = 'var(--surface-2)'; }}
                      onMouseLeave={e => { if (selectedId !== prog.id) (e.currentTarget as HTMLDivElement).style.background = 'transparent'; }}
                    >
                      <span style={{ color: 'var(--text-light)', fontSize: 11 }}>–</span>
                      <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{prog.name}</span>
                    </div>
                  ))}

                  {/* 인라인 추가 입력창 */}
                  {addingCatId === cat.id && (
                    <div style={{ padding: '6px 12px 6px 38px', display: 'flex', gap: 4 }}>
                      <input
                        autoFocus
                        value={newName}
                        onChange={e => setNewName(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') handleAddProgram(cat.id);
                          if (e.key === 'Escape') { setAddingCatId(null); setNewName(''); }
                        }}
                        placeholder="프로그램 이름"
                        style={{ flex: 1, fontSize: 12, padding: '4px 8px', border: '1.5px solid #2A6EF0', borderRadius: 6, outline: 'none', background: '#fff', minWidth: 0 }}
                      />
                      <button
                        onClick={() => handleAddProgram(cat.id)}
                        style={{ padding: '3px 8px', background: '#2A6EF0', color: '#fff', border: 'none', borderRadius: 6, fontSize: 11, cursor: 'pointer', fontWeight: 600, flexShrink: 0 }}
                      >
                        추가
                      </button>
                      <button
                        onClick={() => { setAddingCatId(null); setNewName(''); }}
                        style={{ padding: '3px 5px', background: 'none', border: '1px solid var(--border)', borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center', flexShrink: 0 }}
                      >
                        <X size={11} color="var(--text-muted)" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </aside>

      {/* ── 오른쪽: 상세 입력 ── */}
      <main style={{ flex: 1, overflowY: 'auto', padding: 28 }}>
        {!selectedProgram ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-light)', fontSize: 14 }}>
            왼쪽에서 프로그램을 선택하세요
          </div>
        ) : (
          <div>
            {/* 헤더 */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{selectedCatLabel}</span>
                <span style={{ color: 'var(--border)' }}>/</span>
                <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{selectedProgram.name}</span>
              </div>
              <button
                onClick={() => setConfirmDelete(true)}
                style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '7px 14px', background: '#fff5f5', border: '1px solid #fecaca', borderRadius: 8, color: '#ef4444', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = '#fee2e2'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = '#fff5f5'; }}
              >
                <Trash2 size={14} />
                삭제
              </button>
            </div>

            {/* 기본 정보 카드 */}
            <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: 24, maxWidth: 640 }}>
              <h3 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 20px', color: 'var(--text)' }}>프로그램 기본 정보</h3>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {/* 프로그램 명 */}
                <div>
                  <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>프로그램 명</label>
                  <input
                    value={selectedProgram.name}
                    onChange={e => updateProgram(selectedProgram.id, { name: e.target.value })}
                    style={{ width: '100%', padding: '9px 12px', border: '1.5px solid var(--border)', borderRadius: 8, fontSize: 14, color: 'var(--text)', background: 'var(--surface-2)', outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit' }}
                    onFocus={e => { (e.target as HTMLInputElement).style.borderColor = '#2A6EF0'; }}
                    onBlur={e => { (e.target as HTMLInputElement).style.borderColor = 'var(--border)'; }}
                  />
                </div>

                {/* 진행상황 */}
                <div>
                  <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>진행상황</label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {STATUS_OPTIONS.map(s => (
                      <button
                        key={s}
                        onClick={() => updateProgram(selectedProgram.id, { status: s })}
                        style={{
                          padding: '7px 16px', borderRadius: 8, border: 'none', cursor: 'pointer',
                          fontSize: 13, fontWeight: selectedProgram.status === s ? 700 : 400,
                          background: selectedProgram.status === s ? STATUS_COLOR[s].bg : 'var(--surface-2)',
                          color: selectedProgram.status === s ? STATUS_COLOR[s].text : 'var(--text-muted)',
                          transition: 'all .15s',
                        }}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div style={{ marginTop: 24, padding: '14px 16px', background: 'var(--surface-2)', borderRadius: 8, fontSize: 13, color: 'var(--text-light)' }}>
                추가 예정
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ── 삭제 확인 모달 ── */}
      {confirmDelete && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 }}>
          <div style={{ background: 'var(--surface)', borderRadius: 14, padding: 28, width: 300, boxShadow: '0 12px 40px rgba(0,0,0,.2)' }}>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', marginBottom: 10 }}>프로그램 삭제</div>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 24, lineHeight: 1.6 }}>
              <strong style={{ color: 'var(--text)' }}>"{selectedProgram?.name}"</strong>을(를) 삭제할까요?<br />
              이 작업은 되돌릴 수 없어요.
            </p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                onClick={() => setConfirmDelete(false)}
                style={{ flex: 1, padding: '10px', borderRadius: 8, fontSize: 13, background: 'var(--surface-2)', color: 'var(--text-muted)', border: '1px solid var(--border)', cursor: 'pointer', fontFamily: 'inherit' }}
              >
                취소
              </button>
              <button
                onClick={handleDelete}
                style={{ flex: 1, padding: '10px', borderRadius: 8, fontSize: 13, fontWeight: 700, background: '#ef4444', color: '#fff', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}
              >
                삭제
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProgramManagePage;