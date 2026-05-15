import React, { useRef } from 'react';

interface DateRange {
  startYear: number; startMonth: number; startDay: number;
  endYear: number;   endMonth: number;   endDay: number;
}
interface MonthlyReportProps {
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

export const MonthlyReport: React.FC<MonthlyReportProps> = ({ schoolName, teacherName, dateRange }) => {
  const printRef = useRef<HTMLDivElement>(null);
  const { startYear, startMonth, startDay, endYear, endMonth, endDay } = dateRange;
  const isSameMonth = startMonth === endMonth && startYear === endYear;
  const periodLabel = isSameMonth
    ? `${startYear}학년도 ${startMonth}월`
    : `${startYear}.${String(startMonth).padStart(2,'0')}.${String(startDay).padStart(2,'0')} ~ ${endYear}.${String(endMonth).padStart(2,'0')}.${String(endDay).padStart(2,'0')}`;
  const monthLabel = `${startMonth}월`;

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

        {/* 1. 학생 현황 */}
        <SectionTitle>1. 학생 현황</SectionTitle>
        <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
          <colgroup>
            <col style={{ width: 56 }} /><col /><col /><col /><col /><col />
            <col style={{ width: 60 }} /><col style={{ width: 60 }} />
            <col /><col /><col /><col /><col />
          </colgroup>
          <thead>
            <tr>
              <th rowSpan={2} style={thS()}>전교생</th>
              <th colSpan={2} style={thS()}>남학생</th>
              <th colSpan={2} style={thS()}>여학생</th>
              <th rowSpan={2} style={thS()}>{'총 우선지원\n학생 수'}</th>
              <th colSpan={5} style={thS()}>2025학년도 교육복지우선지원사업 학생현황</th>
              <th colSpan={2} style={thS()}>집중발굴 대상</th>
            </tr>
            <tr>
              <th style={thS()}>일반</th><th style={thS()}>우선지원</th>
              <th style={thS()}>일반</th><th style={thS()}>우선지원</th>
              <th style={thS()}>{'기초\n생활수급'}</th><th style={thS()}>{'법정\n한부모'}</th>
              <th style={thS()}>{'법정\n차상위'}</th><th style={thS()}>{'중위소득\n60%이하'}</th>
              <th style={thS()}>담임추천</th>
              <th style={thS()}>{'기준\n미해당'}</th><th style={thS()}>{'집중발굴\n대상'}</th>
            </tr>
          </thead>
          <tbody>
            <tr>{Array.from({length:13},(_,i)=><EmptyTd key={i} h={40}/>)}</tr>
            <tr>{Array.from({length:13},(_,i)=><EmptyTd key={i} h={40}/>)}</tr>
          </tbody>
        </table>

        {/* 2. 사례관리 운영현황 */}
        <SectionTitle>2. 사례관리 운영현황</SectionTitle>
        <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
          <colgroup>
            <col style={{ width: 50 }} /><col style={{ width: 65 }} />
            <col /><col /><col /><col /><col /><col /><col /><col /><col /><col />
          </colgroup>
          <thead>
            <tr>
              <th rowSpan={3} style={thS()}>구분</th>
              <th rowSpan={3} style={thS()}>{'사례관리\n대상 총계'}</th>
              <th colSpan={3} style={thS()}>사례관리 대상</th>
              <th colSpan={3} style={thS()}>상담 및 가정방문</th>
              <th colSpan={3} style={thS()}>사례회의(횟수)</th>
              <th rowSpan={3} style={thS()}>연수(교육)</th>
            </tr>
            <tr>
              <th rowSpan={2} style={thS()}>{'프로그램\n연계형'}</th>
              <th colSpan={2} style={thS()}>집중(위기)형</th>
              <th rowSpan={2} style={thS()}>상담</th>
              <th colSpan={2} style={thS()}>가정방문</th>
              <th rowSpan={2} style={thS()}>교내사례회의</th>
              <th rowSpan={2} style={thS()}>통합사례회의</th>
              <th rowSpan={2} style={thS()}>수퍼비전</th>
            </tr>
            <tr>
              <th style={thS()}>복지사</th><th style={thS()}>기관연계</th>
              <th style={thS()}>복지사</th><th style={thS()}>교사</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={tdS({background:C_ALT,fontWeight:700})}>{monthLabel}</td>
              {Array.from({length:11},(_,i)=><EmptyTd key={i}/>)}
            </tr>
            <tr>
              <td style={tdS({background:C_ALT,fontWeight:700})}>누계</td>
              {Array.from({length:11},(_,i)=><EmptyTd key={i}/>)}
            </tr>
          </tbody>
        </table>

        {/* 3. 네트워크 현황 */}
        <SectionTitle>3. 네트워크 현황</SectionTitle>
        <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
          <colgroup>
            <col style={{ width: 50 }} /><col /><col /><col /><col /><col /><col /><col /><col />
          </colgroup>
          <thead>
            <tr>
              <th rowSpan={2} style={thS()}>구분</th>
              <th colSpan={2} style={thS()}>교내협의회</th>
              <th colSpan={2} style={thS()}>교외협의회</th>
              <th colSpan={2} style={thS()}>공동사업</th>
              <th colSpan={2} style={thS()}>외부자원 연계</th>
            </tr>
            <tr>
              <th style={thS()}>소위원회</th><th style={thS()}>기타 협의회</th>
              <th style={thS()}>{'기관장\n협의회'}</th><th style={thS()}>{'지역\n협의회'}</th>
              <th style={thS()}>{'공동사업\n협의회'}</th><th style={thS()}>공동추진</th>
              <th style={thS()}>{'단순연계\n(인적)'}</th><th style={thS()}>{'자원연계\n(금전, 물품 등)'}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={tdS({background:C_ALT,fontWeight:700})}>{monthLabel}</td>
              {Array.from({length:8},(_,i)=><EmptyTd key={i}/>)}
            </tr>
            <tr>
              <td style={tdS({background:C_ALT,fontWeight:700})}>누계</td>
              {Array.from({length:8},(_,i)=><EmptyTd key={i}/>)}
            </tr>
          </tbody>
        </table>

        {/* 메모 박스 3개 */}
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 10, marginBottom: 16, marginTop: 20 }}>
          {[0,1,2].map(i=>(
            <div key={i} style={{ border:`1px solid ${C_BORDER}`, minHeight:110, padding:8, borderRadius:2 }}/>
          ))}
        </div>

        {/* 4. 프로그램 및 예산사용 현황 */}
        <SectionTitle>4. 프로그램 및 예산사용 현황</SectionTitle>
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
          {/* 표 */}
          <table style={{ borderCollapse: 'collapse', flex: 1, tableLayout: 'fixed' }}>
            <colgroup>
              <col style={{ width: 44 }} /><col style={{ width: 130 }} />
              <col /><col /><col /><col /><col />
              <col style={{ width: 60 }} />
            </colgroup>
            <thead>
              <tr>
                <th rowSpan={2} style={thS()}>영역</th>
                <th rowSpan={2} style={thS()}>프로그램명</th>
                <th colSpan={2} style={thS()}>참여자(명)</th>
                <th colSpan={3} style={thS()}>예산</th>
                <th rowSpan={2} style={thS()}>잔액</th>
              </tr>
              <tr>
                <th style={thS()}>연간누적</th><th style={thS()}>당월누적</th>
                <th style={thS()}>예산</th><th style={thS()}>집행률</th><th style={thS()}>당월지출</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({length:12},(_,i)=>(
                <tr key={i}>{Array.from({length:8},(__,c)=><EmptyTd key={c} h={36}/>)}</tr>
              ))}
            </tbody>
          </table>
          {/* 비고 별도 칸 */}
          <div style={{ width: 160, flexShrink: 0, display: 'flex', flexDirection: 'column' }}>
            <div style={thS({ display: 'block', marginBottom: 0 })}>비고</div>
            <div style={{ border: `1px solid ${C_BORDER}`, borderTop: 'none', flex: 1, minHeight: 460 }} />
          </div>
        </div>

        <div style={{ textAlign:'right', marginTop:20, fontSize:12, color:'#555' }}>
          작성자: {teacherName} 선생님
        </div>
      </div>
    </div>
  );
};