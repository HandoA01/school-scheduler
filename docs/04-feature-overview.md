# 복실이 (boksil) — 교육복지 학생 관리 시스템

학교 교육복지사가 학생 관리·상담 기록·가정방문·자원연계·프로그램 운영·협의회를 하나의 데스크탑 앱에서 관리할 수 있도록 만든 도구입니다.

> 기술 스택, 데이터 저장, 구현 규칙은 [02-specs.md](02-specs.md), 로컬 파일/Firestore 목록은 [DATA_STORAGE.md](DATA_STORAGE.md), 폴더 구조는 [01-folder-architecture.md](01-folder-architecture.md)를 봅니다. 이 문서는 화면과 기능 개요만 다룹니다.

## 인증 및 접근 제어

- Firebase Auth로 로그인, 최초 가입 시 관리자 승인 대기 상태(`approved: false`)로 시작
- 관리자가 승인하면 `expiresAt`(승인일 + 1년)이 부여됨. 로그인할 때 만료일이 지났으면 `approved: false`로 바뀌어 접근이 막힘 (admin 제외)
- 승인 후 첫 접속에는 온보딩 모달이 뜸 (`onboardedAt`이 없을 때): 학교 확인(나이스) → 담임교사 명단(학년·반 자동) → 학생 명단 엑셀 + 생일 표시 → 학생 수 → 화면 고르기 → 시작하기
- 온보딩이 끝나면 말풍선 사용법 안내(투어)가 화면을 옮겨 가며 버튼을 비춰 설명함. 설정 > 일반 > 사용법 안내에서 다시 볼 수 있음. 단계 목록은 `src/components/tour/tourSteps.ts`, 비출 버튼은 `data-tour` 속성으로 표시
- `role: 'admin'`인 사용자만 어드민 메뉴 접근 가능
- 교육청 계정: 가입 때 학교명이 'OO교육지원청'·'OO교육청'으로 끝나면 `orgType: 'office'`로 저장(`isOfficeName`, 이름 뒤에 '학교'를 붙이지 않음). 어드민 승인 표 학교 칸에 '교육청' 배지. 승인되면 학교용 온보딩·새로워진 점 없이 사이드바에 교육청 메뉴 3개 + 설정(디자인은 컬러 모드로 고정 — App에서 저장된 선택은 두고 화면만 bright로, 설정의 디자인 선택 칸 숨김. 설정은 교직원 탭·학생 수·생일 표시를 빼고 교육청명·보고 기간 카드를 둠. 백업 복원·인수인계는 교육청 파일도 다룸)(`office-act`·`office-sum`·`office-man`, 모두 `OfficePage` 하나라 메뉴를 옮겨도 입력이 남음)만 보이고, 첫 접속에 교육청용 처음 설정(`OfficeOnboardingModal`: 교육청 확인 — 이름·지역이 틀리면 그 자리에서 고쳐 `users`에 저장, 교육청 이름이어야 넘어감 → 보고 기간(월·일만 'MM.DD'로 저장, 기본 1.1.~12.1.(엑셀 양식의 작성대상기간) 끝이 시작보다 앞이면 해를 넘김. 2월은 '말일' 하나로 28·29일을 윤년에 맞춰 `resolvePeriod`가 그 해 날짜로 바꿈) → 시작하기. 틀은 학교용과 같은 `OnboardingFrame`. 설정 > 화면·실행 환경의 '처음 설정 다시 보기'로 다시 연다)과 말풍선 안내(`OFFICE_TOUR_STEPS`, 화면 위 '사용법 보기'로 다시 보기)가 뜬다. 활동 실적(위 조건 검색 `FilterBar` / 아래 왼쪽 목록(넓게, ↑↓·휠·Enter `useListKeys`+`Pager`, 줄을 누르면 오른쪽이 수정) · 오른쪽 추가·수정 칸(삭제 포함), 좁으면 오른쪽이 아래로. 유형은 보고서와 같은 색 배지 — ② 학교 지원 실적 초록(`--cat-program`), ③ 지역 네트워크 보라(`--cat-caseconf`). 오른쪽은 상담일지 오른쪽과 같은 `DetailHero` + `Section` 상자. 직접 입력도 한 카드 안 `Section` 상자들로, 제목에 ①(파랑)·③(보라) 번호와 색 아이콘) / 집계 결과(월 실적보고서 A4. 보고 기간은 설정 > 보고 기간에서. 집계 규칙: 보고 기간 안 활동을 유형별로 학교·기관 중복 제거 후 개수(띄어쓰기 무시, 초등학교·초등·초교→초, 고등학교·고등·고교→고, 중학교→중으로 같은 학교 — `nameKey`), 횟수 합산, 공동사업은 활동명 기준 건수 — `lib/officeReport.ts`, 점검: `npx esbuild src/lib/officeReport.check.ts --bundle --platform=node | node`) / 직접 입력 항목(기관명, 운영학교 수, 운영 지원체계, 네트워크 비고, 입력 0.6초 뒤 자동 저장). 엑셀 실적보고서(`lib/officeExcel.ts`): 선생님 프로그램(app.py build_xlsx)처럼 도교육청 공식 양식 `assets/office-report-template.xlsx`(작성자 정보는 지움)의 셀 값만 바꿔 내려받음 — 보고 기간 집계(유형별 학교·기관·횟수, 공동사업은 활동명 건수) + 직접 입력 항목 전부(네트워크 비고 포함) + 연말 실적표의 주요 성과·건의사항(쉼표·줄바꿈으로 나눠 A31·A33). 서식·수식 유지라 SheetJS 대신 jszip으로 XML을 고침. 같은 데이터로 app.py 결과와 414칸 비교해 같음. 점검: `npx esbuild src/lib/officeExcel.check.ts --bundle --platform=node --loader:.xlsx=file --outdir=.check && node .check/officeExcel.check.js`. 집계 결과 = 월 실적보고서(`components/report/OfficeMonthlyReport`, 복지사 실적표(`ReportPage`)와 같은 틀 — 페이지 제목 아래 밑줄 탭 '월 실적표 / 연말 실적표'(`home-tabs`) + 오른쪽 '이름 확인'·날짜 선택, 보고서는 `calendar-card` 안이고 '엑셀 실적보고서'는 보고서 위 PDF 버튼 왼쪽(파일 이름 'YYYY년 M월 교육복지우선지원사업 실적보고서(기관명).xlsx', 연말은 'YYYY년 …'. 양식 안 값은 보고 기간 집계. 보고 기간의 연도는 오늘이 아니라 고른 달(연말은 고른 해)로 정해 해가 바뀐 뒤 지난해를 받아도 지난해 기간)( 연말은 `YearPicker` '년'으로 1.1.~12.31. 한 해를 실적 한 칸으로·누계 칸 없음·주요 성과는 그 해 것으로 저장), 화면 위 '이름 확인' 버튼을 누르면 보고서와 같은 기간에 집계된 학교·기관·공동사업명이 팝업으로, 학교 월 실적보고서의 상자·도넛·표 칸을 같이 씀): 학교 월 실적표처럼 화면 위 '날짜 선택'(`RangePicker`, 기본 이번 달)으로 기간을 고르면 그 기간 실적과 누계(끝날이 든 해 1월 1일~끝날, 교육청은 1.1.~12.31.이 한 해 — monthly.py와 같음, `monthSummary`)를 선생님 monthly.py·견본 PDF 양식 A4 한 장으로 그리고 PDF 저장·인쇄. 견본의 ④ 이번 달 활동 내역은 빼고 그 달 활동을 ②·③ 오른쪽 칸에 날짜와 함께(견본 메모 해석, 선생님 확인 전). 작성자는 계정 이름(자동), 주요 성과·건의사항만 보고서 안 입력칸(학교 월 실적표와 같은 `NoteInput`, 쉼표로 구분, 화면에만)에 적어 시작 달 것으로 `officeMonthly.json`에 저장. 연말 실적표의 주요 성과·건의사항은 엑셀 양식과 같은 값이라 설정(`officeSettings.achievements`·`suggestions`)에 저장(직접 입력 화면에는 칸 없음). 직접 입력의 네트워크 비고는 ③ 오른쪽 칸 아래 '비고'에 적은 것만 보임(엑셀 D16·H16·L16과 같은 값). ② 학교 지원 실적 표는 ③처럼 구분(컨설팅·담당자 연수·사례회의)을 한 칸으로 묶음. 나머지 칸은 자동 계산이라 고칠 수 없음. 참여 학교 칸은 `SchoolNamesInput`: 나이스 schoolInfo를 시도 단위로 한 번 받아(`loadProvinceSchools`, 세션 캐시) 마지막 쉼표 뒤 글자로 추천, 관할(`JU_ORG_NM`에 교육지원청 이름 포함 또는 같은 시·군 주소 — 고등학교는 도교육청 소속이라) 먼저. 저장 때 `officialName`이 하나로 정해지는 줄임말만 정식 이름으로 바꾼다(이미 저장된 활동은 그대로). 나이스를 못 받으면 그냥 글자 입력으로 동작

