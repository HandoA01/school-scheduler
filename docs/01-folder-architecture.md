# 폴더 구조

```
electron/        Electron 메인 프로세스 (main.js, preload.js)
src/
├── App.tsx            로그인 분기, 사이드바, 페이지 전환
├── AuthPage.tsx       로그인/가입 화면
├── firebase.ts        Firebase 초기화 (Auth, Firestore)
├── pages/             화면 단위
├── components/        화면에서 쓰는 부품
├── hooks/             공용 훅
├── lib/               로직/데이터 접근 함수
├── constants/         선택지, 컬럼 정의 등 상수
├── store/             Zustand 스토어
├── types/             공통 타입 (index.ts)
└── styles/            CSS 파일과 CSS 변수
docs/            문서
```

## electron/
- `main.js`: 창 생성, 로컬 데이터 디렉터리(`문서\boksil-data`) 관리, IPC 핸들러 등록. 데이터 읽기/쓰기, 첨부파일, 화면 배율, 자동 실행, PDF 저장, 백업/복원이 여기 있다.
- `preload.js`: 렌더러에 노출하는 IPC 함수 목록.

## src/pages/
- 최상위 파일이 메뉴 하나에 해당한다: Home, StudentList, StudentDetail, Counseling, HomeVisit, ResourceLinkage, Council, ProgramManage, RegionResource, WelfareServiceStatus, Settings, Admin.
- 큰 화면은 같은 이름의 하위 폴더로 쪼갠다: `studentDetail/`(영역별 섹션), `programDetail/`, `councilPage/`, `admin/`.
- 라우터를 쓰지 않는다. `App.tsx`의 `activePage` 상태와 switch로 전환한다.

## src/components/
- `ui/`: 어디서나 쓰는 공용 부품. Modal, ActionButton, ToggleSwitch, LabelBox, SectionCard, PageTitle, ConfirmDialog, RemoveButton, CalendarPicker, RangePicker, TimeRangePicker.
- `student/`, `resource/`, `regionResource/`, `search/`: 해당 기능 전용 부품. `student/homevisit/`는 가정방문 서식 섹션.
- `program/`, `report/`, `home/`, `teacher/`: 각각 프로그램 모달, 월간/연간 실적 보고, 홈의 일정 패널, 담임교사 명단 편집기.
- 폴더 없이 최상위에 남은 것: Sidebar, Calendar, OnboardingModal, RegionSelect.

## src/lib/
- `storage.ts`: 로컬 JSON 읽기/쓰기와 Electron IPC 호출의 렌더러 쪽 진입점.
- 나머지는 기능별 로직이다: 통계(`studentStats`, `resourceStats`, `schoolStats`), 정렬/정규화(`sortOrder`, `normalize`), 엑셀 가져오기(`importStudentExcel`), 인쇄(`print`), 인수인계(`handover`), 담임교사 명단(`teacherRoster`) 등.

## src/store/
- `scheduleStore.ts`: 일정. `navGuardStore.ts`: 저장하지 않은 편집이 있을 때 페이지 이동 차단.
- `uiModeStore.ts`: 상세/간결 모드 값. 자세한 내용은 [todo/simple-mode.md](todo/simple-mode.md).
- `themeStore.ts`: 기본/컬러 디자인 값. 자세한 내용은 [05-design-system.md](05-design-system.md).

## src/styles/
- `base.css`: 리셋과 `:root` CSS 변수(색상, 글자 크기, 여백, 모서리). `app.css`가 나머지 CSS를 import한다.
