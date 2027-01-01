# 데이터 저장 위치 정리

앱이 다루는 데이터가 **어디에 저장되는지** 한눈에 보기 위한 참고 문서입니다.
새 기능을 붙일 때 저장 위치를 찾거나, 기존 값을 읽어 쓸 때 참고하세요.

## 저장 방식은 두 가지

| 구분 | 위치 | 무엇이 들어가나 |
|---|---|---|
| **로컬 JSON 파일** | `문서/boksil-data/` | 학생·상담·프로그램 등 실제 업무 데이터 전부 |
| **Firebase Firestore** | `users` / `usernames` 컬렉션 | 계정·승인 상태·프로필 |

로컬 파일 경로는 `electron/main.js`에 `os.homedir()/Documents/boksil-data`로 하드코딩돼 있습니다(예전 바탕화면 경로에 데이터가 있으면 최초 실행 시 자동 이동).
렌더러에서는 반드시 `src/lib/storage.ts`의 `readData<T>(파일명)` / `writeData<T>(파일명, 배열)`로만 접근합니다 (Electron IPC 경유).
파일 이름은 영문·숫자·`_`·`-`로 된 `이름.json`만 받습니다(`electron/main.js`의 `getFilePath`). 첨부파일 열기·읽기는 `attachments/` 안만 허용합니다.

각 레코드는 `userId` 필드로 소유자(교사)를 구분합니다. 한 PC에 여러 교사 데이터가 공존할 수 있어, 읽을 때 보통 아래처럼 거릅니다.

```ts
const mine = all.filter(r => r.userId === uid || r.userId === '');
```

## 로컬 JSON 파일 목록

| 파일 | 내용 | 타입 | 주요 접근 지점 |
|---|---|---|---|
| `students.json` | 학생 기본정보 + 학년별 정보 + 상세 | `Student` / `StudentFormData` | `StudentList`, `StudentDetail` |
| `counseling.json` | 상담일지 | `CounselingRecord` | `CounselingPage`, `AddCounselingModal` |
| `resources.json` | 자원연계 | `ResourceRecord` | `ResourceLinkagePage`, `ResourceModal` |
| `programs.json` | 프로그램 + 참여자 + 출결 + 건별 지출(`expenses`, 네트워크 제외. 월 합계 `monthlyExpenses`는 저장할 때 내역에서 계산) + 추경(`baseBudget` 본예산, `budgetChanges` 회차별 바뀐 뒤 예산 `{round, value}`, `budget`은 마지막 회차까지 반영한 최종 예산) + 복사 원본 `copiedFrom` | `ProgramRecord` | `ProgramManagePage`, `ProgramDetail` |
| `budgetItems.json` | 지출 항목(사용자가 만든 이름) | `BudgetItem` | `ProgramDetail` 예산 탭, `BudgetPage` |
| `schedules.json` | 일정 | `Schedule` | `scheduleStore`, `HomePage` |
| `councils.json` | 협의회 | `CouncilRecord` | `CouncilPage` |
| `reportNotes.json` | 월 실적표 직접 입력 항목 (기간별 자원연계·회의명 추가 내용, 쉼표로 구분) | `ReportNote` | `MonthlyReport` |
| `councilSubCategories.json` | 협의회 세부분류 | — | `CouncilPage` |
| `homeVisit.json` | 가정방문 | `HomeVisitRecord` | `HomeVisitPage`, `HomeVisitDetail` |
| `caseconference.json` | 사례회의 | `CaseConferenceRecord` | `StudentDetail` (사례회의 탭) |
| `processlog.json` | 과정 기록지 | `ProcessLogRecord` | `StudentDetail` (계획·과정기록 탭) |
| `monitoring.json` | 중간점검(모니터링) | `MonitoringRecord` | `StudentDetail` (모니터링 탭) |
| `teacherRoster.json` | **담임교사 명단** (연도·학년·반 → 담임) | `TeacherRosterEntry` | `src/lib/teacherRoster.ts` |
| `staffRoster.json` | **교직원 명단** (연도·직책 → 성함, 교장·교감 등 담임 외) | `StaffEntry` | `src/lib/staffRoster.ts` |
| `welfareServiceItems.json` | 필요 복지서비스 항목 (학생세부·자원연계 서비스 구분 체크 창 공용) | `WelfareServiceItem` | `src/lib/welfareServiceItems.ts` |
| `todos.json` | 달력 할 일 (메모, 형광펜 색, 펜 색, 완료) | `Todo` | `todoStore`, `HomePage` |
| `schoolCalendar.json` | 학사일정 파일을 올려 저장한 일정 (날짜, 행사, 쉬는 날, 학년, 글자 색) | `SchoolCalendarEvent` | `SchoolCalendarModal`, `HomePage` |
| `schoolEventStyles.json` | 학사일정별 형광펜·펜 색 (나이스 일정 포함, '날짜\|행사 이름'으로) | `SchoolEventStyle` | `HomePage`, `SchoolEventStyleModal` |
| `schoolLink.json` | 사용자별 나이스 학교 연결 + 찾은 게시판(가정통신문, 공지사항)의 RSS 주소와 마지막으로 본 글 시각 | `SchoolLink` | `lib/schoolFeed.ts`, `hooks/useSchoolLink.ts` |
| `schoolStats.json` | **연도별 학교 규모** (전교생/남/여) | `SchoolStats` | `src/lib/schoolStats.ts` |
| `officeActivities.json` | 교육청 계정 활동 실적 (날짜 'YYYY.MM.DD', 유형, 활동명, 참여 학교·기관, 횟수) | `OfficeActivity` | `OfficePage`, `lib/officeReport.ts` |
| `officeSettings.json` | 교육청 계정 직접 입력 항목 + 보고 기간 (계정당 1개) | `OfficeSettings` | `OfficePage` |
| `quickLinks.json` | 자료 바로가기의 내 바로가기 (이름, 웹 주소 또는 이 PC의 파일·폴더 경로) | `QuickLink` | `QuickLinksPage` |
| `quickLinkColors.json` | 자료 바로가기 구분 색 (사용자·링크 id → 형광펜 색 키). 공유 링크도 색은 사람마다 이 PC에만 | — | `QuickLinksPage` |
| `officeMonthly.json` | 교육청 월 실적보고서의 작성자·이번 달 주요 성과·건의사항 (계정·달마다 1개) | `OfficeMonthNote` | `OfficeMonthlyReport` |