## 사이드바 메뉴 구조

```
메인보드
학생관리
 ├─ 학생현황 및 조회
 ├─ 상담일지
 ├─ 가정방문
 └─ 집중지원 학생
사업관리
 ├─ 사업 총괄표
 ├─ 프로그램 상세
 ├─ 학생별 참여현황        (준비중)
 └─ 예산관리              (준비중)
자원관리
 ├─ 자원 연계
 ├─ 서비스 필요학생 조회
 ├─ [공유] 지역자원 풀(Pool)
 └─ 기관·담당자 연락처     (준비중)
전문성 향상
 └─ 연수·워크샵            (준비중)
통계·조회
 ├─ 실적표 (월 실적표 / 연말 실적표)
 ├─ 교내·외 협의회 등
 └─ 사례 협의회
복무·개인연수
 ├─ 개별 복무              (준비중)
 └─ 개인참여 교육          (준비중)
설정
어드민                    (admin 권한 전용)
```
최근 방문한 페이지 최대 5개를 사이드바 하단에 표시(계정별로 localStorage에 저장). 준비중 페이지는 "이 페이지는 준비 중입니다."만 보여줌 (`src/App.tsx`의 `placeholderPages`).

## 주요 기능

### 1. 메인보드 (HomePage)
- 달력, 일정 관리
- 월별/연말 실적표(`MonthlyReport`/`YearlyReport`)는 통계·조회 > 실적표(`ReportPage`)로 옮겼다. 처음엔 월 실적표 탭
- 일정 카테고리: 상담(counseling) / 협의회(meeting) / 후원물품(donation)
- Zustand `scheduleStore`로 로그인한 사용자의 일정을 로드
- 달력 화면 배치: 왼쪽 달력, 오른쪽 창 묶음(`home/SideStack.tsx`): 할 일, 가정통신문/공지사항, 고른 날짜의 상담·협의회·후원물품 기록(각 메뉴 기록에서 자동 집계, 직접 입력칸 없음), 급식(나이스 `mealServiceDietInfo`, 알레르기 번호 제거)
- 창을 꾹(0.4초) 누르고 끌면 순서가 바뀌고, 달력과의 틈을 끌면 너비가 바뀐다(두 번 누르면 원래대로). 높이는 규칙으로 정한다: 할 일·기록·급식은 내용만큼 다 보이고, 가정통신문이 남는 높이를 써서 오른쪽 묶음이 달력 높이에 맞춰진다(최소 최근 글 2개, 안에서 스크롤). 배치는 localStorage `home-side-layout`(PC별)
- 학사일정 올리기(달력 머리 버튼, `SchoolCalendarModal`): 나이스에 학사일정을 안 넣은 학교용. 엑셀·한글(hwp/hwpx)·워드·PDF·사진을 읽어(`lib/calendarImport.ts`) 날짜별 일정을 뽑고(`lib/calendarParse.ts`, 점검: `npx esbuild src/lib/calendarParse.check.ts --bundle --platform=node | node`), 원본을 보며 고친 뒤 저장한다. 읽는 표 모양: 목록형("3.2.(월) 입학식"), 머리 이름 표(월·일·학년·내용 칸), 월별 세로 표가 가로로 여러 개(월 머리 칸 병합), 주 단위 표(월 | 주 | 월~금), 가로 달력(줄=월, 칸=1~31일, 여러 날 병합 칸은 기간). 같은 날 이름이 겹치는 행사는 하나로 합치고, '수업일수'·'누계' 줄은 뺀다. 사진만 있으면 '빠르게 입력'에 "3/2 입학식"처럼 한 줄씩 적으면 일정이 되고, 못 읽은 줄은 입력칸에 남는다 한글·엑셀·워드는 원본 표를 그대로 다시 그려 보여 주고(셀의 실제 열 주소·병합 사용), 사진·PDF는 이미지로 보여 준다. 행사 이름의 'N학년'은 학년 칸으로 나누고(`GradePicker`: 칸에는 '전체'·'1·2학년'·'3~6학년' 요약, 누르면 전체/저·중·고학년 묶음과 학년 체크. 초 1~6, 중·고 1~3), 파일의 'OOOO학년도'를 기준으로 학년도 밖 날짜는 버린다. 설날·추석·대체공휴일 등은 쉬는 날로 표시하고, 나이스에 같은 행사가 있으면 달력에는 나이스 것만 보인다 사진·스캔 PDF는 OCR이라 정확도가 낮다. 배포용·암호 걸린 hwp, 옛 .doc는 PDF로 저장해서 올리라고 안내
- 사례 협의회(통계·조회, `CaseConferencePage`): 학생상세 사례회의 탭 기록(`caseconference.json`)을 학년도별로 본다. 현황(교내·통합 사례회의, 슈퍼비전 건수), 조건 검색(선택 월·학년도·구분·회의명·학생명), 목록(일자·분류·학생명·회기·회의명·수퍼바이저·참여인원·장소). 회기는 그 학생의 몇 번째 회의인지(학년도 무관). 연수는 제외. '추가'는 관련 학생을 고른 뒤 학생상세와 같은 입력 칸(CaseConfFormCard·ParticipantPanel)
- 달력 표시: 공휴일·쉬는 날은 빨간 형광펜, 사례관리 학생(현재 학년 사례관리 체크, 전학·졸업 제외) 생일은 매년 그 날짜에 '🎂 OOO학생 생일' 하늘색 형광펜(`loadCaseBirthdays`, 2월 29일생은 평년엔 28일). 할 일 창 위 그날 목록에도 같이 보인다. 설정의 '생일을 캘린더에 표시'로 켜고 끄고 형광펜 색(24색)을 고른다(`lib/birthdaySetting.ts`, localStorage `calendar-birthday`, PC별)
- 학사일정 색: 할 일 창 위 그날 학사일정을 누르면 형광펜·펜 색을 고른다(할 일과 같은 색). 나이스 일정도 되도록 `schoolEventStyles.json`에 따로 저장, 달력 칸에도 반영
- 할 일(`todoStore`, `todos.json`): 팝업으로 추가/수정(제목, 날짜, 세부 메모, 형광펜 색), 완료 체크. 완료 안 한 지난 할 일은 홈에 올 때 오늘로 옮긴다
- 나이스 학사일정(`lib/schoolFeed.ts`): 설정의 학교명·지역(시도, 시군구)으로 나이스 학교를 찾아 자동 연결한다(`hooks/useSchoolLink.ts`, `narrowSchools`). 설정을 바꾸면 다시 찾는다. 그래도 여러 곳이 남을 때만 오른쪽 카드에서 고른다. 학사일정은 학교가 나이스에 입력한 만큼만 나온다(공휴일만 넣은 학교도 있음). 토요휴업일은 뺀다. 인증키는 `.env`의 `VITE_NEIS_API_KEY`(없어도 동작)
- 가정통신문/공지사항: 학교 홈페이지 메뉴에서 두 게시판을 이름으로 찾아 RSS로 최근 글을 보여준다. 카드 제목 옆 < > 로 게시판을 넘긴다. 교육청 공용 홈페이지(`/na/ntt/selectNttList.do`) 형식만 인식한다. 홈페이지 요청은 CORS 때문에 메인 프로세스(`fetch-text` IPC)에서 한다. 30분마다 새로 확인하고, 지난번 이후 올라온 글에 N 표시

