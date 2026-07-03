use serde_json::Value;
use std::fs;
use std::fs::OpenOptions;
use std::io::Write;
use std::path::{Path, PathBuf};
use tauri::Manager;

const SETTINGS_FILE: &str = "settings.json";

#[tauri::command]
pub fn load_settings(app: tauri::AppHandle) -> Result<Option<Value>, String> {
    let path = settings_path(&app)?;
    load_settings_from_path(&path)
}

#[tauri::command]
pub fn save_settings(app: tauri::AppHandle, settings: Value) -> Result<(), String> {
    let path = settings_path(&app)?;
    save_settings_to_path(&path, &settings)
}

#[tauri::command]
pub fn open_path(path: String) -> Result<(), String> {
    let path = path.trim();
    if path.is_empty() {
        return Err("Path is empty.".to_string());
    }

    open::that_detached(path).map_err(|error| format!("Failed to open path: {error}"))
}

fn load_settings_from_path(path: &Path) -> Result<Option<Value>, String> {
    if !path.exists() {
        return Ok(None);
    }

    let text =
        fs::read_to_string(&path).map_err(|error| format!("Failed to read settings: {error}"))?;
    match serde_json::from_str::<Value>(&text) {
        Ok(value) => Ok(Some(value)),
        Err(error) => {
            let backup = backup_path_for(path);
            fs::copy(&path, &backup).map_err(|copy_error| {
                format!("Settings are corrupt ({error}) and backup failed: {copy_error}")
            })?;
            Ok(None)
        }
    }
}

fn save_settings_to_path(path: &Path, settings: &Value) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|error| format!("Failed to create settings directory: {error}"))?;
    }

    let text = serde_json::to_string_pretty(&settings)
        .map_err(|error| format!("Failed to serialize settings: {error}"))?;
    let temp_path = temp_path_for(path);
    write_temp_settings(&temp_path, text.as_bytes())?;
    if let Err(error) = backup_existing_settings(path) {
        let _ = fs::remove_file(&temp_path);
        return Err(error);
    }

    replace_settings_file(&temp_path, path).map_err(|error| {
        let _ = fs::remove_file(&temp_path);
        error
    })
}

fn write_temp_settings(path: &Path, bytes: &[u8]) -> Result<(), String> {
    let mut file = OpenOptions::new()
        .create(true)
        .truncate(true)
        .write(true)
        .open(path)
        .map_err(|error| format!("Failed to open temporary settings file: {error}"))?;
    file.write_all(bytes)
        .map_err(|error| format!("Failed to write temporary settings file: {error}"))?;
    file.sync_all()
        .map_err(|error| format!("Failed to flush temporary settings file: {error}"))
}

fn backup_existing_settings(path: &Path) -> Result<(), String> {
    if !path.exists() {
        return Ok(());
    }

    let backup = pre_save_backup_path_for(path);
    if backup.exists() {
        return Ok(());
    }

    fs::copy(path, &backup).map_err(|error| format!("Failed to back up settings: {error}"))?;
    Ok(())
}

fn pre_save_backup_path_for(path: &Path) -> PathBuf {
    let mut backup = path.as_os_str().to_os_string();
    backup.push(".pre-save.bak");
    PathBuf::from(backup)
}

fn temp_path_for(path: &Path) -> PathBuf {
    let mut temp = path.as_os_str().to_os_string();
    temp.push(".tmp");
    PathBuf::from(temp)
}

#[cfg(windows)]
fn replace_settings_file(temp_path: &Path, path: &Path) -> Result<(), String> {
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::Storage::FileSystem::{
        MoveFileExW, MOVEFILE_REPLACE_EXISTING, MOVEFILE_WRITE_THROUGH,
    };

    let temp_wide: Vec<u16> = temp_path.as_os_str().encode_wide().chain([0]).collect();
    let path_wide: Vec<u16> = path.as_os_str().encode_wide().chain([0]).collect();
    let result = unsafe {
        MoveFileExW(
            temp_wide.as_ptr(),
            path_wide.as_ptr(),
            MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH,
        )
    };

    if result == 0 {
        return Err(format!(
            "Failed to replace settings file: {}",
            std::io::Error::last_os_error()
        ));
    }

    Ok(())
}

#[cfg(not(windows))]
fn replace_settings_file(temp_path: &Path, path: &Path) -> Result<(), String> {
    fs::rename(temp_path, path).map_err(|error| format!("Failed to replace settings file: {error}"))
}

fn backup_path_for(path: &Path) -> PathBuf {
    let backup = backup_candidate(path, None);
    if !backup.exists() {
        return backup;
    }

    for index in 1.. {
        let candidate = backup_candidate(path, Some(index));
        if !candidate.exists() {
            return candidate;
        }
    }

    unreachable!("unbounded backup suffix loop should always return")
}

