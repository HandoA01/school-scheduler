import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Modal from '../ui/Modal';
import ActionButton from '../ui/ActionButton';
import { thStyle, tdStyle } from '../ui/Table';

// 예산 사용 팁: 지출 목(원가통계비목)을 고를 때 참고하는 안내 4쪽. 보여 주기만 한다 (항목과 연결하지 않음)
// ‹ › 로 넘기고, 마지막 쪽에서 › 를 누르면 처음으로 돌아간다
// 창 높이는 쪽마다 같게(fixed): 내용 길이로 창이 커졌다 작아지면 위쪽 ‹ › 자리가 움직여 누르기 힘들다
const CODES: string[][] = [
  ['일반수용비', '사업 운영에 필요한 소모품, 인쇄비, 수수료, 임차료 등', '사업계획서 인쇄, 홍보물 제작, 사무용품, 명찰, 현수막, 소모품, 소프트웨어 사용료'],
  ['교육운영비', '학생 대상 교육·체험·프로그램 운영에 필요한 경비', '집단상담 프로그램 재료비, 문화체험비, 학생 식비·간식비, 체험활동 입장료, 차량임차료'],
  ['학생복지비', '학생의 복지 증진 및 맞춤형 지원에 필요한 경비', '취약계층 학생 맞춤형 지원, 장학금, 학생 정서·행동 검사 및 치료비, 학생자치활동 지원'],
  ['운영수당', '외부강사 및 전문가에게 지급하는 수당', '프로그램 강사비, 외부 전문가 자문비, 특강 강사수당'],
  ['여비', '사업 수행을 위한 출장에 소요되는 경비', '기관 방문, 사례관리 관련 출장, 교육복지 협의회 참석, 사업 관련 연수 출장'],
  ['비품구입비', '장기간 사용할 수 있는 자산성 물품 구입', '교육복지실 책상, 의자, 컴퓨터, 프린터, 수납장 등'],
  ['도서구입비', '학교도서관 도서대장에 등재하는 도서 구입', '도서관 비치용 학생 도서'],
  ['일반업무추진비', '사업 관련 협의 및 업무추진에 필요한 경비', '사업 협의회, 외부기관과의 업무협의, 회의 다과 등'],
  ['학습준비물', '학생이 수업에 직접 사용하는 학습준비물 구입', '수업용 학습재료 및 공동 활용 준비물'],
];

const CASES: string[][] = [
  ['학생 프로그램 강사비', '운영수당 또는 교육운영비', '강사 개인에게 지급하는 수당인지, 업체와 계약한 교육용역인지 구분'],
  ['외부 전문가 사례회의 자문수당', '운영수당', '전문가에게 지급하는 자문수당'],
  ['학생 문화체험 입장료', '교육운영비', '학생 교육활동 경비'],
  ['학생 문화체험 식비', '교육운영비', '교육활동에 따른 식비'],
  ['학생 프로그램 간식비', '교육운영비', '프로그램 참여 학생 간식'],
  ['프로그램 재료비', '교육운영비', '학생 활동에 직접 사용하는 재료'],
  ['사업 홍보 현수막', '일반수용비', '홍보물 제작비'],
  ['사업 운영용 사무용품', '일반수용비', '소모성 사무용품'],
  ['교육복지실 컴퓨터', '비품구입비', '장기간 사용하는 자산성 물품'],
  ['교육복지실 수납장', '비품구입비', '장기간 사용하는 사무 집기'],
  ['교육복지실 소모품', '일반수용비', '소모성 물품'],
  ['학생 치료비 및 검사비', '학생복지비', '학생 복지 목적의 지원'],
  ['학생 장학금', '학생복지비', '학생 복지 지원'],
  ['교육복지 담당자 기관 방문 출장', '여비', '출장에 따른 여비'],
  ['외부기관과 사업 협의회 다과', '일반업무추진비', '회의 및 업무협의의 경비'],
];