### 2. 학생관리
- **학생현황 및 조회 (StudentList / StudentDetail)**
  - 학생 기본정보, 교육복지 대상유형(생계·의료·주거·교육·한부모·차상위 등 다수), 위기군(학습미달·정서·스마트폰·인터넷 등) 관리
  - 학년별 데이터(`GradeInfo`): 반/번호, 자격구분, 사례관리 여부, 연락처, 주소, 위험수준, 강점/어려움, 장학금, 의견 등
  - 학생상세(StudentDetail)는 탭으로 나뉨: 기본정보, 기초조사·사정, 사례회의, 계획·과정기록, 모니터링·중간점검, 평가·종결. 사례회의 이후 탭은 해당 학년에 역할(`role`)이 지정된 학생에게만 보임
  - 기본정보 영역: 가족구성원, 형제자매 연결, 식사계획, 사진, 학교생활, 방과후, 복지서비스, 담임/복지사 의견 등 학년 비종속 정보
  - **사정(Assessment) 서식**: 가형/나형 두 가지 양식 지원 — 의뢰경위, 사전지원현황, 가족·방과후생활, 종합사정(개인/가족/학교생활/지역사회, 강점 및 자원), 필요지원 판정까지 포함한 정식 사정 서식 (`src/pages/studentDetail/AssessmentSection.tsx`)
  - 엑셀로 학생 명단 일괄 가져오기 (`lib/importStudentExcel.ts`)
