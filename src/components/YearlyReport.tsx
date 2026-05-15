import React, { useRef } from 'react';

interface DateRange {
  startYear: number; startMonth: number; startDay: number;
  endYear: number;   endMonth: number;   endDay: number;
}
interface YearlyReportProps {
  schoolName: string;
  teacherName: string;
  dateRange: DateRange;
}

const C_HEADER = '#dce6f1';
const C_BORDER = '#b0b8c8';
const C_ALT    = '#f0f4ff';

const thS = (extra?: React.CSSProperties): React.CSSProperties => ({
  border: `1px solid ${C_BORDER}`, padding: '5px 7px', background: C_HEADER,
  fontSize: 11, fontWeight: 600, textAlign: 'center', whiteSpace: 'pre-line',
  verticalAlign: 'middle', lineHeight: 1.4, ...extra,
});
const tdS = (extra?: React.CSSProperties): React.CSSProperties => ({
  border: `1px solid ${C_BORDER}`, padding: '4px 6px', fontSize: 11,
  textAlign: 'center', verticalAlign: 'middle', height: 38, ...extra,
});
const EmptyTd: React.FC<{ h?: number }> = ({ h = 38 }) => (
  <td style={{ border: `1px solid ${C_BORDER}`, height: h }} />
);
const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 7, margin: '22px 0 8px' }}>
    <span style={{ width: 4, height: 18, background: '#2A6EF0', display: 'inline-block', borderRadius: 2 }} />
    <span style={{ fontSize: 14, fontWeight: 700 }}>{children}</span>
  </div>
);

