use serde_json::Value;
use std::fs;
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
    fs::write(path, text).map_err(|error| format!("Failed to write settings: {error}"))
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
