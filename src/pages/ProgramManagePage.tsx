import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Minus, Plus, Search, Edit2 } from 'lucide-react';

// ─── 타입 ───────────────────────────────────────────────
type Category = 'counseling' | 'meeting' | 'donation';

interface TreeNode {
  id: string;
  label: string;
  children?: TreeNode[];
}

interface ProgramForm {
  bizCategory: string;
  bizSubCategory: string;
  programType: 'internal' | 'external';
  programName: string;
  startDate: string;
  endDate: string;
  manager: string;
  managerPhone: string;
  managerEmail: string;
  subManager: string;
  relatedInfo: 'Y' | 'N';
  inUse: 'Y' | 'N';
  qualifications: string[];
  // 예산
  budgetIncluded: 'included' | 'excluded';
  budgetAmount: number;
  costType: string;
  programFee: number;
  plannedCapacity: number;
  waitlist: 'possible' | 'impossible';
  // 대상
  lifecycle: string;
  targetCharacter: string;
  householdType: string;
  incomeType: string;
}

// ─── 트리 데이터 ─────────────────────────────────────────
const treeData: TreeNode[] = [
  {
    id: 'biz',
    label: '사업정보',
    children: [
      {
        id: 'indirect',
        label: '간접지원서비스',
        children: [
          {
            id: 'welfare-plan',
            label: '개별복지지원계획',
            children: [
              {
                id: 'plan',
                label: '계획',
                children: [
                  { id: 'plan-daily-ind', label: '개인별 일일욕구 계획' },
                  { id: 'plan-daily',     label: '가인별 일일욕구' },
                  { id: 'plan-daily2',    label: '가인별 일일욕구 계획' },
                ],
              },
              {
                id: 'case-meeting',
                label: '사례회의',
                children: [
                  { id: 'case-meeting-1', label: '성불한 사례회의' },
                  { id: 'case-meeting-2', label: '생활인 사례회의' },
                ],
              },
              {
                id: 'counsel',
                label: '상담',
                children: [
                  { id: 'counsel-1', label: '개별상담일관리' },
                  { id: 'counsel-2', label: '가별상담일관리' },
                  { id: 'counsel-3', label: '생활인 상담' },
                ],
              },
              { id: 'unmake', label: '언매이크', children: [{ id: 'unmake-1', label: '언매이크' }] },
              { id: 'enter',  label: '입소' },
              { id: 'stay',   label: '잔산' },
              { id: 'exit',   label: '퇴소' },
              { id: 'ops',    label: '운영회의' },
              { id: 'eval',   label: '평가' },
            ],
          },
          { id: 'etc-support', label: '기타지원서비스' },
          { id: 'dual',        label: '이중' },
          { id: 'enter2',      label: '입소' },
          { id: 'local-biz',   label: '태평서비스사업' },
        ],
      },
    ],
  },
];

const qualificationOptions = [
  '기초생활보장', '자산회계물', '전남보규가족', '의료급여',
  '장기요양보험', '장애인복', '장기요양등급', '장애인연금',
];

const lifecycleOptions    = ['구분없음(전년)', '영유아', '아동', '청소년', '청년', '중장년', '노인'];
const targetCharOptions   = ['해당없음', '여성', '임신부', '장애'];
const householdOptions    = ['해당없음', '한부모', '다문화', '주손'];
const incomeOptions       = ['없음', '수급자', '자상회', '자소득'];

const defaultForm: ProgramForm = {
  bizCategory: '간접지원서비스',
  bizSubCategory: '교육훈련',
  programType: 'internal',
  programName: '기타인력관리',
  startDate: '2022-01-01',
  endDate: '2022-12-31',
  manager: '',
  managerPhone: '',
  managerEmail: '',
  subManager: '',
  relatedInfo: 'N',
  inUse: 'Y',
  qualifications: [],
  budgetIncluded: 'included',
  budgetAmount: 0,
  costType: '',
  programFee: 0,
  plannedCapacity: 0,
  waitlist: 'possible',
  lifecycle: '구분없음(전년)',
  targetCharacter: '해당없음',
  householdType: '해당없음',
  incomeType: '없음',
};

