// 이전 월 실적표 (표 형식, #370에서 새 디자인으로 교체). 참고용으로 전체 주석 처리해 보관한다.
// import React, { useRef, useState } from 'react';
// import { C_BORDER, C_ALT, thS, tdS, EmptyTd, SectionTitle, PdfSaveButton, type ReportProps } from './reportUtils';
// import { useStudentStats } from '../../lib/studentStats';
// import { useReportData, type PeriodCounts } from '../../lib/reportData';
// import { CATEGORIES } from '../../constants/program';
// 
// const numTd = (n: number | string, extra?: React.CSSProperties) => <td style={tdS(extra)}>{n}</td>;
// 
// 
// export const MonthlyReport: React.FC<ReportProps> = ({ schoolName, teacherName, dateRange }) => {
//   const printRef = useRef<HTMLDivElement>(null);
//   const { startYear, startMonth, startDay, endYear, endMonth, endDay } = dateRange;
//   const stat = useStudentStats();
//   const rd = useReportData(dateRange);
//   const caseTotal = rd.case.프로그램연계 + rd.case.복지사 + rd.case.기관연계;
//   // 사례관리 운영현황 한 줄 — 대상 인원은 학생에게 지정된 관리유형(현재 재학생), 나머지는 기간 안의 기록 수
//   const caseCells = (p: PeriodCounts) => [
//     caseTotal, rd.case.프로그램연계, rd.case.복지사, rd.case.기관연계,
//     p.상담, p.가정방문, null, p.교내사례회의, p.통합사례회의, p.수퍼비전, p.연수,
//   ].map((v, i) => v === null ? <EmptyTd key={i} /> : numTd(v));
//   const networkCells = (p: PeriodCounts) => (['소위원회', '기타협의회', '기관장협의회', '지역협의회', '공동사업협의회', '공동추진', '단순연계'] as const)
//     .map(k => numTd(p.협의회[k]));
// 
//   const [notesByRow, setNotesByRow] = useState<Record<string, string>>({});
// 
//   const isSameMonth = startMonth === endMonth && startYear === endYear;
//   const periodLabel = isSameMonth
//     ? `${startYear}학년도 ${startMonth}월`
//     : `${startYear}.${String(startMonth).padStart(2,'0')}.${String(startDay).padStart(2,'0')} ~ ${endYear}.${String(endMonth).padStart(2,'0')}.${String(endDay).padStart(2,'0')}`;
//   const monthLabel = `${startMonth}월`;
// 
//   const noteStyle: React.CSSProperties = {
//     width: '100%', height: '100%', border: 'none', resize: 'none',
//     fontFamily: "'Malgun Gothic','Apple SD Gothic Neo',sans-serif", fontSize: 10,
//     padding: 4, outline: 'none', background: 'transparent', boxSizing: 'border-box',
//   };
// 
//   return (
//     <div style={{ padding: '0 0 40px', position: 'relative' }}>
//       <PdfSaveButton />
// 
//       <div ref={printRef} style={{ background: 'var(--surface)', fontFamily: "'Malgun Gothic','Apple SD Gothic Neo',sans-serif" }}>
//         <h2 style={{ textAlign: 'center', fontSize: 16, fontWeight: 700, margin: '0 0 20px' }}>
//           {periodLabel} {schoolName} 실적보고서
//         </h2>
// 
//         {/* 1. 학생 현황 */}
//         <SectionTitle>1. 학생 현황</SectionTitle>
//         <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
//           <colgroup>
//             <col style={{ width: 52 }} /><col /><col /><col /><col />
//             <col /><col /><col /><col /><col /><col /><col />
//           </colgroup>
//           <thead>
//             <tr>
//               <th rowSpan={2} style={thS()}>전교생</th>
//               <th colSpan={2} style={thS()}>남학생</th>
//               <th colSpan={2} style={thS()}>여학생</th>
//               <th rowSpan={2} style={thS()}>{'총 우선지원\n학생 수'}</th>
//               <th colSpan={4} style={thS()}>{startYear}학년도 교육복지우선지원사업 학생현황</th>
//               <th colSpan={2} style={thS()}>집중발굴 대상</th>
//             </tr>
//             <tr>
//               <th style={thS()}>일반</th><th style={thS()}>우선지원</th>
//               <th style={thS()}>일반</th><th style={thS()}>우선지원</th>
//               <th style={thS()}>{'기초\n생활수급'}</th>
//               <th style={thS()}>{'법정\n한부모'}</th>
//               <th style={thS()}>{'법정\n차상위'}</th>
//               <th style={thS()}>{'중위소득\n60%이하'}</th>
//               <th style={thS()}>{'학교장\n추천'}</th>
//               <th style={thS()}>{'잠재적\n지원대상'}</th>
//             </tr>
//           </thead>
//           <tbody>
//             <tr>
//               <td style={tdS({height:40})}>{stat.total}</td>
//               <td style={tdS({height:40})}>{stat.남일반}</td>
//               <td style={tdS({height:40})}>{stat.남우선}</td>
//               <td style={tdS({height:40})}>{stat.여일반}</td>
//               <td style={tdS({height:40})}>{stat.여우선}</td>
//               <td style={tdS({height:40})}>
//                 {stat.계}
//                 <br />
//                 <span style={{ fontSize: 9, color: '#888' }}>
//                   ({stat.total ? (stat.계 / stat.total * 100).toFixed(1) : '0.0'}%)
//                 </span>
//               </td>
//               <td style={tdS({height:40})}>{stat.기초}</td>
//               <td style={tdS({height:40})}>{stat.한부모}</td>
//               <td style={tdS({height:40})}>{stat.차상위}</td>
//               <td style={tdS({height:40})}>{stat.중위60}</td>
//               <td style={tdS({height:40})}>{stat.학교장}</td>
//               <td style={tdS({height:40})}>{stat.잠재적지원대상}</td>
//             </tr>
//           </tbody>
//         </table>
// 
//         {/* 2. 사례관리 운영현황 */}
//         <SectionTitle>2. 사례관리 운영현황</SectionTitle>
//         <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
//           <colgroup>
//             <col style={{ width: 48 }} /><col style={{ width: 62 }} />
//             <col /><col /><col /><col /><col /><col /><col /><col /><col /><col />
//           </colgroup>
//           <thead>
//             <tr>
//               <th rowSpan={3} style={thS()}>구분</th>
//               <th rowSpan={3} style={thS()}>{'사례관리\n대상 총계'}</th>
//               <th colSpan={3} style={thS()}>사례관리 대상</th>
//               <th colSpan={3} style={thS()}>상담 및 가정방문</th>
//               <th colSpan={3} style={thS()}>사례회의(횟수)</th>
//               <th rowSpan={3} style={thS()}>연수(교육)</th>
//             </tr>
//             <tr>
//               <th rowSpan={2} style={thS()}>{'프로그램\n연계형'}</th>
//               <th colSpan={2} style={thS()}>집중(위기)형</th>
//               <th rowSpan={2} style={thS()}>상담</th>
//               <th colSpan={2} style={thS()}>가정방문</th>
//               <th rowSpan={2} style={thS()}>교내사례회의</th>
//               <th rowSpan={2} style={thS()}>통합사례회의</th>
//               <th rowSpan={2} style={thS()}>수퍼비전</th>
//             </tr>
//             <tr>
//               <th style={thS()}>복지사</th><th style={thS()}>기관연계</th>
//               <th style={thS()}>복지사</th><th style={thS()}>교사</th>
//             </tr>
//           </thead>
//           <tbody>
//             <tr>
//               <td style={tdS({background:C_ALT,fontWeight:700})}>{monthLabel}</td>
//               {caseCells(rd.month).map((c, i) => React.cloneElement(c, { key: i }))}
//             </tr>
//             <tr>
//               <td style={tdS({background:C_ALT,fontWeight:700})}>누계</td>
//               {caseCells(rd.total).map((c, i) => React.cloneElement(c, { key: i }))}
//             </tr>
//           </tbody>
//         </table>
// 
//         {/* 3. 네트워크 현황 */}
//         <SectionTitle>3. 네트워크 현황</SectionTitle>
//         <div style={{ display: 'flex', gap: 0, alignItems: 'flex-start' }}>
//           <table style={{ borderCollapse: 'collapse', flex: 1, tableLayout: 'fixed' }}>
//             <colgroup>
//               <col style={{ width: 48 }} /><col /><col /><col /><col /><col /><col /><col /><col /><col />
//             </colgroup>
//             <thead>
//               <tr>
//                 <th rowSpan={2} style={thS()}>구분</th>
//                 <th colSpan={2} style={thS()}>교내협의회</th>
//                 <th colSpan={2} style={thS()}>교외협의회</th>
//                 <th colSpan={2} style={thS()}>공동사업</th>
//                 <th rowSpan={2} style={thS()}>{'단순연계\n(인적)'}</th>
//                 <th colSpan={2} rowSpan={2} style={thS()}>{'자원연계\n(금전, 물품 등)'}</th>
//               </tr>
//               <tr>
//                 <th style={thS()}>소위원회</th><th style={thS()}>기타 협의회</th>
//                 <th style={thS()}>{'기관장\n협의회'}</th><th style={thS()}>{'지역\n협의회'}</th>
//                 <th style={thS()}>{'공동사업\n협의회'}</th><th style={thS()}>공동추진</th>
//               </tr>
//             </thead>
//             <tbody>
//               <tr>
//                 <td style={tdS({background:C_ALT,fontWeight:700})}>{monthLabel}</td>
//                 {networkCells(rd.month).map((c, i) => React.cloneElement(c, { key: i }))}
//                 <td style={tdS()}>{rd.month.자원연계건} / {rd.month.자원연계명}</td>
//                 <td style={tdS()}>{rd.month.자원연계만원}만원</td>
//               </tr>
//               <tr>
//                 <td style={tdS({background:C_ALT,fontWeight:700})}>누계</td>
//                 {networkCells(rd.total).map((c, i) => React.cloneElement(c, { key: i }))}
//                 <td style={tdS()}>{rd.total.자원연계건} / {rd.total.자원연계명}</td>
//                 <td style={tdS()}>{rd.total.자원연계만원}만원</td>
//               </tr>
//             </tbody>
//           </table>
// 
//           {/* 비고 — 자유 메모 가능 (추후 다른 페이지 데이터와 연동 예정) */}
//           <div style={{ width: 180, flexShrink: 0, display: 'flex', flexDirection: 'column' }}>
//             <div style={thS({ display:'block', borderLeft:`1px solid ${C_BORDER}` })}>비고</div>
//             <div style={{ border:`1px solid ${C_BORDER}`, borderTop:'none', flex:1 }}>
//               <textarea
//                 value={notesByRow['network'] ?? ''}
//                 onChange={e => setNotesByRow(prev => ({ ...prev, network: e.target.value }))}
//                 style={{ ...noteStyle, minHeight: 110 }}
//                 placeholder="비고를 입력하세요"
//               />
//             </div>
//           </div>
//         </div>
// 
//         {/* 4. 프로그램 및 예산사용 현황 */}
//         <SectionTitle>4. 프로그램 및 예산사용 현황</SectionTitle>
//         <div style={{ display: 'flex', gap: 0, alignItems: 'flex-start' }}>
//           <table style={{ borderCollapse: 'collapse', flex: 1, tableLayout: 'fixed' }}>
//             <colgroup>
//               <col style={{ width: 40 }} /><col style={{ width: 110 }} />
//               <col /><col /><col /><col /><col /><col />
//             </colgroup>
//             <thead>
//               <tr>
//                 <th rowSpan={2} style={thS()}>영역</th>
//                 <th rowSpan={2} style={thS()}>프로그램명</th>
//                 <th colSpan={2} style={thS()}>참여자(명)</th>
//                 <th colSpan={3} style={thS()}>예산</th>
//                 <th rowSpan={2} style={thS()}>잔액</th>
//               </tr>
//               <tr>
//                 <th style={thS()}>{'연간\n누적'}</th><th style={thS()}>{'당월\n누적'}</th>
//                 <th style={thS()}>예산</th><th style={thS()}>집행률</th><th style={thS()}>{'당월\n지출'}</th>
//               </tr>
//             </thead>
//             <tbody>
//               {(['프로그램', '사례관리', '네트워크'] as const).map((label, li) => {
//                 const count = li === 2 ? 3 : 5;
//                 const progs = rd.programs[CATEGORIES[li].id as 'cat-program' | 'cat-case' | 'cat-network'];
//                 return Array.from({length: count}, (_, i) => { const p = progs[i]; return (
//                   <tr key={`${label}-${i}`}>
//                     {i === 0 && (
//                       <td rowSpan={count} style={tdS({ background:'#f7f9ff', fontWeight:600, textAlign:'center', fontSize: 10 })}>
//                         {label}
//                       </td>
//                     )}
//                     {p ? (<>
//                       {numTd(p.name, { height: 34, textAlign: 'left' })}
//                       {numTd(p.people || '', { height: 34 })}
//                       {numTd(p.monthPeople || '', { height: 34 })}
//                       {numTd(p.budget ? p.budget.toLocaleString() : '', { height: 34 })}
//                       {numTd(p.budget ? `${Math.round(p.spent / p.budget * 100)}%` : '', { height: 34 })}
//                       {numTd(p.monthSpent ? p.monthSpent.toLocaleString() : '', { height: 34 })}
//                       {numTd(p.budget ? (p.budget - p.spent).toLocaleString() : '', { height: 34 })}
//                     </>) : Array.from({length:7},(__,c)=><EmptyTd key={c} h={34}/>)}
//                   </tr>
//                 ); });
//               })}
//             </tbody>
//           </table>
// 
//           {/* 비고 — 자유 메모 가능 (추후 다른 페이지 데이터와 연동 예정) */}
//           <div style={{ width: 260, flexShrink: 0, display: 'flex', flexDirection: 'column' }}>
//             <div style={thS({ display:'block', borderLeft:`1px solid ${C_BORDER}` })}>비고</div>
//             <div style={{ border:`1px solid ${C_BORDER}`, borderTop:'none', flex:1 }}>
//               <textarea
//                 value={notesByRow['budget'] ?? ''}
//                 onChange={e => setNotesByRow(prev => ({ ...prev, budget: e.target.value }))}
//                 style={{ ...noteStyle, minHeight: 510 }}
//                 placeholder="비고를 입력하세요"
//               />
//             </div>
//           </div>
//         </div>
// 
//         <div style={{ textAlign:'right', marginTop:20, fontSize: 11, color:'#555' }}>
//           작성자: {teacherName} 선생님
//         </div>
//       </div>
//     </div>
//   );
// };