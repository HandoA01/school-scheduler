# 디자인 시스템

## 구조
- 디자인은 두 가지다. **기본**은 지금 화면(의뢰하신 선생님 디자인), **bright**는 새 디자인(다른 선생님들이 준 레퍼런스 기반)이다.
- 데이터와 기능은 하나다. 디자인은 `<html data-theme="bright">` 속성으로 토큰 값만 바꾼다.
- 토큰은 `src/styles/base.css`에 있다. `:root`가 기본값, `:root[data-theme="bright"]`가 새 디자인 값이다.
- bright는 색과 그림자만 덮어쓴다. 카드 모서리는 두 디자인이 같다(#467, 갑자기 바뀌면 어색해서). 글자 크기와 여백은 간결 모드(`data-ui-mode`, [todo/simple-mode.md](todo/simple-mode.md)) 몫이라 두 속성은 함께 쓸 수 있다.
- 설정 화면의 '디자인' 항목(기본 / 컬러)에서 고른다. 선택값은 `store/themeStore.ts`가 localStorage `app-theme`에 저장하고 `<html data-theme>`에 반영한다. 기본값은 `default`(지금 디자인)다.

## 규칙
- **새 화면은 공용 부품으로 만든다.** 아래 부품에 있는 모양은 직접 그리지 않는다. 디자인별 차이는 부품과 토큰 안에서만 바뀌므로, 부품을 쓰면 새 화면도 자동으로 규격을 따른다.
- 화면 코드에 모서리 숫자(`borderRadius: 8`)와 색 hex를 쓰지 않는다. `var(--r-*)`, `var(--radius-card)`, 색 토큰을 쓴다. `npm run check:design`이 develop 대비 새로 추가된 줄에서 이 둘을 찾아 준다 (공용 부품 `src/components/ui`와 `src/styles`는 제외). PR 전에 돌린다. develop으로 가는 PR은 GitHub Actions(`design-check`)가 자동으로 돌려서, 걸리면 PR에 빨간 X가 뜬다(#471). PR 템플릿에도 디자인 체크리스트가 있다.
- 화면 코드에 색 hex를 직접 쓰지 않는다. 토큰을 쓴다.
- 역할 토큰이 있으면 역할 토큰을 쓴다. 상태 배지는 `--tone-*`, 지원 영역 칩은 `--cat-*`, 카드는 `--radius-card`/`--shadow-card`.
- 새 토큰의 기본값은 지금 화면과 같게 둔다. 기본 디자인 화면은 bright 작업 전후로 같아야 한다.
- 레퍼런스에만 있고 앱에 없는 영역(장학금, 문화체험, 사업관리 등)은 토큰을 만들지 않는다.
- `--program`은 덮어쓰지 않는다. 프로그램 화면 말고도 상담 대상 칩, 협의회/자원 모달의 보조 파랑으로 쓰인다. 프로그램 초록은 `--cat-program-*`다.

## 공용 부품 (`src/components/ui`)
| 부품 | 쓰는 곳 |
|---|---|
| `Card` / `CardNote` / `CardFoot` | 아이콘+제목 카드, 카드 안 회색 안내, 카드 맨 아래 오른쪽 버튼 줄 (설정 화면 기준). `cat`을 주면 컬러에서 제목 아이콘이 영역 색 |
| `StatTile` | 영역별 요약 타일 (아이콘+라벨+숫자). 컬러는 영역 파스텔, 기본은 회색 바탕 |
| `SectionCard` | 파란 세로바 제목 섹션 (조건검색 등) |
| `TitleBar` | 제목 앞 파란 세로바 + 제목. 규격은 하나뿐: 바 너비 4 · 높이 18 · 모서리 2, 제목 13px(`--fs-12`) 굵게, 바와 제목 사이 8px. `<TitleBar>제목</TitleBar>`로 쓰고 세로바를 직접 그리지 않는다 (#469에서 27곳 통일, 모달 제목·하위 제목 포함) |
| `PageTitle` | 페이지 제목. 제목 아래 첫 흰 박스까지 간격 16px을 이 부품이 정한다. 페이지에서 첫 박스에 marginTop을 주지 않는다 (#469) |
| `TitleMark` | 제목 앞 표시. 기본 디자인은 `TitleBar`, 컬러 디자인은 아이콘 (협의회 페이지) |
| `FieldRow` / `fieldInput` | 왼쪽 라벨 + 오른쪽 입력 한 줄 / 입력·선택칸 모양 |
| `Select` | 드롭다운. 기본 `<select>`는 쓰지 않는다(펼친 목록이 작아서, #509. 예외: 글 편집기 도구줄은 글자 선택 유지 때문에 기본 select). 닫힌 칸 모양은 `variant`로만 고른다: `box`(흰 입력칸, 기본) · `sm`(좁은 줄용 작은 칸) · `pill`(연파랑 알약). 쓰는 곳 `style`에는 너비·여백 같은 배치만 주고, 모양을 바꿀 땐 `Select.tsx`의 `VARIANTS`만 고친다. 상태에 따라 색이 바뀌는 배지형(학생 역할·재학 상태)만 색을 덮어쓴다. 펼친 항목 높이 약 36px |
| `Tabs` | 페이지 안 박스형 큰 탭 |
| `Table` / `Th` / `Td` / `Tr` / `EmptyRow` / `Pager` | 목록 표 (컬러 학생현황 표 기준, #507): 머리칸 11px(`--fs-10`) 굵게·회색 바탕, 칸 12px(`--fs-11`), 가로줄만, 가운데 정렬. `Tr`은 `onClick`이면 손가락 커서, `selected`면 연한 바탕. 칸 모양은 `style`로 덮어쓴다 |
| `Badge` | 상태 배지 `tone`(success·info·neutral·warning·danger) 또는 지원 영역 배지 `cat` |
| `ToggleSwitch` | 켜고 끄기. `showState`면 옆에 '사용 / 사용 안 함' |
| `ActionButton` | 버튼 (primary·secondary·danger·warning) |
| `Modal` / `ConfirmDialog` | 팝업 |

두 디자인의 분위기 차이(#467에서 정함): 기본은 지금 화면 그대로 두고, 컬러는 영역별 파스텔 색(`--cat-*`)과 색 배지로 말랑한 느낌을 낸다. 모서리는 두 디자인이 같다. 이모지 아이콘은 보류.
부품에 영역 색을 넣을 때는 `var(--cat-x-bg, 기본 대체값)` 꼴로 써서 기본 디자인 모양이 바뀌지 않게 한다.

부품에 없는 모양이 필요하면 화면에 직접 그리지 말고 부품을 먼저 만든다.

## 토큰

### 사이드바
`--sidebar-bg` `--sidebar-border` `--sidebar-brand`(학교명) `--sidebar-fg` `--sidebar-fg-faint` `--sidebar-fg-hover` `--sidebar-hover` `--sidebar-active-bg/fg`(1단 메뉴) `--sidebar-sub-active-bg/fg`(2단 메뉴) `--sidebar-link`(최근 방문) `--sidebar-danger-hover`(로그아웃).
기본은 흰 사이드바, bright는 네이비(`#2f4a70`)다. 레퍼런스 값 `#1c3050`이 너무 진하다는 피드백으로 밝혔다(#366). `sidebar.css`가 이 토큰만 쓴다.

### 카드와 표
| 토큰 | 기본 | bright |
|---|---|---|
| `--radius-card` | 정의 안 함 | 정의 안 함 (두 디자인 같음, #467) |
| `--shadow-card` | 정의 안 함 | `0 1px 3px` 옅은 그림자 |
| `--row-selected` | `--primary-tint` | `#e6f2fe` |

카드는 지금 화면에서 모서리가 10/12/14px로 제각각이라, 카드 토큰은 기본에서 정의하지 않는다. 카드를 만들 때는 원래 값을 대체값으로 둔다.
```tsx
borderRadius: 'var(--radius-card, 10px)', boxShadow: 'var(--shadow-card, none)'
```
기본 디자인은 대체값(원래 모양)으로, bright는 토큰 값으로 그려진다. 표 머리줄은 `--surface-th`를 쓰면 bright에서 자동으로 바뀐다.

### 상태 톤
상태마다 색을 만들지 않고 톤 5개에 연결한다. 새 상태가 생겨도 토큰은 늘리지 않는다. 각 톤은 `-bg`와 `-fg` 한 쌍이다.

카드처럼 기본에서는 정의하지 않고 bright에서만 정의한다. 지금 화면은 같은 톤이라도 자리마다 색이 조금씩 달라서, 원래 색을 대체값으로 둔다: `bg: 'var(--tone-success-bg, #dcfce7)'`.

| 톤 | 쓰는 상태 |
|---|---|
| `--tone-success-*` | 진행중, 선정, 졸업 |
| `--tone-info-*` | 계획중, 심사중 |
| `--tone-neutral-*` | 종료, 전학, 해당없음 |
| `--tone-warning-*` | 유예 |
| `--tone-danger-*` | 탈락, 오류 |

재학은 톤이 아니라 `--primary` 진한 배지다(기본 상태라 가장 눈에 띄게).

### 지원 영역 카테고리
`--cat-{영역}-bg/fg`.

| 토큰 | 영역 | 색 |
|---|---|---|
| `--cat-counsel-*` | 상담 | 파랑 |
| `--cat-program-*` | 프로그램 | 초록 |
| `--cat-resource-*` | 자원연계 | 주황 |
| `--cat-homevisit-*` | 가정방문 | 분홍 |
| `--cat-caseconf-*` | 사례회의(사례관리 포함) | 보라 |
| `--cat-council-*` | 협의회 | 청록 |

이 토큰도 bright에서만 정의하고, 쓰는 자리에 원래 색을 대체값으로 둔다.

적용된 곳(#332): 프로그램 구분(프로그램→program, 사례관리→caseconf, 네트워크→council, 운영지원→neutral 톤), 메인화면 달력 일정(상담→counsel, 협의회→council, 후원물품→resource).
상태 톤 적용: 재학상태(전학/유예/졸업), 자원 연계여부(심사중/선정/탈락), 어드민 배지.
구분용 색(상담 대상, 협의회 대분류, 자원 카테고리, 관리유형, 사례회의 종류)은 토큰을 쓰지 않는다.

## bright 값의 출처
- 선생님이 준 레퍼런스 이미지 17장의 픽셀을 샘플링해 정했다(네이비 사이드바, 주 파랑 `#1c68d4`, 배경 `#f0f4fc`, 테두리 `#e6edf6` 등).
- 레퍼런스끼리 다른 부분은 다음으로 정했다: 프로그램은 초록, 카드 모서리 8px, 사이드바 네이비, 사례관리는 사례회의와 같은 보라.

## 컬러 디자인 전용 구조
- 배치가 달라지는 부분은 `src/components/bright/`에 별도 컴포넌트로 두고, bright일 때만 그린다. 기본 디자인 코드는 건드리지 않는다.
- `TopHeader.tsx`: 상단 헤더(로고, 오늘 날짜, 학교명, 사용자, 설정 버튼). `App.tsx`가 bright일 때 `.app-shell`로 감싸 사이드바 위에 둔다. 사이드바 상단 학교명은 bright에서 숨긴다(`layout.css`).
- `PageTitleBright.tsx`: 경로를 위에, 큰 제목 옆에 한 줄 설명. `ui/PageTitle`이 bright일 때 이걸 그린다. 페이지 설명은 이 파일의 `DESCRIPTIONS`에 제목별로 모은다.
- 페이지 단위로 배치가 다른 화면은 `src/pages/bright/`에 `○○Bright.tsx`로 만들고 `pages/bright/index.tsx`의 `BRIGHT_PAGES`에 메뉴 id로 등록한다. `App.tsx`는 bright이고 등록된 메뉴면 그 화면을, 아니면 기존 페이지를 그린다. 기존 페이지 파일은 수정하지 않는다.
  - 데이터는 `readData`로 읽는다. 저장이 필요하면 기존 화면(예: `StudentDetail`)을 그대로 띄워 거기서 저장한다.
  - 엑셀·열 설정처럼 기존 화면에만 있는 기능은 기존 페이지 컴포넌트를 탭 안에서 그대로 렌더링해 쓴다.
  - 등록된 화면: 학생정보(`students`, `students-info` → `StudentListBright`, #338)
- 구조 변경 가능 범위와 주의점은 [todo/redesign-check.md](todo/redesign-check.md).

## 남은 일
- 여러 줄로 나뉜 카드 스타일에 `--radius-card`, `--shadow-card` 적용 (한 줄 카드와 `SectionCard`, 메인화면 카드는 #330에서 적용)