fn backup_candidate(path: &Path, index: Option<usize>) -> PathBuf {
    let mut backup = path.as_os_str().to_os_string();
    backup.push(".bak");
    if let Some(index) = index {
        backup.push(format!(".{index}"));
    }
    PathBuf::from(backup)
}

fn settings_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let base = app
        .path()
        .app_local_data_dir()
        .map_err(|error| format!("Failed to resolve app data directory: {error}"))?;
    Ok(base.join(SETTINGS_FILE))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use std::path::{Path, PathBuf};
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn settings_filename_is_stable() {
        let path = Path::new(SETTINGS_FILE);
        assert_eq!(
            path.file_name().and_then(|name| name.to_str()),
            Some("settings.json")
        );
    }

    #[test]
    fn missing_settings_file_returns_none() {
        let dir = temp_settings_dir("missing");
        let path = dir.join(SETTINGS_FILE);

        let result = load_settings_from_path(&path).expect("missing file should not error");

        assert_eq!(result, None);
        remove_temp_dir(dir);
    }

    #[test]
    fn save_creates_parent_directory_and_writes_pretty_json_that_loads() {
        let dir = temp_settings_dir("save");
        let path = dir.join("nested").join(SETTINGS_FILE);
        let settings = json!({
            "shortcuts": [
                {
                    "name": "Downloads",
                    "path": "C:\\Users\\kg\\Downloads"
                }
            ]
        });

        save_settings_to_path(&path, &settings).expect("settings should save");

        let text = fs::read_to_string(&path).expect("settings file should exist");
        assert!(text.contains("\n  \"shortcuts\": ["));
        assert_eq!(
            load_settings_from_path(&path).expect("saved settings should load"),
            Some(settings)
        );
        remove_temp_dir(dir);
    }

    #[test]
    fn save_keeps_existing_settings_when_temporary_write_fails() {
        let dir = temp_settings_dir("temp-write-fails");
        let path = dir.join(SETTINGS_FILE);
        let temp_path = temp_path_for(&path);
        fs::create_dir_all(&dir).expect("temp dir should be created");
        fs::write(&path, r#"{"old":true}"#).expect("old settings should be written");
        fs::create_dir(&temp_path).expect("temporary path should be blocked by a directory");

        let result = save_settings_to_path(&path, &json!({ "new": true }));

        assert!(result.is_err());
        assert_eq!(
            fs::read_to_string(&path).expect("old settings should remain"),
            r#"{"old":true}"#
        );
        remove_temp_dir(dir);
    }

    #[test]
    fn save_creates_one_pre_save_backup_without_overwriting_it() {
        let dir = temp_settings_dir("pre-save-backup");
        let path = dir.join(SETTINGS_FILE);
        let backup = pre_save_backup_path_for(&path);
        let next_settings = json!({ "new": true });
        let final_settings = json!({ "final": true });
        fs::create_dir_all(&dir).expect("temp dir should be created");
        fs::write(&path, r#"{"old":true}"#).expect("old settings should be written");

        save_settings_to_path(&path, &next_settings).expect("settings should save");
        save_settings_to_path(&path, &final_settings).expect("settings should save again");

        assert_eq!(
            load_settings_from_path(&path).expect("new settings should load"),
            Some(final_settings)
        );
        assert_eq!(
            fs::read_to_string(&backup).expect("pre-save backup should be created"),
            r#"{"old":true}"#
        );
        remove_temp_dir(dir);
    }

    #[test]
    fn corrupt_json_returns_none_and_uses_non_overwriting_backup() {
        let dir = temp_settings_dir("corrupt");
        let path = dir.join(SETTINGS_FILE);
        let first_backup = PathBuf::from(format!("{}.bak", path.display()));
        let second_backup = PathBuf::from(format!("{}.bak.1", path.display()));
        fs::create_dir_all(&dir).expect("temp dir should be created");
        fs::write(&path, "{ not json").expect("corrupt settings should be written");
        fs::write(&first_backup, "existing backup").expect("existing backup should be written");

        let result = load_settings_from_path(&path).expect("corrupt settings should not error");

        assert_eq!(result, None);
        assert_eq!(
            fs::read_to_string(&first_backup).expect("first backup should remain"),
            "existing backup"
        );
        assert_eq!(
            fs::read_to_string(&second_backup).expect("second backup should be created"),
            "{ not json"
        );
        remove_temp_dir(dir);
    }

    fn temp_settings_dir(label: &str) -> PathBuf {
        let unique = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("system clock should be after unix epoch")
            .as_nanos();
        std::env::temp_dir().join(format!(
            "file-shortcut-manager-settings-{label}-{}-{unique}",
            std::process::id()
        ))
    }

    fn remove_temp_dir(path: PathBuf) {
        if let Err(error) = fs::remove_dir_all(&path) {
            if path.exists() {
                panic!("failed to remove temp dir {}: {error}", path.display());
            }
        }
    }
}
