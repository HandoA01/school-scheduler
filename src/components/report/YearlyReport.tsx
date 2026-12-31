import React, { useRef, useState } from 'react';
import { C_ALT, thS, tdS, EmptyTd, SectionTitle, PdfSaveButton, PrintA4Style, type ReportProps } from './reportUtils';
import { useStudentStats } from '../../lib/studentStats';
import { useYearlyData, AREA_IDS, type PeriodCounts } from '../../lib/reportData';
import { CATEGORIES } from '../../constants/program';

// 부가설명 토글 버튼 + 메모창
const MemoToggle: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [memo, setMemo] = useState('');
  return (
    <div style={{ marginTop: 6, marginBottom: 4 }}>
      <button className="no-print" onClick={() => setOpen(p => !p)}
        style={{ padding: '3px 12px', background: 'var(--surface)', border: '1px solid var(--gray-300)', borderRadius: 6, fontSize: 10, color: 'var(--text-muted)', cursor: 'pointer', fontFamily: 'inherit' }}>
        {open ? '부가설명 닫기 ▲' : '부가설명 ▼'}
      </button>
      {open && (
        <textarea value={memo} onChange={e => setMemo(e.target.value)}
          placeholder="부가 설명을 입력하세요"
          style={{ display: 'block', marginTop: 6, width: '100%', minHeight: 64, border: '1px solid var(--gray-300)', borderRadius: 6, padding: '7px 10px', fontSize: 11, fontFamily: 'inherit', resize: 'vertical', outline: 'none', boxSizing: 'border-box' as const }} />
      )}
    </div>
  );
};

