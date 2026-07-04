# File Shortcut Manager Final Test Cases

작성일: 2026-07-04

## 범위

현재 프로젝트는 Tauri 기반 파일 바로가기 관리 앱이다. 최종 테스트 범위는 워크스페이스 상태 관리, 프레임 UI, 파일 바로가기 UI, 드래그 앤 드롭, 자동 저장, Tauri 명령 경계, 스타일/레이아웃, 프로덕션 빌드, Windows 설치 번들 생성이다.

## 기능별 최종 테스트 케이스

| ID | 기능 | 테스트 케이스 | 기대 결과 | 자동화 커버리지 |
| --- | --- | --- | --- | --- |
| TC-001 | 워크스페이스 초기화 | 저장 데이터가 없거나 잘못된 값일 때 앱을 시작한다. | 최근 사용 프레임만 있는 기본 워크스페이스가 생성되고 선택된다. | `src/domain/workspace.test.ts`, `src/tauriApi.test.ts` |
| TC-002 | 저장 데이터 보정 | 유효한 저장 데이터, 레거시 최근 프레임명, 잘못된 프레임/아이템을 불러온다. | 유효 데이터는 보존되고 최근 프레임명은 표준화되며 깨진 데이터는 안전하게 제외된다. | `src/domain/workspace.test.ts` |
| TC-003 | 워크스페이스 추가 | 툴바에서 워크스페이스 추가를 누르고 이름을 입력한다. | 브라우저 기본 prompt 없이 인앱 다이얼로그가 열리고 새 워크스페이스가 선택된다. | `src/App.test.tsx`, `src/domain/workspace.test.ts` |
| TC-004 | 워크스페이스 이름 변경 | 워크스페이스 제목을 더블 클릭하고 이름을 수정한다. | 빈 이름은 무시되고 유효한 이름만 반영된다. 최근 사용 프레임은 이름 변경되지 않는다. | `src/App.test.tsx`, `src/domain/workspace.test.ts` |
| TC-005 | 워크스페이스 삭제 | 선택된 작업 워크스페이스를 삭제한다. | 인앱 확인 다이얼로그가 표시되고 확인 시 작업 워크스페이스만 삭제된다. 최근 사용 프레임은 삭제되지 않는다. | `src/App.test.tsx`, `src/domain/workspace.test.ts` |
| TC-006 | 워크스페이스 순서 변경 | 워크스페이스 헤더를 좌우/상하로 드래그하거나 키보드 화살표로 이동한다. | 최근 사용 프레임은 항상 첫 위치를 유지하고 작업 워크스페이스 순서만 바뀐다. 드래그 미리보기와 이동 흔적이 표시된다. | `src/App.test.tsx`, `src/domain/workspace.test.ts` |
| TC-007 | 2행 워크스페이스 레이아웃 | 워크스페이스를 아래 행으로 이동하고 다시 위 행으로 드래그한다. | 행 번호와 렌더 순서가 올바르게 바뀌며 행 수 CSS 변수가 갱신된다. | `src/App.test.tsx`, `src/domain/workspace.test.ts` |
| TC-008 | 프레임 리사이즈 | 인접 프레임의 리사이즈 핸들을 드래그하거나 키보드로 조정한다. | 두 프레임 폭의 합은 유지되고 최소 폭 이하로 줄어들지 않는다. 같은 시각 행의 이웃만 리사이즈된다. | `src/App.test.tsx`, `src/domain/workspace.test.ts`, `src/styles.test.ts` |
| TC-009 | 파일 추가 | 파일 선택 다이얼로그로 여러 파일을 작업 워크스페이스에 추가한다. | 작업 워크스페이스에만 추가되고 대소문자/슬래시 차이 중복 경로는 하나로 처리된다. 선택 실패 시 실패 상태가 표시된다. | `src/App.test.tsx`, `src/domain/workspace.test.ts` |
| TC-010 | 파일 선택/삭제 | 파일을 선택하고 삭제 버튼을 누른다. | 선택된 작업 워크스페이스 파일만 삭제되고 선택 상태가 해제된다. 최근 사용 항목은 삭제 대상이 아니다. | `src/domain/workspace.test.ts` |
| TC-011 | 파일 실행 | 파일을 더블 클릭하거나 선택 후 Enter를 누른다. | Tauri open 명령이 호출되고 최근 사용 프레임에 실행 기록, 실행 시각, 실행 횟수가 반영된다. | `src/App.test.tsx`, `src/domain/workspace.test.ts` |
| TC-012 | 최근 사용 기록 | 같은 파일을 반복 실행하고 30개를 초과해 실행한다. | 같은 경로는 실행 횟수가 증가하며 맨 위로 이동한다. 최근 목록은 30개로 제한된다. | `src/domain/workspace.test.ts` |
| TC-013 | 파일 순서 변경 | 작업 워크스페이스 안에서 파일을 다른 파일 위/아래로 드래그한다. | 파일 순서가 바뀌고 드래그 미리보기 및 이동 흔적이 표시된다. | `src/App.test.tsx`, `src/domain/workspace.test.ts` |
| TC-014 | 파일 워크스페이스 간 이동 | 파일을 다른 작업 워크스페이스 영역으로 드래그한다. | 원본에서 제거되고 대상 워크스페이스에 추가/선택된다. 대상에 같은 경로가 있으면 중복 추가되지 않는다. | `src/App.test.tsx`, `src/domain/workspace.test.ts` |
| TC-015 | 긴 파일 목록 스크롤 | 파일 드래그 중 프레임 본문 위/아래 가장자리로 포인터를 이동한다. | 프레임 본문이 자동 스크롤된다. | `src/App.test.tsx`, `src/styles.test.ts` |
| TC-016 | 파일 컨텍스트 메뉴 | 파일 우클릭 후 Terminal, Explorer, Copy Path를 선택한다. | 선택 파일 기준으로 각 Tauri 명령 또는 클립보드 복사가 실행되고 메뉴가 닫힌다. | `src/App.test.tsx` |
| TC-017 | 클립보드 단축키 | 파일 선택 후 Ctrl+C를 누른다. | 선택 파일의 표시 이름이 클립보드에 복사된다. 입력 필드 포커스 중에는 단축키가 무시된다. | `src/App.test.tsx` |
| TC-018 | 파일 아이콘 | 문서, 이미지, 실행 파일, 압축 파일, 텍스트 계열 파일을 표시한다. | 매핑된 확장자는 Windows/Microsoft 아이콘 이미지를 사용하고 미매핑 확장자는 색상 마커를 유지한다. | `src/components/FileRow.test.tsx` |
| TC-019 | 툴바/트레이 | 툴바 브랜드 이미지와 Tray 버튼을 확인하고 Tray를 누른다. | 대표 이미지가 표시되고 Tray 버튼은 아이콘과 함께 Tauri tray 명령을 호출한다. | `src/components/Toolbar.test.tsx`, `src/App.test.tsx` |
| TC-020 | 자동 저장 | 저장 중 상태에서 워크스페이스 변경이 연속으로 발생한다. | 저장 요청은 직렬화되고 진행 중 저장 이후 최신 값만 다시 저장된다. | `src/hooks/useAutoSave.test.tsx` |
| TC-021 | Tauri 설정 파일 | 설정 파일 저장, 로드, 손상 JSON, 백업, 임시 쓰기 실패를 처리한다. | pretty JSON으로 저장되고 손상 파일은 백업된다. 저장 실패 시 기존 설정은 보존된다. | `cargo test --manifest-path src-tauri/Cargo.toml` |
| TC-022 | Tauri OS 명령 | 빈 경로, 파일/디렉터리 경로, Terminal/PowerShell/Explorer 명령 인자를 처리한다. | 빈 경로는 오류가 나고 파일은 부모 디렉터리 기준으로 열리며 Windows 명령 인자가 올바르게 구성된다. | `cargo test --manifest-path src-tauri/Cargo.toml` |
| TC-023 | Tauri capability | 메인 윈도우와 dialog/core 권한 설정을 확인한다. | main 윈도우에 필요한 core IPC 및 dialog 권한이 부여되어 있다. | `tests/tauriCapability.test.ts` |
| TC-024 | 레이아웃 스타일 | 프레임/파일 목록이 앱 크기 안에서 표시되고 넘치는 파일 목록을 스크롤한다. | 프레임 슬롯 높이, overflow, 리사이즈 핸들, 컴팩트 파일 행 스타일이 유지된다. | `src/styles.test.ts` |
| TC-025 | 프로덕션 빌드 | TypeScript 컴파일과 Vite 빌드를 실행한다. | 타입 오류 없이 `dist` 산출물이 생성된다. | `npm run build` |
| TC-026 | Windows 앱 번들 | Tauri 릴리스 빌드와 NSIS 번들을 생성한다. | 실행 파일과 Windows 설치 파일이 생성된다. | `npm run tauri:build` |

