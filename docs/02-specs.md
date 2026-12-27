# 스펙

## 기술 스택
- Electron 45 (Node 24), React 18, TypeScript(strict), Vite 4
- 상태: Zustand(일정, 이동 차단), 나머지는 React local state
- 인증/계정: Firebase Auth, Firestore
- 스타일: 인라인 style, `src/styles/*.css`의 CSS 변수. 아이콘은 lucide-react
- 기타: xlsx 0.20.3(SheetJS 공식 배포본 cdn.sheetjs.com — npm판은 취약점이 고쳐지지 않음. 엑셀 가져오기, 학사일정 파일의 zip/OLE 읽기에도 씀), mammoth(학사일정 워드 파일), pdfjs-dist 3.x(학사일정 PDF. 4.x는 Electron 25의 Chromium에서 안 돎), tesseract.js 5(사진·스캔 PDF 글자 인식. 처음 한 번 인식 자료를 CDN에서 내려받음). 모두 PC 안에서 처리하고 비용이 없다
- 빌드: `npm run build`(tsc → vite build → electron-builder), Windows NSIS 인스톨러(x64 고정, 파일 이름 `boksil-setup-버전.exe` — 한글·띄어쓰기는 GitHub 업로드 때 바뀌어 업데이트 주소가 깨짐)
- 배포: `package.json` 버전을 올려 main에 머지하면 `.github/workflows/release.yml`이 그 버전 Release(`v버전` 태그, 설치 파일·`latest.yml`)를 만든다. 이미 있는 버전이면 건너뜀. 빌드용 `.env` 값은 레포 Settings > Secrets and variables > Actions의 Repository secrets(이름은 `.env`와 같음)
- 자동 업데이트: 설치된 앱이 켜질 때 `electron-updater`로 GitHub Releases를 확인해 뒤에서 내려받고, 다 받으면 지금 다시 시작할지 묻는다(나중에 → 끌 때 설치). 개발 모드에서는 확인하지 않음
- 개발 실행: `npm run dev`

## 데이터 저장
- 업무 데이터는 로컬 JSON 파일이다: `문서\boksil-data\`. 첨부파일은 `attachments\` 하위에 복사한다.
- Firestore에는 계정/승인(`users`, `usernames`)과 인수인계(`handovers`)와 지역 자원(`src/lib/regionResource.ts`)을 둔다.
- 파일 목록과 타입은 [DATA_STORAGE.md](DATA_STORAGE.md)를 본다.
- 백업은 설정에서 고른 폴더로 데이터 폴더를 복사한다(Electron `backupData`).
- 레코드에는 `userId`가 있어 한 PC에서 여러 교사 데이터가 공존한다.

## 구현 규칙
- 데이터는 `src/lib/storage.ts`의 `readData`/`writeData`로만 읽고 쓴다. `electron/main.js`에서 `writeFileSync`로 직접 쓰지 않는다.
- 쓰기는 `main.js`에서 임시 파일에 쓴 뒤 rename으로 교체하고(원자적), 잠김 시 재시도하며, 같은 파일의 쓰기는 직렬화한다. 이 경로를 우회하지 않는다.
- 새 데이터 타입은 `src/types/index.ts` 또는 `src/constants/`에 추가한다.
- 버튼은 `components/ui/ActionButton`을 쓴다.
- 공용 부품의 글자 크기, 여백, 모서리, 색상은 `base.css`의 CSS 변수로 쓴다(`--fs-N`, `--sp-N`, `--r-N`). 변수 이름의 N은 크기 단계 이름일 뿐 px 값과 같지 않다(글자 크기를 +1px 키우면서 `--fs-9`는 10px이 되었다). 실제 값은 `base.css`에서 확인한다.
- 색은 hex 대신 CSS 변수로 쓴다. 상태 배지, 영역 칩, 사이드바, 카드처럼 역할 토큰이 있으면 그것을 쓴다([05-design-system.md](05-design-system.md)).
- 화면 배율은 Electron 네이티브 줌이다(`hooks/useZoomControl.ts`). 선택지는 80~150%이고 기본값은 110%(`DEFAULT_ZOOM`)다. 설정에서 고른 값은 localStorage에 저장하며, 이미 저장값이 있는 PC는 그 값을 유지한다.
- 창 기본 크기 1920x1080, 최소 900x600.
