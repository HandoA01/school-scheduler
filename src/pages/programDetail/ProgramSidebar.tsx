import React from 'react';
import { ChevronDown, ChevronRight, Plus, X } from 'lucide-react';
import { CATEGORIES, isExpiredFromList } from '../../constants/program';
import type { ProgramRecord } from '../../constants/program';

interface ProgramSidebarProps {
  programs: ProgramRecord[];
  selectedId: string;
  expandedIds: Set<string>;
  addingCatId: string | null;
  newName: string;
  draggedId: string | null;
  dragOverId: string | null;
  onSelectProgram: (prog: ProgramRecord) => void;
  onQuickAdd: () => void;
  onToggleExpand: (id: string) => void;
  onStartAdding: (catId: string) => void;
  onNewNameChange: (v: string) => void;
  onAddProgram: (catId: string) => void;
  onCancelAdding: () => void;
  onDragStart: (id: string) => void;
  onDragEnd: () => void;
  onDragOverProgram: (id: string) => void;
  onDragLeaveProgram: (id: string) => void;
  onDropBeforeProgram: (target: ProgramRecord) => (e: React.DragEvent) => void;
  onDropOnCategory: (catId: string) => (e: React.DragEvent) => void;
}

const ProgramSidebar: React.FC<ProgramSidebarProps> = ({
  programs, selectedId, expandedIds, addingCatId, newName, draggedId, dragOverId,
  onSelectProgram, onQuickAdd, onToggleExpand, onStartAdding, onNewNameChange, onAddProgram, onCancelAdding,
  onDragStart, onDragEnd, onDragOverProgram, onDragLeaveProgram, onDropBeforeProgram, onDropOnCategory,
}) => {
  const catPrograms = (catId: string) => programs.filter(p => p.categoryId === catId && !isExpiredFromList(p.operationPeriod));

  return (
    <aside data-tour="program-list" style={{ width: 240, minWidth: 240, background: 'var(--surface-th)', borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <div style={{ padding: '16px 16px 10px', fontSize: 14, fontWeight: 700, color: 'var(--text)', borderBottom: '1px solid var(--border)', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        프로그램 목록
        <button onClick={onQuickAdd} title="새 프로그램 추가"
          style={{ width: 22, height: 22, borderRadius: 5, border: '1px solid var(--border)', background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}>
          <Plus size={13} color="var(--text-muted)" />
        </button>
      </div>
      <div style={{ overflowY: 'auto', flex: 1, padding: '10px 0' }}>
        <div style={{ padding: '4px 16px 8px', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
          <ChevronDown size={13} /> 사업 분류
        </div>
        {CATEGORIES.map(cat => (
          <div key={cat.id}>
            <div
              onDragOver={e => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }}
              onDrop={onDropOnCategory(cat.id)}
              style={{ display: 'flex', alignItems: 'center', padding: '5px 12px 5px 20px', gap: 4 }}>
              <button onClick={() => onToggleExpand(cat.id)}
                style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'none', border: 'none', cursor: 'pointer', flex: 1, textAlign: 'left', padding: 0 }}>
                {expandedIds.has(cat.id) ? <ChevronDown size={13} color="var(--text-muted)" /> : <ChevronRight size={13} color="var(--text-muted)" />}
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>{cat.label}</span>
              </button>
              <button onClick={() => onStartAdding(cat.id)}
                style={{ width: 20, height: 20, borderRadius: 4, border: '1px solid var(--border)', background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}>
                <Plus size={11} color="var(--text-muted)" />
              </button>
            </div>
            {expandedIds.has(cat.id) && (
              <div
                onDragOver={e => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }}
                onDrop={onDropOnCategory(cat.id)}
                style={{ minHeight: 4 }}>
                {catPrograms(cat.id).map(prog => (
                  <div key={prog.id}
                    draggable
                    onDragStart={e => {
                      onDragStart(prog.id);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', prog.id);
                    }}
                    onDragEnd={onDragEnd}
                    onDragOver={e => {
                      e.preventDefault(); e.stopPropagation();
                      e.dataTransfer.dropEffect = 'move';
                      if (dragOverId !== prog.id) onDragOverProgram(prog.id);
                    }}
                    onDragLeave={() => onDragLeaveProgram(prog.id)}
                    onDrop={onDropBeforeProgram(prog)}
                    onClick={() => onSelectProgram(prog)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 6, padding: '5px 12px 5px 38px', fontSize: 11,
                      cursor: draggedId === prog.id ? 'grabbing' : 'pointer',
                      color: selectedId === prog.id ? 'var(--primary)' : 'var(--text-muted)',
                      background: selectedId === prog.id ? '#dce8ff' : 'transparent',
                      fontWeight: selectedId === prog.id ? 600 : 400,
                      opacity: draggedId === prog.id ? 0.4 : 1,
                      borderTop: dragOverId === prog.id && draggedId !== prog.id ? '2px solid var(--primary)' : '2px solid transparent',
                    }}
                    onMouseEnter={e => { if (selectedId !== prog.id) (e.currentTarget as HTMLDivElement).style.background = '#e8edf5'; }}
                    onMouseLeave={e => { if (selectedId !== prog.id) (e.currentTarget as HTMLDivElement).style.background = 'transparent'; }}>
                    <span style={{ color: 'var(--text-light)', fontSize: 10 }}>–</span>
                    <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{prog.name}</span>
                  </div>
                ))}
                {addingCatId === cat.id && (
                  <div style={{ padding: '6px 12px 6px 38px', display: 'flex', gap: 4 }}>
                    <input autoFocus value={newName} onChange={e => onNewNameChange(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') onAddProgram(cat.id); if (e.key === 'Escape') onCancelAdding(); }}
                      placeholder="프로그램 이름"
                      style={{ flex: 1, fontSize: 11, padding: '4px 8px', border: '1.5px solid var(--primary)', borderRadius: 6, outline: 'none', background: 'var(--surface)', minWidth: 0 }} />
                    <button onClick={() => onAddProgram(cat.id)}
                      style={{ padding: '3px 8px', background: 'var(--primary)', color: 'var(--on-primary)', border: 'none', borderRadius: 6, fontSize: 10, cursor: 'pointer', fontWeight: 600 }}>추가</button>
                    <button onClick={onCancelAdding}
                      style={{ padding: '3px 5px', background: 'none', border: '1px solid var(--border)', borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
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
  );
};

export default ProgramSidebar;