- **상담일지 (CounselingPage)**: 상담 일시, 대상, 관계, 방법, 상담유형, 분류/세부분류, 내용, 비고 기록. 설정 > 데이터 백업 및 복원의 이전 복실이 자료 불러오기(components/Boksil3Import)로 이전 복실이(복실이3) 엑셀을 한 번에 넣는다: 상담일지 시트(방법구분이 가정방문인 줄은 가정방문 기록, 미리보기에서 방문유형 선택·줄 아래 펼쳐 고치기, lib/importCounselingExcel), 협의회 시트(대분류 사례회의는 사례회의 기록으로), 자원연계 시트(lib/importBoksil3Sheets, 점검: `npx esbuild src/lib/importBoksil3Sheets.check.ts --bundle --platform=node | node`). 협의회·자원연계 분류 맞추기(대응투자→금전지원, 구분 빈칸→기타 지원, 지원기간·추천자·가정형태는 비고에)는 선생님 확인 전 임시. 한셀 .xlsx는 lib/readWorkbook이 읽는다
- **자원연계 (ResourceLinkagePage)**: 학생별 자원연계 내역(구분 7종: 금전지원/물품지원/기관연계/인적지원/프로그램 지원/대응투자/기타), 기관명, 내용, 연계여부, 금액 등을 표로 관리·통계. 서비스 구분은 학생세부와 같은 "필요 복지서비스 선택" 체크 창으로 세부 항목을 고르고, 고른 항목이 속한 분류마다 서비스 지원 횟수 1회로 집계. 추가 팝업에서 "같은 내용으로 함께 추가할 학생"을 붙이면 학생마다 기록 1건씩 저장(수정은 기록별로)
- **서비스 필요학생 조회 (WelfareServiceStatusPage)**: 필요 복지서비스 기준으로 학생 현황 조회
- **가정방문 (HomeVisitPage / HomeVisitDetail)**: 방문유형별(초기방문/재방문/장기결석) 전용 서식
  - 초기방문: 주거환경(소유형태·주택유형·청결상태 등), 방과후 생활, 식사, 가족분위기, 방문자 의견, 결과조치, 현장사진 4슬롯, 첨부파일
  - 재방문: 서비스 점검, 주거/양육태도/학생태도/방과후 변화 관찰, 목표달성도, 향후조치
  - 장기결석: 결석사유(가사/품행/부적응/기타), 가정환경·학생·보호자 면담 기록, 조치사항

