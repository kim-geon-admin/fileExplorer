# File Shortcut Manager

Lightweight Tauri desktop app for organizing file shortcuts in resizable frames.

## Development

```powershell
npm install
npm run tauri:dev
```

## Verification

```powershell
npm test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
npm run tauri:build
```

The Windows installer is produced by Tauri under `src-tauri/target/release/bundle/nsis`.
