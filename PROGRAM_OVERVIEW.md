# 복실이 (boksil) — 교육복지 학생 관리 시스템

학교 교육복지사가 학생 관리·상담 기록·가정방문·자원연계·프로그램 운영·협의회를 하나의 데스크탑 앱에서 관리할 수 있도록 만든 도구입니다.

## 기술 스택

| 영역 | 사용 기술 |
|---|---|
| 데스크탑 셸 | Electron 25 |
| 프론트엔드 | React 18 + TypeScript + Vite 4 |
| 상태관리 | Zustand (일정 스토어), React local state |
| 인증 | Firebase Auth |
| 사용자/승인 정보 | Firebase Firestore (`users` 컬렉션) |
| 로컬 데이터 저장 | JSON 파일 (Electron IPC, `readData`/`writeData`) |
| 스타일 | 인라인 스타일(CSS-in-JS) + `src/styles/*.css`의 CSS 변수 |
| 아이콘 | lucide-react |
| 기타 | xlsx(엑셀 가져오기), mammoth(문서 변환), date-fns |
| 빌드/배포 | electron-builder → Windows NSIS 인스톨러 |

## 데이터 저장 구조

- 로컬 저장 경로: `C:\Users\<사용자>\Documents\boksil-data\` (Electron `main.js`에 하드코딩)
  - `students.json`, `counseling.json`, `schedules.json`, `programs.json`, `councils.json`, `resources.json` 등
  - 첨부파일은 `boksil-data\attachments\` 하위에 복사 저장
  - 기존에 바탕화면(`Desktop\boksil-data`)에 있던 데이터는 앱 최초 실행 시 문서 폴더로 자동 이동됨(1회성 마이그레이션)
- 렌더러(React)에서는 `src/lib/storage.ts`의 `readData<T>(filename)` / `writeData<T>(filename, data)`로만 접근 (IPC 경유)
- 사용자 인증/승인 상태는 Firebase Firestore에 저장되고, 각 로컬 레코드는 `userId` 필드로 소유자(교사)를 태그하여 한 PC에 여러 교사 데이터가 공존 가능
- ⚠️ 데이터 폴더 경로가 하드코딩되어 있어, 후임자에게 인수인계 시 정확히 "문서의 boksil-data" 폴더명이 아니면 앱이 데이터를 찾지 못함 — 설정에서 경로를 지정/변경하는 기능은 아직 미구현 (예정 작업)

## 인증 및 접근 제어

- Firebase Auth로 로그인, 최초 가입 시 관리자 승인 대기 상태(`approved: false`)로 시작
- 승인된 계정은 `expiresAt`(발급일 + 1년) 만료 시 자동으로 `approved: false`로 전환
- `role: 'admin'`인 사용자만 어드민 메뉴 접근 가능

## 사이드바 메뉴 구조

```
메인화면
학생관리
 ├─ 학생정보
 ├─ 상담일지
 ├─ 사례관리        (준비중)
 ├─ 자원연계
 └─ 가정방문
협의회
 ├─ 협의회
 └─ 지역자원        (준비중)
프로그램
 ├─ 프로그램 관리
 ├─ 출석부 관리      (준비중)
 └─ 예산 관리        (준비중)
