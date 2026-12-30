import React, { useState } from 'react';
import Modal from '../ui/Modal';
import ActionButton from '../ui/ActionButton';
import { thStyle, tdStyle } from '../ui/Table';

// 지출 항목을 정할 때 참고하는 '목(원가통계비목)' 안내. 보여 주기만 한다 (항목과 연결하지 않음)
const CODES: [string, string, string][] = [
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

const BudgetCodeGuide: React.FC = () => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ActionButton variant="secondary" onClick={() => setOpen(true)}>목 분류 안내</ActionButton>
      {open && (
        <Modal title="교육복지사업에서 자주 사용하는 목(원가통계비목)" onClose={() => setOpen(false)} maxWidth={900} sizing="max" closeOnOverlayClick>
          <div style={{ padding: '0 var(--sp-28) var(--sp-24)' }}>
          <div style={{ fontSize: 'var(--fs-10)', color: 'var(--text-muted)', marginBottom: 'var(--sp-10)' }}>교육복지우선지원사업에서 자주 생기는 지출을 기준으로 정리한 것이에요.</div>
          <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
            <colgroup><col style={{ width: '16%' }} /><col style={{ width: '34%' }} /><col /></colgroup>
            <thead><tr>{['목(원가통계비목)', '주요 사용 용도', '교육복지사업 사용 예시'].map(h => <th key={h} style={thStyle}>{h}</th>)}</tr></thead>
            <tbody>
              {CODES.map(([code, use, ex]) => (
                <tr key={code}>
                  <td style={{ ...tdStyle, fontWeight: 700, whiteSpace: 'normal' }}>{code}</td>
                  <td style={{ ...tdStyle, textAlign: 'left', whiteSpace: 'normal' }}>{use}</td>
                  <td style={{ ...tdStyle, textAlign: 'left', whiteSpace: 'normal' }}>{ex}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ fontSize: 'var(--fs-9)', color: 'var(--text-muted)', marginTop: 'var(--sp-10)' }}>경기도교육청 2026학년도 학교회계 예산편성 기본지침의 세출예산 성질별 과목 해설을 기준으로 정리했어요.</div>
          </div>
        </Modal>
      )}
    </>
  );
};

export default BudgetCodeGuide;
