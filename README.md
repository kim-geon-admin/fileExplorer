# File Shortcut Manager

파일과 프로그램 바로가기를 워크스페이스별로 정리해 두고 빠르게 다시 실행할 수 있는 Windows용 Tauri 데스크톱 앱입니다. 자주 여는 앱은 최근 사용 영역에 자동 기록되고, 작업별 파일 묶음은 드래그 앤 드롭으로 편하게 관리할 수 있습니다.

![File Shortcut Manager 실행 화면](docs/assets/readme-screenshot.png)

## 주요 기능

- 워크스페이스를 추가하고 이름을 바꿔 작업별 파일 바로가기를 분리합니다.
- 파일을 선택하거나 드래그 앤 드롭해서 워크스페이스에 추가합니다.
- 파일을 더블 클릭하거나 `Enter`로 바로 실행합니다.
- 실행한 파일은 최근 사용 앱 영역에 자동 기록됩니다.
- 워크스페이스와 파일 순서를 드래그로 바꿀 수 있습니다.
- 워크스페이스 폭을 조절해 화면 구성을 바꿀 수 있습니다.
- 파일 우클릭 메뉴에서 Terminal 열기, Explorer 열기, 경로 복사를 실행합니다.
- 앱을 시스템 트레이로 숨길 수 있습니다.
- Windows 설치 파일을 생성해 배포할 수 있습니다.

## 실행 방법

```powershell
npm install
npm run tauri:dev
```

## 테스트

```powershell
npm test
cargo test --manifest-path src-tauri/Cargo.toml
```

## 빌드 및 설치 파일 생성

```powershell
npm run build
npm run tauri:build
```

빌드가 끝나면 Windows 설치 파일이 아래 경로에 생성됩니다.

```text
src-tauri/target/release/bundle/nsis/File Shortcut Manager_0.1.0_x64-setup.exe
```

릴리스 빌드는 Windows GUI 앱으로 생성되어 실행 시 별도의 CMD 창이 함께 열리지 않습니다.