const PAIRS: { title: string; lines: [string, string][]; ex: string }[] = [
  { title: '일반수용비와 교육운영비', lines: [['일반수용비', '사업을 운영하기 위한 물품이나 행정적 경비'], ['교육운영비', '학생이 프로그램이나 교육활동에 참여하는 데 직접 들어가는 경비']], ex: '현수막 제작 → 일반수용비 / 학생 체험활동 재료 → 교육운영비' },
  { title: '교육운영비와 학생복지비', lines: [['교육운영비', '프로그램, 교육, 체험 등 활동 중심'], ['학생복지비', '학생 개인의 복지와 필요에 따른 지원 중심']], ex: '집단 문화체험 → 교육운영비 / 위기학생 맞춤형 복지 지원 → 학생복지비' },
  { title: '일반수용비와 비품구입비', lines: [['일반수용비', '소모성 물품 및 비품 수선비'], ['비품구입비', '장기간 사용할 수 있는 자산성 물품']], ex: '사무용 파일, 필기구 → 일반수용비 / 책상, 컴퓨터 → 비품구입비' },
  { title: '운영수당과 교육운영비', lines: [['운영수당', '강사나 전문가 개인에게 지급하는 수당'], ['교육운영비', '외부 교육업체와 계약하여 교육을 진행하는 데 드는 비용']], ex: '' },
  { title: '출장비와 교육활동 교통비', lines: [['여비', '담당자의 업무상 출장 경비'], ['교육운영비', '학생 및 인솔자의 교육활동에 필요한 교통비']], ex: '' },
  { title: '일반수용비와 일반업무추진비', lines: [['일반수용비', '인쇄, 홍보, 소모품 등'], ['일반업무추진비', '사업 관련 회의 및 업무협의에 필요한 경비']], ex: '' },
];

const AREAS: string[][] = [
  ['프로그램 운영', '교육운영비, 운영수당, 일반수용비'],
  ['사례관리', '학생복지비, 교육운영비, 운영수당, 여비'],
  ['네트워크·협의회', '일반업무추진비, 여비, 일반수용비'],
  ['연수·역량강화', '교육운영비, 운영수당, 여비'],
  ['운영지원', '일반수용비, 비품구입비, 여비'],
];

const small: React.CSSProperties = { fontSize: 'var(--fs-10)', color: 'var(--text-muted)' };
const para: React.CSSProperties = { fontSize: 'var(--fs-11)', color: 'var(--text)', lineHeight: 1.7, margin: 'var(--sp-12) 0 0' };
const cell: React.CSSProperties = { ...tdStyle, textAlign: 'left', whiteSpace: 'normal' };

const table = (heads: string[], widths: string[], rows: string[][]) => (
  <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
    <colgroup>{widths.map((w, i) => <col key={i} style={w ? { width: w } : undefined} />)}</colgroup>
    <thead><tr>{heads.map(h => <th key={h} style={thStyle}>{h}</th>)}</tr></thead>
    <tbody>
      {rows.map(r => (
        <tr key={r[0]}>{r.map((c, i) => <td key={i} style={i === 0 ? { ...cell, fontWeight: 700 } : cell}>{c}</td>)}</tr>
      ))}
    </tbody>
  </table>
);

