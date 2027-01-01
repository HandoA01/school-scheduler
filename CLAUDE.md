# 복실이 (boksil)

학교 교육복지사가 학생 관리, 상담, 가정방문, 자원연계, 프로그램, 협의회를 한 앱에서 관리하는 Electron 데스크탑 앱이다.

## 컨벤션
- 이슈를 만들고 `feat/#이슈번호` 브랜치에서 작업한다. 하나의 브랜치에서 이어서 작업할 때는 새 이슈를 만들지 않는다.
- 커밋은 `[태그] 제목 (#이슈번호)` 형식이다. 태그: `feature` `fix` `refactor` `UI` `chore` `docs` `remove` `test` (복수 가능)
- 화면은 `src/components/ui` 공용 부품으로 만들고 모서리 숫자·색 hex를 직접 쓰지 않는다. PR 전에 `npm run check:design`을 돌린다 ([docs/05-design-system.md](docs/05-design-system.md)).
- PR은 `develop`으로 올린다. 이슈와 PR 본문은 "어떤 기능인가요? / 무엇을 구현했나요? / TODOS / 참고할 만한 자료/기타사항" 순서로 쓴다.

## 문서
- [docs/01-folder-architecture.md](docs/01-folder-architecture.md): 폴더 구조와 각 폴더의 역할
- [docs/02-specs.md](docs/02-specs.md): 기술 스택, 데이터 저장 방식, 구현 규칙
- [docs/03-product-plan.md](docs/03-product-plan.md): 제품 목적, 사용자
- [docs/04-feature-overview.md](docs/04-feature-overview.md): 화면과 기능 개요 (메뉴 구조, 준비중 페이지)
- [docs/05-design-system.md](docs/05-design-system.md): 기본/새 디자인(bright) 테마 구조와 색 토큰 규칙
- [docs/todo/simple-mode.md](docs/todo/simple-mode.md): 간결 모드 준비 현황과 규칙
- [docs/todo/redesign-check.md](docs/todo/redesign-check.md): 새 디자인 구조 적용 가능 범위와 레퍼런스에서 빠진 필수 항목
- [docs/todo/redesign-new-data.md](docs/todo/redesign-new-data.md): 레퍼런스 그대로 구현 시 새로 저장해야 하는 데이터 명세
- [docs/DATA_STORAGE.md](docs/DATA_STORAGE.md): 로컬 JSON 파일과 Firestore 컬렉션 목록