## 이번 실행 결과

| 명령 | 결과 |
| --- | --- |
| `npm test` | 통과: 8개 테스트 파일, 87개 테스트 |
| `npm run build` | 통과: TypeScript 컴파일 및 Vite 프로덕션 빌드 완료 |
| `cargo test --manifest-path src-tauri/Cargo.toml` | 통과: Rust 테스트 14개, 실패 0개 |
| `npm run tauri:build` | 통과: `src-tauri/target/release/file-shortcut-manager.exe` 및 `src-tauri/target/release/bundle/nsis/File Shortcut Manager_0.1.0_x64-setup.exe` 생성 |

## 남은 수동 확인 권장 항목

자동화 테스트와 빌드는 통과했다. 릴리스 직전에는 실제 Windows 앱에서 다음 항목을 한 번 더 수동 확인하는 것을 권장한다.

- 실제 파일 선택 다이얼로그에서 로컬 파일 여러 개를 추가한다.
- 실제 파일, 폴더, 존재하지 않는 경로를 열었을 때 OS 반응과 상태 메시지를 확인한다.
- 시스템 트레이로 숨김 후 트레이 아이콘 더블 클릭 또는 메뉴로 복귀한다.
- 설치 파일로 설치, 실행, 삭제 흐름을 확인한다.
- 현재 소스/테스트의 일부 한글 문자열이 깨져 보이는 현상을 UI에서 직접 확인한다.
