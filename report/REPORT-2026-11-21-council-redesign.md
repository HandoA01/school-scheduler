# REPORT-2026-11-21 — 협의회 페이지 UI 리디자인 (#387)

## 작업 요약

협의회 페이지(CouncilPage)의 디자인을 레퍼런스 이미지에 맞게 개편했습니다.

## 폰트 변경

| Before | After |
|--------|-------|
| Noto Sans KR (Google CDN) 최우선 | Malgun Gothic (Windows 내장) 최우선 |

- `base.css --font` 변수: `'Malgun Gothic', '맑은 고딕'`를 첫 번째 후보로 추가
- Windows Vista 이상 기본 탑재, 저작권 사용 제한 없음
- Mac 개발 환경에서는 'Apple SD Gothic Neo' → 'Noto Sans KR' 순으로 fallback

## 변경된 파일

| 파일 | 변경 내용 |
|------|-----------|
| `src/styles/base.css` | `--font` 변수에 Malgun Gothic 최우선 추가 |
| `src/pages/councilPage/NetworkStatusCard.tsx` | 아이콘+헤더+부제, 인원수·실적수 열 추가, 검색 섹션 제거 |
| `src/pages/CouncilPage.tsx` | 탭 필터·연도 필터·텍스트 검색·페이지네이션, 필터 상태 관리 |
| `src/pages/councilPage/CouncilFormCard.tsx` | 브레드크럼, 초기화/저장/삭제 버튼, 기본정보·회의내용·첨부파일 섹션 헤더 |
| `src/pages/councilPage/CouncilParticipantsPanel.tsx` | 저장/삭제 버튼 폼으로 이동, 아이콘 헤더 추가 |

## 주요 UI 변경

### NetworkStatusCard
- BarChart3 아이콘 + "사업 연도별 회의 통계" 헤더
- 통계 테이블에 **인원수** (참여 학생+성인 합계)·**실적수** (해당 월 기록 수) 열 추가
- 기존 "네트워크 검색" 섹션 제거 → 목록 카드의 필터로 대체

### 회의 목록 카드
- **탭 필터**: 전체 / 교내협의회 / 교외협의회 / 공동사업
- **연도 필터** 드롭다운 (기록에서 사용된 연도 자동 추출)
- **텍스트 검색**: 회의명(주제)·소분류 대상
- **페이지네이션**: PAGE_SIZE=10, 최대 5개 페이지 버튼
- 번호 역순 표시 (최신 = 가장 큰 번호)

### 회의록 입력 폼
- 브레드크럼: 홈 > 협의회 > 회의록 입력
- 액션 버튼: **초기화** (blankCouncil로 리셋) / **저장** / **삭제** (기존 기록일 때만)
- 기본정보 섹션: 회의일자·회의구분·회의장소·참석자를 2열 그리드로 배치
  - `participants: string` 필드 UI에 복원 (참석자 텍스트 메모)
- 회의내용·첨부파일 섹션 헤더 아이콘 추가

## DB 변경 없음

기존 CouncilRecord 구조 그대로 유지. `participants: string` 필드는 이미 존재했으나 폼 UI에서 누락되어 있었던 것을 복원한 것.