const PAGES: { title: string; body: React.ReactNode }[] = [
  {
    title: '교육복지사업에서 자주 사용하는 목(원가통계비목)',
    body: <>
      <div style={{ ...small, marginBottom: 'var(--sp-10)' }}>교육복지우선지원사업에서 자주 생기는 지출을 기준으로 정리한 것이에요.</div>
      {table(['목(원가통계비목)', '주요 사용 용도', '교육복지사업 사용 예시'], ['16%', '34%', ''], CODES)}
    </>,
  },
  {
    title: '항목별로 헷갈리기 쉬운 지출 사례',
    body: <>
      <div style={{ ...small, marginBottom: 'var(--sp-10)' }}>실제 교육복지사업을 운영하다 보면 어떤 목으로 지출해야 하는지 혼동되는 경우가 많습니다.</div>
      {table(['지출 내용', '적정 목', '구분 기준'], ['28%', '24%', ''], CASES)}
      <p style={para}>특히 강사비와 외부 교육업체 비용은 구분에 주의해야 합니다. 경기도교육청 지침은 외부업체와 계약하여 교육을 실시하는 경우 교육용역 비용을 교육운영비로 구분하고 있습니다.</p>
    </>,
  },
  {
    title: '실무에서 특히 주의해야 할 구분',
    body: <>
      <div style={small}>교육복지사업에서는 다음 6가지 구분을 기억하면 예산 집행 오류를 줄일 수 있습니다.</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--sp-12) var(--sp-20)', marginTop: 'var(--sp-12)' }}>
        {PAIRS.map((p, i) => (
          <div key={p.title} style={{ fontSize: 'var(--fs-11)', lineHeight: 1.7, color: 'var(--text)' }}>
            <div style={{ fontWeight: 700 }}>{'①②③④⑤⑥'[i]} {p.title}</div>
            {p.lines.map(([k, v]) => <div key={k}>· <b>{k}</b>: {v}</div>)}
            {p.ex && <div style={{ color: 'var(--text-muted)' }}>예) {p.ex}</div>}
          </div>
        ))}
      </div>
      <p style={para}>특히 회의용 차·다과 구입은 일반수용비가 아니라 일반업무추진비로 구분하는 것이 경기도교육청 지침상 적정합니다.</p>
    </>,
  },
  {
    title: '교육복지사업 예산 편성용으로 추천하는 목 분류',
    body: <>
      <div style={{ ...small, marginBottom: 'var(--sp-10)' }}>실제로 교육복지사업 사업계획서를 작성하거나 복실이 사업관리 메뉴에서 예산을 관리한다면 다음과 같이 정리해 두는 것을 추천합니다.</div>
      {table(['분류', '추천 목'], ['30%', ''], AREAS)}
      <p style={para}>여기서 중요한 것은 <b>사업 영역과 예산 목은 서로 다른 분류 체계</b>라는 점입니다. 하나의 프로그램에서도 강사비, 재료비, 간식비, 체험비 등이 각각 다른 목으로 집행될 수 있습니다.</p>
    </>,
  },
];

const navBtn: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, border: '1px solid var(--border)', borderRadius: 'var(--r-6)', background: 'var(--surface)', cursor: 'pointer', color: 'var(--text)' };

const BudgetCodeGuide: React.FC = () => {
  const [page, setPage] = useState<number | null>(null);
  const go = (d: number) => setPage(p => ((p ?? 0) + d + PAGES.length) % PAGES.length);
  return (
    <>
      <span data-tour="budget-tip"><ActionButton variant="secondary" onClick={() => setPage(0)}>예산 사용 팁</ActionButton></span>
      {page !== null && (
        <Modal title={PAGES[page].title} onClose={() => setPage(null)} maxWidth={900} sizing="fixed" closeOnOverlayClick headerActions={
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-8)' }}>
            <button title="이전" onClick={() => go(-1)} style={navBtn}><ChevronLeft size={16} /></button>
            <span style={{ ...small, minWidth: 32, textAlign: 'center' }}>{page + 1} / {PAGES.length}</span>
            <button title="다음" onClick={() => go(1)} style={navBtn}><ChevronRight size={16} /></button>
          </span>
        }>
          <div style={{ padding: '0 var(--sp-28) var(--sp-24)' }}>
            {PAGES[page].body}
            <div style={{ ...small, fontSize: 'var(--fs-9)', marginTop: 'var(--sp-10)' }}>경기도교육청 2026학년도 학교회계 예산편성 기본지침의 세출예산 성질별 과목 해설을 기준으로 정리했어요.</div>
          </div>
        </Modal>
      )}
    </>
  );
};

export default BudgetCodeGuide;
