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