첨부파일 원본은 `문서/boksil-data/attachments/`에 복사되고, 레코드에는 상대 경로만 저장됩니다.

## 새로 추가된 것 — `schoolStats.json`

연도별 전교생 수·남학생 수·여학생 수입니다. **참고용 값**이며 실적 보고서의 비율 계산에만 씁니다.

```ts
interface SchoolStats {
  id: string; userId: string;
  year: number;    // 학년도
  total: number;   // 전교생 수
  male: number;    // 남학생 수
  female: number;  // 여학생 수
}
```

읽고 쓰는 함수는 `src/lib/schoolStats.ts`에 있습니다.

```ts
const list = await loadSchoolStats(uid);           // 내 값 전부
const cur  = findSchoolStats(list, 2026);          // 해당 연도 (없으면 null)
await upsertSchoolStats(uid, 2026, 500, 260, 240); // 저장 (연도별 하나)
```

**왜 따로 두나** — 지금은 참여율 등의 분모를 `students.json`에 등록된 재학생 수로 잡습니다. 교육복지 대상 학생만 등록하면 분모가 작아져 비율이 실제보다 높게 나옵니다. 학교 전체 규모를 따로 받아두면 명단을 다 넣지 않아도 정확한 비율을 낼 수 있습니다.

값이 없을 수 있으므로, 쓰는 쪽에서는 **없으면 기존처럼 학생 명단 기준으로 계산**하도록 처리해야 합니다.

> 아직 비율 계산에는 연결돼 있지 않습니다. 입력·저장까지만 되어 있고, `ProgramOverview`·`MonthlyReport`의 분모 교체는 후속 작업입니다.

## Firestore

보안 규칙은 레포 맨 위 `firestore.rules`에 있다(콘솔 게시본과 같게 유지). 규칙을 바꾸면 이 파일도 같은 PR에서 고친다.

| 컬렉션 | 문서 | 내용 |
|---|---|---|
| `users` | `{uid}` | 이름·학교·지역·이메일·아이디·`role`·`approved`·`expiresAt`·`onboardedAt`·`lastLoginAt`(마지막 접속, 앱을 켤 때 갱신) |
| `regionResources` | 자동 id | 지역자원 풀 (`src/lib/regionResource.ts`). 같은 시·도+지역만 읽고 올리고 고친다(공동 편집, 지역은 못 바꿈). 완전 삭제는 휴지통에 있거나 빈 줄만, 어드민은 전부 |
| `regionLinks` | 자동 id | 자료 바로가기의 지역 공유 링크 `{ province, region, name, url, ownerUid, ownerName, ownerSchool, createdAt }`. 같은 지역만 읽고, 올린 사람만 고치고 지운다(주소는 http(s)만) |
| `usernames` | `{아이디}` | 아이디 → 이메일 (로그인용). 로그인 전에 읽어야 해 누구나 읽을 수 있어서, 이메일은 본인 비밀번호로 잠가 `{ uid, enc, iv, salt }`로 둔다(`src/lib/idLock.ts`). 예전 문서 `{ email }`은 새 버전으로 로그인할 때 잠금으로 바뀐다. 앱 밖(비밀번호 찾기 메일)에서 비밀번호를 바꾸면 한 번 이메일로 로그인해야 다시 잠긴다 |

`onboardedAt`은 승인 후 첫 접속 온보딩을 마친 시각입니다. 값이 있으면 온보딩을 다시 띄우지 않습니다 (`src/App.tsx`).

## 주의

- 데이터 폴더 경로가 하드코딩돼 있어, 바탕화면이 iCloud로 동기화되면 파일 내용이 클라우드로 밀려나 읽기가 실패할 수 있습니다. 이 경우 화면에 안내가 뜹니다.
- `readData`는 파일이 없으면 빈 배열을 돌려줍니다. 새 파일을 추가할 때 미리 만들 필요가 없습니다.