// ─── 트리 아이템 컴포넌트 ────────────────────────────────
const TreeItem: React.FC<{
  node: TreeNode;
  depth: number;
  selectedId: string | null;
  expandedIds: Set<string>;
  onSelect: (id: string) => void;
  onToggle: (id: string) => void;
}> = ({ node, depth, selectedId, expandedIds, onSelect, onToggle }) => {
  const hasChildren = !!node.children?.length;
  const isExpanded  = expandedIds.has(node.id);
  const isSelected  = selectedId === node.id;

  return (
    <>
      <div
        onClick={() => { hasChildren ? onToggle(node.id) : onSelect(node.id); onSelect(node.id); }}
        style={{
          display: 'flex', alignItems: 'center', gap: 4,
          padding: `5px 12px 5px ${12 + depth * 14}px`,
          fontSize: depth >= 3 ? 11 : 12,
          cursor: 'pointer',
          color: isSelected ? 'var(--primary)' : depth >= 3 ? 'var(--text-muted)' : 'var(--text)',
          fontWeight: isSelected ? 600 : 400,
          background: isSelected ? '#EBF2FF' : 'transparent',
          transition: 'background 0.12s',
        }}
        onMouseEnter={e => { if (!isSelected) (e.currentTarget as HTMLDivElement).style.background = 'var(--surface)'; }}
        onMouseLeave={e => { if (!isSelected) (e.currentTarget as HTMLDivElement).style.background = 'transparent'; }}
      >
        {hasChildren
          ? isExpanded
            ? <ChevronDown size={13} style={{ flexShrink: 0, color: isSelected ? 'var(--primary)' : 'var(--text-muted)' }} />
            : <ChevronRight size={13} style={{ flexShrink: 0, color: 'var(--text-muted)' }} />
          : <Minus size={13} style={{ flexShrink: 0, color: 'var(--text-light)' }} />
        }
        <span style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {node.label}
        </span>
      </div>
      {hasChildren && isExpanded && node.children!.map(child => (
        <TreeItem
          key={child.id}
          node={child}
          depth={depth + 1}
          selectedId={selectedId}
          expandedIds={expandedIds}
          onSelect={onSelect}
          onToggle={onToggle}
        />
      ))}
    </>
  );
};

// ─── 라디오 그룹 ─────────────────────────────────────────
function RadioGroup<T extends string>({
  options, value, onChange,
}: { options: { label: string; value: T }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
      {options.map(opt => (
        <label key={opt.value} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, cursor: 'pointer', color: 'var(--text)' }}>
          <input type="radio" checked={value === opt.value} onChange={() => onChange(opt.value)} style={{ accentColor: 'var(--primary)' }} />
          {opt.label}
        </label>
      ))}
    </div>
  );
}

// ─── 섹션 카드 ───────────────────────────────────────────
const SectionCard: React.FC<{ title: string; action?: React.ReactNode; children: React.ReactNode }> = ({ title, action, children }) => (
  <div style={{
    background: 'var(--surface)', border: '1px solid var(--border)',
    borderRadius: 'var(--radius-sm)', marginBottom: 10,
  }}>
    <div style={{
      padding: '8px 14px', fontSize: 12, fontWeight: 600, color: 'var(--text)',
      borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    }}>
      {title}
      {action}
    </div>
    {children}
  </div>
);

// ─── 폼 필드 ────────────────────────────────────────────
const FormGrid: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 16px', padding: '12px 14px' }}>
    {children}
  </div>
);

const FormRow: React.FC<{ label: string; required?: boolean; full?: boolean; children: React.ReactNode }> = ({
  label, required, full, children,
}) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 3, gridColumn: full ? '1 / -1' : undefined }}>
    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
      {required && <span style={{ color: '#E24B4A' }}>* </span>}
      {label}
    </div>
    {children}
  </div>
);