export const YearlyReport: React.FC<ReportProps> = ({ schoolName, teacherName, dateRange }) => {
  const printRef = useRef<HTMLDivElement>(null);
  const { startYear } = dateRange;
  const periodLabel = `${startYear}학년도`;
  const stat = useStudentStats();
  const yd = useYearlyData(startYear);
  const lbl = (t: string) => <td style={tdS({ background: C_ALT, fontWeight: 700 })}>{t}</td>;
  const nTd = (n: number | string, i: number) => <td key={i} style={tdS()}>{n}</td>;
  const SEMESTERS = [['1학기', yd.s1], ['2학기', yd.s2], ['계', yd.total]] as const;
  const caseTotal = yd.case.프로그램연계 + yd.case.복지사 + yd.case.기관연계;
  // 열 순서: 교육복지 소위원회, 기타 협의회, 기관장 협의회, 공동사업 협의회, 지역 협의회, 단순연계, 공동추진, 계
  const councilCells = (p: PeriodCounts) => {
    const v = [p.협의회.소위원회, p.협의회.기타협의회, p.협의회.기관장협의회, p.협의회.공동사업협의회, p.협의회.지역협의회, p.협의회.단순연계, p.협의회.공동추진];
    return [...v, v.reduce((a, b) => a + b, 0)].map((n, i) => nTd(n, i));
  };

  return (
    <div className="report-a4" style={{ padding: '0 0 40px', position: 'relative' }}>
      <PdfSaveButton />
      <PrintA4Style />

      <div ref={printRef} style={{ background: 'var(--surface)', fontFamily: "'Malgun Gothic','Apple SD Gothic Neo',sans-serif" }}>
        <h1 style={{ textAlign: 'center', fontSize: 16, fontWeight: 700, margin: '0 0 20px' }}>
          {periodLabel} {schoolName} 실적보고서
        </h1>

        {/* 1. 학생 현황 */}
        <SectionTitle>1. 학생 현황</SectionTitle>
        <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
          <colgroup>
            <col style={{ width: 56 }} />
            <col /><col /><col /><col /><col /><col />
            <col /><col /><col /><col />
          </colgroup>
          <thead>
            <tr>
              <th rowSpan={3} style={thS()}>{'총\n학생 수'}</th>
              <th colSpan={6} style={thS()}>{startYear}학년도 교육복지우선지원사업 학생현황</th>
              <th colSpan={4} style={thS()}>성인지 결산 자료 현황</th>
            </tr>
            <tr>
              <th rowSpan={2} style={thS()}>{'기초\n생활수급'}</th>
              <th rowSpan={2} style={thS()}>{'법정\n한부모'}</th>
              <th rowSpan={2} style={thS()}>{'법정\n차상위'}</th>
              <th rowSpan={2} style={thS()}>{'중위소득\n60%이하'}</th>
              <th rowSpan={2} style={thS()}>학교장추천</th>
              <th rowSpan={2} style={thS()}>계(B)</th>
              <th colSpan={2} style={thS()}>남학생</th>
              <th colSpan={2} style={thS()}>여학생</th>
            </tr>
            <tr>
              <th style={thS()}>일반</th><th style={thS()}>우선지원</th>
              <th style={thS()}>일반</th><th style={thS()}>우선지원</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={tdS({height:40})}>{stat.total}</td>
              <td style={tdS({height:40})}>{stat.기초}</td>
              <td style={tdS({height:40})}>{stat.한부모}</td>
              <td style={tdS({height:40})}>{stat.차상위}</td>
              <td style={tdS({height:40})}>{stat.중위60}</td>
              <td style={tdS({height:40})}>{stat.학교장}</td>
              <td style={tdS({height:40})}>
                {stat.계}
                <br />
                <span style={{ fontSize: 9, color: '#888' }}>
                  ({stat.total ? (stat.계 / stat.total * 100).toFixed(1) : '0.0'}%)
                </span>
              </td>
              <td style={tdS({height:40})}>{stat.남일반}</td>
              <td style={tdS({height:40})}>{stat.남우선}</td>
              <td style={tdS({height:40})}>{stat.여일반}</td>
              <td style={tdS({height:40})}>{stat.여우선}</td>
            </tr>
          </tbody>
        </table>
        <MemoToggle />

        {/* 2, 3 나란히 */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.8fr', gap: 16, margin: '22px 0 8px', alignItems: 'start' }}>
          {/* 2. 우선지원학생 사업 참여 현황 */}
          <div>
            <SectionTitle>2. 우선지원학생 사업 참여 현황</SectionTitle>
            <table style={{ borderCollapse:'collapse', width:'100%', tableLayout:'fixed' }}>
              <thead>
                <tr>
                  <th rowSpan={2} style={thS()}>구분</th>
                  <th rowSpan={2} style={thS()}>{'총 우선지원\n학생 수'}</th>
                  <th colSpan={2} style={thS()}>우선지원학생 프로그램 참여여부</th>
                  <th rowSpan={2} style={thS()}>참여율</th>
                </tr>
                <tr>
                  <th style={thS()}>참여학생 수</th>
                  <th style={thS()}>비참여 학생 수</th>
                </tr>
              </thead>
              <tbody>
                {/* 영역(프로그램·사례관리·네트워크·운영지원)을 합쳐 한 줄: 한 학생이 여러 영역에 참여해도 1명 */}
                {(() => {
                  const part = yd.welfareParticipants, total = yd.priorityTotal;
                  return (
                    <tr>
                      {lbl('프로그램')}
                      {[total, part, Math.max(total - part, 0), total ? `${(part / total * 100).toFixed(1)}%` : '-'].map((n, j) => nTd(n, j))}
                    </tr>
                  );
                })()}
              </tbody>
            </table>
            <MemoToggle />
          </div>

          {/* 3. 사업영역 운영 현황 */}
          <div>
            <SectionTitle>3. 사업영역 운영 현황</SectionTitle>
            <table style={{ borderCollapse:'collapse', width:'100%', tableLayout:'fixed' }}>
              <thead>
                <tr>
                  <th rowSpan={2} style={thS()}>구분</th>
                  <th rowSpan={2} style={thS()}>프로그램수</th>
                  <th rowSpan={2} style={thS()}>{'전체대상\n프로그램수'}</th>
                  <th rowSpan={2} style={thS()}>소계</th>
                  <th colSpan={4} style={thS()}>참여자 수</th>
                  <th rowSpan={2} style={thS()}>{'참여자\n총계'}</th>
                </tr>
                <tr>
                  <th style={thS()}>우선지원학생</th>
                  <th style={thS()}>일반학생</th>
                  <th style={thS()}>소계</th>
                  <th style={thS()}>성인관계자</th>
                </tr>
              </thead>
              <tbody>
                {AREA_IDS.map((id, i) => {
                  const a = yd.areas[id], sub = a.welfare + a.general;
                  return (
                    <tr key={id}>
                      {lbl(CATEGORIES[i].label)}
                      {nTd(a.programs, 1)}{nTd(a.wholeSchool, 2)}{nTd(a.programs + a.wholeSchool, 3)}
                      {[a.welfare, a.general, sub, a.adults, sub + a.adults].map((n, j) => nTd(n, j + 4))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <MemoToggle />
          </div>
        </div>

        {/* 4. 사례관리 운영 현황 — 헤더 3행→2행으로 정리 */}
        <SectionTitle>4. 사례관리 운영 현황</SectionTitle>
        <table style={{ borderCollapse:'collapse', width:'100%', tableLayout:'fixed' }}>
          <colgroup>
            <col style={{ width: 50 }} />
            <col /><col /><col /><col />
            <col /><col /><col />
            <col />
            <col /><col /><col /><col />
          </colgroup>
          <thead>
            <tr>
              <th rowSpan={3} style={thS()}>구분</th>
              <th colSpan={4} style={thS()}>사례관리(명)</th>
              <th colSpan={3} style={thS()}>가정방문(횟수)</th>
              <th rowSpan={3} style={thS()}>{'상담(횟수)\n복지사'}</th>
              <th colSpan={4} style={thS()}>사례회의(횟수)</th>
            </tr>
            <tr>
              <th rowSpan={2} style={thS()}>{'프로그램\n연계형(A)'}</th>
              <th colSpan={2} style={thS()}>집중(위기)형</th>
              <th rowSpan={2} style={thS()}>계</th>
              <th rowSpan={2} style={thS()}>복지사</th>
              <th rowSpan={2} style={thS()}>교사</th>
              <th rowSpan={2} style={thS()}>계</th>
              <th rowSpan={2} style={thS()}>교내사례회의</th>
              <th rowSpan={2} style={thS()}>통합사례회의</th>
              <th rowSpan={2} style={thS()}>수퍼비전</th>
              <th rowSpan={2} style={thS()}>계</th>
            </tr>
            <tr>
              <th style={thS()}>교육복지사</th>
              <th style={thS()}>기관연계</th>
            </tr>
          </thead>
          <tbody>
            {SEMESTERS.map(([label, p]) => {
              const conf = p.교내사례회의 + p.통합사례회의 + p.수퍼비전;
              return (
                <tr key={label}>
                  {lbl(label)}
                  {[yd.case.프로그램연계, yd.case.복지사, yd.case.기관연계, caseTotal, p.가정방문].map((n, j) => nTd(n, j))}
                  <EmptyTd />
                  {nTd(p.가정방문, 5)}{nTd(p.상담, 6)}
                  {[p.교내사례회의, p.통합사례회의, p.수퍼비전, conf].map((n, j) => nTd(n, j + 7))}
                </tr>
              );
            })}
          </tbody>
        </table>
        <MemoToggle />

        {/* 5. 교내사업 연계 사업 현황 */}
        <SectionTitle>5. 교내사업 연계 사업 현황 [해당사항이 있는 경우만 작성]</SectionTitle>
        <table style={{ borderCollapse:'collapse', width:'100%', tableLayout:'fixed' }}>
          <thead>
            <tr>
              <th style={thS()}>영역</th>
              <th style={thS()}>프로그램 수</th>
              <th style={thS()}>연계부서 사업명</th>
              <th style={thS()}>연계부서명</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({length:3},(_,i)=>(
              <tr key={i}><EmptyTd h={38}/><EmptyTd h={38}/><EmptyTd h={38}/><EmptyTd h={38}/></tr>
            ))}
          </tbody>
        </table>
        <MemoToggle />

        {/* 6. 지역네트워크 운영 현황 */}
        <SectionTitle>6. 지역네트워크 운영 현황 (단위 횟수)</SectionTitle>
        <table style={{ borderCollapse:'collapse', width:'100%', tableLayout:'fixed' }}>
          <colgroup>
            <col style={{ width:50 }} />
            <col /><col /><col /><col /><col /><col /><col /><col />
          </colgroup>
          <thead>
            <tr>
              <th rowSpan={2} style={thS()}>구분</th>
              <th colSpan={2} style={thS()}>교내협의회</th>
              <th colSpan={3} style={thS()}>교외협의회</th>
              <th colSpan={3} style={thS()}>공동사업</th>
            </tr>
            <tr>
              <th style={thS()}>{'교육복지\n소위원회'}</th>
              <th style={thS()}>기타 협의회</th>
              <th style={thS()}>{'기관장\n협의회'}</th>
              <th style={thS()}>{'공동사업\n협의회'}</th>
              <th style={thS()}>{'지역\n협의회'}</th>
              <th style={thS()}>단순연계</th>
              <th style={thS()}>공동추진</th>
              <th style={thS()}>계</th>
            </tr>
          </thead>
          <tbody>
            {SEMESTERS.map(([label, p]) => (
              <tr key={label}>{lbl(label)}{councilCells(p)}</tr>
            ))}
          </tbody>
        </table>
        <MemoToggle />

        <div className="author" style={{ textAlign:'right', marginTop:20, fontSize: 11, color:'var(--text-muted)' }}>
          작성자: {teacherName} 선생님
        </div>
      </div>
    </div>
  );
};