### 3. 협의회 (CouncilPage)
- 교내·외 협의회 기록: 대분류/중분류/세부분류, 방법, 회의유형, 결과, 참석자, 첨부파일 관리
- 네트워크 실적 현황 카드는 자동 집계(조회용)

### 4. 지역자원 풀 (RegionResourcePage)
- 같은 지역(시도+시군구) 교사들이 함께 보는 공유 자원 목록 (Firestore, `src/lib/regionResource.ts`)
- 표는 등록일 최신순. 추가한 새 행은 맨 위에 생김

### 5. 사업관리 (ProgramManagePage)
- `ProgramOverview`(목록/필터/통계) + `ProgramDetail`(사이드바+상세폼)로 구성된 얇은 오케스트레이터 구조. 사이드바의 "사업 총괄표"는 목록, "프로그램 상세"는 상세 화면으로 바로 진입
- 프로그램별 카테고리, 참여자, 시기(학기1/학기2 등) 관리, 출석부(`AttendanceModal`)
- 맞춤형 통합사례관리(시드 프로그램)는 프로그램 양식 대신 집중지원 학생 화면을 띄운다. 네트워크 회의록은 기존 협의회 탭에서 본다
- 사이드바에서 끌어 옮기기는 같은 분류 안에서만 된다
- 참여자 목록(프로그램·협의회·사례회의)은 전체/학생/성인 탭. 전체는 보기만 된다

