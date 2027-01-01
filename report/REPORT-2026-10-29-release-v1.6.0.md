# v1.6.0 릴리즈 준비 보고서 (2026-10-29, #363)

## 요청
1차 현장 피드백 수정을 마쳐서 릴리즈로 배포.

## 작업 전 확인
- `develop` 최신(#362 머지까지), 열린 PR 없음
- 예전 릴리즈 방식(v1.5.0, #325/#326) 그대로 따름: 이슈 → `chore/vX-release` 브랜치 → `package.json` 버전만 상향 → PR → 로컬에서 Windows 설치파일 빌드 → `develop` 머지 커밋에 태그 + GitHub 릴리즈(설치파일 첨부)
- 버전: 기능 추가가 많아 v1.5.0 → **v1.6.0**

## 한 일
- `package.json` version `1.5.0` → `1.6.0` (`package-lock.json` 루트 버전은 예전 릴리즈들처럼 그대로 둠, 1.2.1)
- 빌드: `tsc` → `vite build` → `electron-builder --win --x64`
  - 결과: `release/복실이 v1.6.0.exe` (90,694,841 bytes), `.blockmap`, `latest.yml`(version 1.6.0)
- 릴리즈 노트 작성 (v1.5.0 이후 PR #327 ~ #362, 사용자에게 보이는 변경 위주)

## 남은 일
- 릴리즈 PR 머지
- `develop` 머지 커밋에 `v1.6.0` 태그 + GitHub 릴리즈 게시 (설치파일 첨부) — 외부 공개라 사용자 확인 후 진행

## 검토
- `tsc`, `vite build`, `electron-builder` 모두 오류 없음
- 설치파일을 Windows에서 실행해 보지는 않음 (이 PC는 Mac)

## 게시 (PR #364 머지 후)
- 저장소가 비공개(PRIVATE)임을 확인, 사용자 승인 후 게시
- 머지 커밋 `ff280ea`가 빌드한 브랜치(`6fd161f`)와 코드가 같음을 확인 → 미리 빌드한 설치파일 그대로 첨부
- 태그 `v1.6.0` → `ff280ea`, 릴리즈 "복실이 v1.6.0" (Latest)
- 첨부: `v1.6.0.exe` (90,694,841 bytes, 빌드 파일과 크기 일치), `v1.6.0.exe.blockmap`
- https://github.com/HandoA01/school-scheduler/releases/tag/v1.6.0

## 마무리 점검
- 릴리즈 `v1.6.0`이 Latest로 게시된 것과 열린 PR이 없는 것을 확인했고, 이미 끝난 작업이라 다시 실행하지 않음
- 루트에 생긴 빈 파일 `nul`(0 bytes, Windows식 `> nul` 리다이렉트가 Mac에서 파일로 만들어진 것으로 추정)을 삭제함
- TODO·보고서 수정분은 커밋하지 않음 → 예전처럼 다음 기능 브랜치 커밋에 함께 넣음