복무                (준비중)
설정
어드민             (admin 권한 전용)
```
최근 방문한 페이지 최대 5개를 사이드바 하단에 표시(계정별로 localStorage에 저장).

## 주요 기능

### 1. 메인화면 (HomePage)
- 달력, 일정 관리(월별/연말 실적표, `MonthlyReport`/`YearlyReport`)
- 일정 카테고리: 상담(counseling) / 회의(meeting) / 후원(donation)
- Zustand `scheduleStore`로 로그인한 사용자의 일정을 로드

### 2. 학생관리
- **학생정보 (StudentList / StudentFormModal / StudentDetail)**
  - 학생 기본정보, 교육복지 대상유형(생계·의료·주거·교육·한부모·차상위 등 다수), 위기군(학습미달·정서·스마트폰·인터넷 등) 관리
  - 학년별 데이터(`GradeInfo`): 반/번호, 자격구분, 사례관리 여부, 연락처, 주소, 위험수준, 강점/어려움, 장학금, 의견 등
  - 학생상세(StudentDetail): 가족구성원, 형제자매 연결, 식사계획, 사진, 학교생활, 방과후, 복지서비스, 담임/복지사 의견 등 학년 비종속 정보
  - **사정(Assessment) 서식**: 가형/나형 두 가지 양식 지원 — 의뢰경위, 사전지원현황, 가족·방과후생활, 종합사정(개인/가족/학교생활/지역사회, 강점 및 자원), 필요지원 판정까지 포함한 정식 사정 서식 (`src/pages/studentDetail/AssessmentSection.tsx`)
  - 엑셀로 학생 명단 일괄 가져오기 (`lib/importStudentExcel.ts`)
- **상담일지 (CounselingPage)**: 상담 일시, 대상, 관계, 방법, 상담유형, 분류/세부분류, 내용, 비고 기록
- **자원연계 (ResourceLinkagePage)**: 학생별 자원연계 내역(현금지원/물품지원/투자성지원/네트워크연계 등 카테고리), 기관명, 내용, 연계여부, 금액 등을 표로 관리·통계
- **가정방문 (HomeVisitPage / HomeVisitDetail)**: 방문유형별(초기방문/재방문/장기결석) 전용 서식
  - 초기방문: 주거환경(소유형태·주택유형·청결상태 등), 방과후 생활, 식사, 가족분위기, 방문자 의견, 결과조치, 현장사진 4슬롯, 첨부파일
  - 재방문: 서비스 점검, 주거/양육태도/학생태도/방과후 변화 관찰, 목표달성도, 향후조치
  - 장기결석: 결석사유(가사/품행/부적응/기타), 가정환경·학생·보호자 면담 기록, 조치사항

### 3. 협의회 (CouncilPage)
- 협의회(사례회의 등) 기록: 대분류/중분류/세부분류, 방법, 회의유형, 결과, 참석자, 첨부파일 관리

### 4. 프로그램 관리 (ProgramManagePage)
- `ProgramOverview`(목록/필터/통계) + `ProgramDetail`(사이드바+상세폼)로 구성된 얇은 오케스트레이터 구조
- 프로그램별 카테고리, 참여자, 시기(학기1/학기2 등) 관리

### 5. 어드민 (AdminPage) — admin 권한 전용
- 가입 승인 대기(pending) / 승인완료(approved) 사용자 관리, 승인 시 1년 만료일 자동 부여
- 만료 임박(30일 이내) 사용자 카운트 표시
- **인수인계(Handover)**: 퇴사/인사이동 시 담당 교사가 자신의 로컬 데이터(학생/프로그램/협의회/자원연계/상담/일정)를 후임자에게 이관
  - 요청(pending_claim) → 후임자 수락(pending_approval) → 관리자 승인(approved) → 데이터 소유자(userId) 일괄 재할당(completed) 흐름
  - 관리자용 탭: 이관요청/승인대기/완료 목록, 계정 삭제 관리(DeletionSection)

### 6. 설정 (SettingsPage)
- 프로필(이름/지역/학교/이메일) 수정
- PC 부팅 시 자동 실행 여부 토글
- 인수인계 시작/취소, 인계받기(claim) UI

## 공통 컴포넌트/유틸

- `ActionButton`: 공용 버튼 (디자인 시스템 규격)
- `PageTitle`, `LabelBox`, `ToggleSwitch`, `CalendarPicker`, `TimeRangePicker`, `FilePreviewModal`, `AttendanceModal` 등 재사용 UI
- `lib/print.ts`: 인쇄/PDF 저장 (Electron `save-pdf` IPC로 A4 landscape PDF 생성)
- `lib/sortOrder.ts`: 학년-반-번호-이름 정렬
- `lib/normalize.ts`: 학교명 등 정규화
- `lib/studentStats.ts`, `lib/resourceStats.ts`: 통계 계산
- `hooks/useZoomControl.ts`: Chromium 네이티브 줌 제어

## Electron 메인 프로세스 (electron/main.js)

- 로컬 데이터 디렉터리 자동 생성 및 IPC 핸들러 등록: `read-data`/`write-data`, `save-attachment`/`open-attachment`/`read-attachment-bytes`, `zoom-set`/`zoom-get`, `get-auto-launch`/`set-auto-launch`, `save-pdf`
- 개발 모드는 Vite 개발서버(`localhost:5173`)를 로드, 배포 빌드는 `dist/index.html`을 로드
- Windows NSIS 인스톨러로 패키징 (`electron-builder`)

## 알려진 이슈 / 예정 작업

- 데이터 폴더 경로가 하드코딩되어 있어 사용자가 폴더 위치를 옮기거나 후임자에게 인수인계할 때 정확한 경로명이 아니면 앱이 데이터를 못 찾음 → 설정 화면에서 경로를 지정/변경할 수 있는 기능 추가 필요 (미구현)
- 사이드바 메뉴 중 "사례관리", "지역자원", "출석부 관리", "예산 관리", "복무"는 아직 준비중 placeholder 상태