### 6. 어드민 (AdminPage) — admin 권한 전용
- 탭: 승인 대기 / 승인된 유저 / 인수인계 요청 / 인수인계 완료 / 삭제 관리
- 승인 시 1년 만료일 자동 부여, "1년 연장" 또는 만료일 직접 지정 연장
- 만료 임박(30일 이내) 사용자 카운트 표시
- **인수인계(Handover)**: 퇴사/인사이동 시 담당 교사가 자신의 로컬 데이터를 후임자에게 이관
  - 이관 대상 파일: 학생, 프로그램, 협의회, 자원연계, 상담, 일정 (`src/lib/handover.ts`의 `HANDOVER_FILES`)
  - 상태: 예정일 지정(`scheduled`, 예정일까지 데이터 계속 사용) → 요청(`pending_claim`) → 후임자 수락(`pending_approval`) → 관리자 승인(`approved`) → 데이터 소유자(`userId`) 일괄 재할당(`completed`). 취소는 `cancelled`

### 7. 설정 (SettingsPage)
- 프로필(이름/지역/학교/이메일) 수정
- 담임교사 명단 관리
- 데이터 백업 / 복원 (고른 폴더로 복사)
- PC 시작 시 자동 실행, 자동로그인 토글
- 디자인 선택 (기본 / 컬러)
- 화면 배율 선택
- 인수인계 시작/취소, 인계받기(claim) UI

## 공통 컴포넌트/유틸

- 공용 부품은 `components/ui/`에 있음 (ActionButton, Modal, ConfirmDialog, SectionCard, PageTitle, LabelBox, ToggleSwitch, RemoveButton, CalendarPicker, RangePicker, TimeRangePicker)
- `lib/print.ts`: 인쇄/PDF 저장 (Electron `save-pdf` IPC로 A4 landscape PDF 생성)
- `lib/sortOrder.ts`: 학년-반-번호-이름 정렬
- `lib/normalize.ts`: 학교명 등 정규화
- `lib/studentStats.ts`, `lib/resourceStats.ts`: 통계 계산
- `hooks/useZoomControl.ts`: Chromium 네이티브 줌 제어

## Electron 메인 프로세스 (electron/main.js)

- 로컬 데이터 디렉터리 자동 생성 및 IPC 핸들러 등록: `read-data`/`write-data`, `save-attachment`/`open-attachment`/`read-attachment-bytes`, `zoom-set`/`zoom-get`, `get-auto-launch`/`set-auto-launch`, `select-folder`, `backup-data`/`restore-data`, `open-folder`, `save-pdf`
- 개발 모드는 Vite 개발서버(`localhost:5174`, `vite.config.ts`에서 고정)를 로드, 배포 빌드는 `dist/index.html`을 로드
- Windows NSIS 인스톨러로 패키징 (`electron-builder`)

## 알려진 이슈 / 예정 작업

- 집중지원 학생(기본·컬러 같은 화면 `pages/bright/FocusStudentBright.tsx`, 기본 디자인에서는 상자 제목이 세로바·상태 칩이 대체색): 학년 정보에 사례관리 역할(W'er·Agt·PM)이 있는 재학생만 모은 목록 + 사례정보 화면. 사례진행 현황(등록→사정→계획→실행→평가→종결)은 기록으로 자동(`lib/caseStage.ts`: 사정 작성일·주호소 → 사정, 개입 목표 → 계획, 과정기록 → 실행, 중간점검 → 평가, 평가·종결 탭 종결 → 종결)이고 동그라미를 눌러 직접 바꾸면 `detail.caseStageOverride`에 저장. 목록 사례상태는 등록·사정 = 대기, 계획·실행·평가 = 진행중, 종결 = 완료. 탭(사례정보·욕구사정·지원계획·지원내역·사례회의·모니터링·종결)은 학생세부정보 탭 내용을 줄여 읽기만 하고, 칸의 '수정'을 누르면 그 칸이 StudentDetail과 같은 입력 카드(ReferralSection·VerdictBlock·InterventionPlanCard·ProcessLogCard·CaseConf*·MidCheckReportCard·CloseReportCard 등)로 바뀌어 그 자리에서 고친다(글은 저장 버튼, 과정기록·중간점검·사례회의 추가/삭제는 즉시 저장). 머리의 '상세·수정'만 StudentDetail 팝업을 연다
- 사이드바 메뉴 중 기본 모드 "학생별 참여현황", "예산관리", "연수·워크샵", "기관·담당자 연락처", "개별 복무", "개인참여 교육"은 아직 준비중 placeholder 상태