const ReadonlyField: React.FC<{ value: string; blue?: boolean }> = ({ value, blue }) => (
  <div style={{
    fontSize: 12, color: blue ? 'var(--primary)' : 'var(--text)',
    padding: '5px 8px', background: 'var(--surface-2)',
    border: '1px solid var(--border)', borderRadius: 4,
    minHeight: 28,
  }}>
    {value}
  </div>
);

// ─── 메인 페이지 ─────────────────────────────────────────
const ProgramManagePage: React.FC = () => {
  const [selectedId, setSelectedId]   = useState<string | null>('welfare-plan');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(
    new Set(['biz', 'indirect', 'welfare-plan', 'plan', 'case-meeting', 'counsel', 'unmake'])
  );
  const [activeTab, setActiveTab]     = useState<'detail' | 'sub'>('detail');
  const [form, setForm]               = useState<ProgramForm>(defaultForm);

  const toggleExpand = (id: string) => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleQualification = (q: string) => {
    setForm(prev => ({
      ...prev,
      qualifications: prev.qualifications.includes(q)
        ? prev.qualifications.filter(x => x !== q)
        : [...prev.qualifications, q],
    }));
  };

  return (
    <div style={{ display: 'flex', height: '100%', background: 'var(--bg)', overflow: 'hidden' }}>

      {/* ── 트리 사이드바 ── */}
      <aside style={{
        width: 230, minWidth: 230, background: 'var(--surface-2)',
        borderRight: '1px solid var(--border)',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
      }}>
        {/* 헤더 */}
        <div style={{
          padding: '10px 12px', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)',
          borderBottom: '1px solid var(--border)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0,
        }}>
          <span>프로그램 목록</span>
          <div style={{ display: 'flex', gap: 3 }}>
            {['일괄투사', '등록', '출력'].map(label => (
              <button key={label} style={{
                fontSize: 11, padding: '2px 7px',
                border: '1px solid var(--border)', borderRadius: 4,
                background: 'var(--surface)', color: 'var(--text)',
              }}>
                {label}
              </button>
            ))}
            <button style={{ fontSize: 11, padding: '2px 6px', border: '1px solid var(--border)', borderRadius: 4, background: 'var(--surface)', color: 'var(--text)' }}>+</button>
            <button style={{ fontSize: 11, padding: '2px 6px', border: '1px solid var(--border)', borderRadius: 4, background: 'var(--surface)', color: 'var(--text)' }}>-</button>
          </div>
        </div>

        {/* 트리 */}
        <div style={{ overflowY: 'auto', flex: 1 }}>
          {treeData.map(node => (
            <TreeItem
              key={node.id}
              node={node}
              depth={0}
              selectedId={selectedId}
              expandedIds={expandedIds}
              onSelect={setSelectedId}
              onToggle={toggleExpand}
            />
          ))}
        </div>
      </aside>

      {/* ── 메인 영역 ── */}
      <main style={{ flex: 1, overflowY: 'auto', padding: 14, background: 'var(--bg)' }}>

        {/* 탭 */}
        <div style={{ display: 'flex', borderBottom: '1px solid var(--border)', marginBottom: 12 }}>
          {([['detail', '프로그램 상세정보'], ['sub', '세부프로그램']] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              style={{
                padding: '7px 16px', fontSize: 12, cursor: 'pointer',
                color: activeTab === key ? 'var(--primary)' : 'var(--text-muted)',
                fontWeight: activeTab === key ? 600 : 400,
                borderBottom: activeTab === key ? '2px solid var(--primary)' : '2px solid transparent',
                background: 'none', border: 'none',
                borderBottomStyle: 'solid',
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {activeTab === 'sub' && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300, color: 'var(--text-muted)', fontSize: 14 }}>
            세부프로그램 페이지는 준비 중입니다.
          </div>
        )}

        {activeTab === 'detail' && (
          <>
            {/* 1. 기본정보 */}
            <SectionCard
              title="프로그램 기본정보"
              action={
                <button style={{ fontSize: 11, color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: 3 }}>
                  <Edit2 size={12} /> 동변 정보
                </button>
              }
            >
              <FormGrid>
                <FormRow label="사업대분류" required>
                  <ReadonlyField value={form.bizCategory} />
                </FormRow>
                <FormRow label="사업중분류" required>
                  <ReadonlyField value={form.bizSubCategory} />
                </FormRow>

                <FormRow label="프로그램 구분" required>
                  <RadioGroup
                    options={[{ label: '내부형프로그램', value: 'internal' }, { label: '신형형프로그램', value: 'external' }]}
                    value={form.programType}
                    onChange={v => setForm(f => ({ ...f, programType: v }))}
                  />
                </FormRow>
                <FormRow label="프로그램명" required>
                  <ReadonlyField value={form.programName} blue />
                </FormRow>

                <FormRow label="프로그램 기간" required>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <input
                      type="date" value={form.startDate}
                      onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))}
                      style={{ flex: 1, padding: '5px 8px', border: '1px solid var(--border)', borderRadius: 4, fontSize: 12, background: 'var(--surface-2)' }}
                    />
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>~</span>
                    <input
                      type="date" value={form.endDate}
                      onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))}
                      style={{ flex: 1, padding: '5px 8px', border: '1px solid var(--border)', borderRadius: 4, fontSize: 12, background: 'var(--surface-2)' }}
                    />
                  </div>
                </FormRow>
                <FormRow label="중재형위" required>
                  <select
                    style={{ padding: '5px 8px', border: '1px solid var(--border)', borderRadius: 4, fontSize: 12, background: 'var(--surface-2)', color: 'var(--text-muted)' }}
                    value="" onChange={() => {}}>
                    <option value="">종류 선택</option>
                  </select>
                </FormRow>

                <FormRow label="담당자">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 8px', border: '1px solid var(--border)', borderRadius: 4, background: 'var(--surface-2)', minHeight: 28 }}>
                    <Search size={13} style={{ color: 'var(--text-light)' }} />
                  </div>
                </FormRow>
                <FormRow label="담당자정화번호">
                  <ReadonlyField value={form.managerPhone} />
                </FormRow>

                <FormRow label="담당자이메일">
                  <RadioGroup
                    options={[{ label: '직접입력', value: 'manual' as any }]}
                    value={'manual' as any}
                    onChange={() => {}}
                  />
                </FormRow>
                <FormRow label="부담당자">
                  <ReadonlyField value={form.subManager} />
                </FormRow>

                <FormRow label="연관정보포함">
                  <RadioGroup
                    options={[{ label: 'Y', value: 'Y' }, { label: 'N', value: 'N' }]}
                    value={form.relatedInfo}
                    onChange={v => setForm(f => ({ ...f, relatedInfo: v }))}
                  />
                </FormRow>
                <FormRow label="사용여부">
                  <RadioGroup
                    options={[{ label: 'Y', value: 'Y' }, { label: 'N', value: 'N' }]}
                    value={form.inUse}
                    onChange={v => setForm(f => ({ ...f, inUse: v }))}
                  />
                </FormRow>

                <FormRow label="조회자격" full>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 5, padding: '6px 0' }}>
                    {qualificationOptions.map(q => (
                      <label key={q} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, cursor: 'pointer', color: 'var(--text)' }}>
                        <input
                          type="checkbox"
                          checked={form.qualifications.includes(q)}
                          onChange={() => toggleQualification(q)}
                          style={{ accentColor: 'var(--primary)' }}
                        />
                        {q}
                      </label>
                    ))}
                  </div>
                </FormRow>
              </FormGrid>
            </SectionCard>

            {/* 2. 예산·비용·인원 */}
            <SectionCard title="예산, 비용, 인원 정보">
              <FormGrid>
                <FormRow label="예산입문여부">
                  <RadioGroup
                    options={[{ label: '입함', value: 'included' }, { label: '미입함', value: 'excluded' }]}
                    value={form.budgetIncluded}
                    onChange={v => setForm(f => ({ ...f, budgetIncluded: v }))}
                  />
                </FormRow>
                <FormRow label="예산금액">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <input
                      type="number" value={form.budgetAmount} min={0}
                      onChange={e => setForm(f => ({ ...f, budgetAmount: Number(e.target.value) }))}
                      style={{ flex: 1, padding: '5px 8px', border: '1px solid var(--border)', borderRadius: 4, fontSize: 12, background: 'var(--surface-2)' }}
                    />
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>(원)</span>
                  </div>
                </FormRow>

                <FormRow label="비용구분" required>
                  <select
                    style={{ padding: '5px 8px', border: '1px solid var(--border)', borderRadius: 4, fontSize: 12, background: 'var(--surface-2)', color: 'var(--text-muted)' }}
                    value={form.costType} onChange={e => setForm(f => ({ ...f, costType: e.target.value }))}>
                    <option value="">선택</option>
                  </select>
                </FormRow>
                <FormRow label="프로그램요금" required>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <input
                      type="number" value={form.programFee} min={0}
                      onChange={e => setForm(f => ({ ...f, programFee: Number(e.target.value) }))}
                      style={{ flex: 1, padding: '5px 8px', border: '1px solid var(--border)', borderRadius: 4, fontSize: 12, background: 'var(--surface-2)' }}
                    />
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>(원)</span>
                  </div>
                </FormRow>

                <FormRow label="계획인원(정원)" required>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <input
                      type="number" value={form.plannedCapacity} min={0}
                      onChange={e => setForm(f => ({ ...f, plannedCapacity: Number(e.target.value) }))}
                      style={{ flex: 1, padding: '5px 8px', border: '1px solid var(--border)', borderRadius: 4, fontSize: 12, background: 'var(--surface-2)' }}
                    />
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>(명)</span>
                  </div>
                </FormRow>
                <FormRow label="대기자등록">
                  <RadioGroup
                    options={[{ label: '가능', value: 'possible' }, { label: '불가능', value: 'impossible' }]}
                    value={form.waitlist}
                    onChange={v => setForm(f => ({ ...f, waitlist: v }))}
                  />
                </FormRow>
              </FormGrid>
            </SectionCard>

            {/* 3. 대상기준 */}
            <SectionCard title="프로그램 대상기준 (대상성 요건 및 자격)">
              <FormGrid>
                <FormRow label="생애주기" required full>
                  <RadioGroup
                    options={lifecycleOptions.map(v => ({ label: v, value: v }))}
                    value={form.lifecycle}
                    onChange={v => setForm(f => ({ ...f, lifecycle: v }))}
                  />
                </FormRow>
                <FormRow label="대상특성" required full>
                  <RadioGroup
                    options={targetCharOptions.map(v => ({ label: v, value: v }))}
                    value={form.targetCharacter}
                    onChange={v => setForm(f => ({ ...f, targetCharacter: v }))}
                  />
                </FormRow>
                <FormRow label="가구유형" required full>
                  <RadioGroup
                    options={householdOptions.map(v => ({ label: v, value: v }))}
                    value={form.householdType}
                    onChange={v => setForm(f => ({ ...f, householdType: v }))}
                  />
                </FormRow>
                <FormRow label="소득구분" required full>
                  <RadioGroup
                    options={incomeOptions.map(v => ({ label: v, value: v }))}
                    value={form.incomeType}
                    onChange={v => setForm(f => ({ ...f, incomeType: v }))}
                  />
                </FormRow>
              </FormGrid>
            </SectionCard>
          </>
        )}
      </main>
    </div>
  );
};

export default ProgramManagePage;