export const YearlyReport: React.FC<YearlyReportProps> = ({ schoolName, teacherName, dateRange }) => {
  const printRef = useRef<HTMLDivElement>(null);
  const { startYear, startMonth } = dateRange;
  const periodLabel = `${startYear}학년도`;
  const monthLabel  = `${startMonth}월`;

  const handleSavePDF = async () => {
    if (!(window as any).electron?.savePDF) {
      alert('PDF 저장은 앱에서만 지원됩니다.');
      return;
    }
    const result = await (window as any).electron.savePDF();
    if (result?.success) alert(`PDF 저장 완료!\n${result.filePath}`);
    else if (!result?.canceled) alert('PDF 저장 실패: ' + result?.error);
  };

  return (
    <div style={{ padding: '0 0 40px', position: 'relative' }}>
      {/* PDF 저장 버튼 */}
      <div style={{ position: 'absolute', top: 0, right: 0 }}>
        <button onClick={handleSavePDF}
          style={{ padding: '9px 18px', background: '#2A6EF0', color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
          📄 PDF로 저장
        </button>
      </div>

      <div ref={printRef} style={{ background: '#fff', fontFamily: "'Malgun Gothic','Apple SD Gothic Neo',sans-serif" }}>
        <h1 style={{ textAlign: 'center', fontSize: 17, fontWeight: 700, margin: '0 0 20px' }}>
          {periodLabel} {schoolName} 실적보고서
        </h1>

        {/* ═══ 1. 학생 현황 ═══ */}
        <SectionTitle>1. 학생 현황</SectionTitle>
        <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
          <colgroup>
            <col style={{ width: 56 }} />
            <col /><col /><col /><col /><col /><col />
            <col /><col /><col /><col />
          </colgroup>
          <thead>
            <tr>
              <th rowSpan={2} style={thS()}>{'총\n학생 수'}</th>
              <th colSpan={6} style={thS()}>2025학년도 교육복지우선지원사업 학생현황</th>
              <th colSpan={4} style={thS()}>성인지 결산 자료 현황</th>
            </tr>
            <tr>
              <th style={thS()}>{'기초\n생활수급'}</th>
              <th style={thS()}>{'법정\n한부모'}</th>
              <th style={thS()}>{'법정\n차상위'}</th>
              <th style={thS()}>{'중위소득\n60%이하'}</th>
              <th style={thS()}>담임추천</th>
              <th style={thS()}>계(B)</th>
              <th colSpan={2} style={thS()}>남학생</th>
              <th colSpan={2} style={thS()}>여학생</th>
            </tr>
            <tr>
              <th style={thS()} />
              <th style={thS()} /><th style={thS()} />
              <th style={thS()} /><th style={thS()} />
              <th style={thS()} /><th style={thS()} />
              <th style={thS()}>일반</th><th style={thS()}>우선지원</th>
              <th style={thS()}>일반</th><th style={thS()}>우선지원</th>
            </tr>
          </thead>
          <tbody>
            <tr>{Array.from({length:11},(_,i)=><EmptyTd key={i} h={40}/>)}</tr>
          </tbody>
        </table>

        {/* ═══ 2, 3 나란히 ═══ */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.8fr', gap: 16, margin: '22px 0 8px', alignItems: 'start' }}>

          {/* 2. 우선지원학생 사업 참여 현황 */}
          <div>
            <div style={{ display:'flex', alignItems:'center', gap:7, marginBottom:8 }}>
              <span style={{ width:4, height:18, background:'#2A6EF0', display:'inline-block', borderRadius:2 }}/>
              <span style={{ fontSize:14, fontWeight:700 }}>2. 우선지원학생 사업 참여 현황</span>
            </div>
            <table style={{ borderCollapse:'collapse', width:'100%', tableLayout:'fixed' }}>
              <thead>
                <tr>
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
                {Array.from({length:4},(_,i)=>(
                  <tr key={i}><EmptyTd h={36}/><EmptyTd h={36}/><EmptyTd h={36}/><EmptyTd h={36}/></tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 3. 사업영역 운영 현황 */}
          <div>
            <div style={{ display:'flex', alignItems:'center', gap:7, marginBottom:8 }}>
              <span style={{ width:4, height:18, background:'#2A6EF0', display:'inline-block', borderRadius:2 }}/>
              <span style={{ fontSize:14, fontWeight:700 }}>3. 사업영역 운영 현황</span>
            </div>
            <table style={{ borderCollapse:'collapse', width:'100%', tableLayout:'fixed' }}>
              <thead>
                <tr>
                  <th rowSpan={2} style={thS()}>구분</th>
                  <th rowSpan={2} style={thS()}>프로그램수</th>
                  <th rowSpan={2} style={thS()}>{'전체대상\n프로그램수'}</th>
                  <th rowSpan={2} style={thS()}>소개</th>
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
                {Array.from({length:4},(_,i)=>(
                  <tr key={i}>
                    {Array.from({length:9},(__,c)=><EmptyTd key={c} h={36}/>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* ═══ 4. 사례관리 운영 현황 ═══ */}
        <SectionTitle>4. 사례관리 운영 현황</SectionTitle>
        <table style={{ borderCollapse:'collapse', width:'100%', tableLayout:'fixed' }}>
          <colgroup>
            <col style={{ width:80 }} />
            <col /><col /><col />
            <col /><col /><col />
            <col />
            <col /><col /><col /><col />
          </colgroup>
          <thead>
            <tr>
              <th colSpan={4} style={thS()}>사례관리(명)</th>
              <th colSpan={3} style={thS()}>가정방문(횟수)</th>
              <th rowSpan={2} style={thS()}>{'상담(횟수)\n복지사'}</th>
              <th colSpan={4} style={thS()}>사례회의(횟수)</th>
            </tr>
            <tr>
              <th style={thS()}>프로그램 연계형(A)</th>
              <th colSpan={2} style={thS()}>집중(위기)형</th>
              <th style={thS()}>계</th>
              <th style={thS()}>복지사</th>
              <th style={thS()}>교사</th>
              <th style={thS()}>계</th>
              <th style={thS()}>교내사례회의</th>
              <th style={thS()}>통합사례회의</th>
              <th style={thS()}>수퍼비전</th>
              <th style={thS()}>계</th>
            </tr>
            <tr>
              <th style={thS()} />
              <th style={thS()}>교육복지사</th>
              <th style={thS()}>기관연계</th>
              <th style={thS()} />
              <th style={thS()} /><th style={thS()} /><th style={thS()} /><th style={thS()} />
              <th style={thS()} /><th style={thS()} /><th style={thS()} /><th style={thS()} />
            </tr>
          </thead>
          <tbody>
            {Array.from({length:3},(_,i)=>(
              <tr key={i}>{Array.from({length:12},(__,c)=><EmptyTd key={c} h={38}/>)}</tr>
            ))}
          </tbody>
        </table>

        {/* ═══ 5. 교내사업 연계 사업 현황 ═══ */}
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

        {/* ═══ 6. 지역네트워크 운영 현황 ═══ */}
        <SectionTitle>6. 지역네트워크 운영 현황 (단위 횟수)</SectionTitle>
        <table style={{ borderCollapse:'collapse', width:'100%', tableLayout:'fixed' }}>
          <colgroup>
            <col style={{ width:50 }} />
            <col /><col />
            <col /><col /><col />
            <col /><col /><col />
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
            <tr>
              <td style={tdS({background:C_ALT, fontWeight:700})}>{monthLabel}</td>
              {Array.from({length:8},(_,i)=><EmptyTd key={i}/>)}
            </tr>
            <tr>
              <td style={tdS({background:C_ALT, fontWeight:700})}>누계</td>
              {Array.from({length:8},(_,i)=><EmptyTd key={i}/>)}
            </tr>
          </tbody>
        </table>

        <div style={{ textAlign:'right', marginTop:20, fontSize:12, color:'#555' }}>
          작성자: {teacherName} 선생님
        </div>
      </div>
    </div>
  );
};