use serde_json::Value;
use std::fs;
use std::path::PathBuf;
use tauri::Manager;

const SETTINGS_FILE: &str = "settings.json";

#[tauri::command]
pub fn load_settings(app: tauri::AppHandle) -> Result<Option<Value>, String> {
    let path = settings_path(&app)?;
    if !path.exists() {
        return Ok(None);
    }

    let text =
        fs::read_to_string(&path).map_err(|error| format!("Failed to read settings: {error}"))?;
    match serde_json::from_str::<Value>(&text) {
        Ok(value) => Ok(Some(value)),
        Err(error) => {
            let backup = path.with_extension("json.bak");
            fs::copy(&path, &backup).map_err(|copy_error| {
                format!("Settings are corrupt ({error}) and backup failed: {copy_error}")
            })?;
            Ok(None)
        }
    }
}

#[tauri::command]
pub fn save_settings(app: tauri::AppHandle, settings: Value) -> Result<(), String> {
    let path = settings_path(&app)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|error| format!("Failed to create settings directory: {error}"))?;
    }

    let text = serde_json::to_string_pretty(&settings)
        .map_err(|error| format!("Failed to serialize settings: {error}"))?;
    fs::write(path, text).map_err(|error| format!("Failed to write settings: {error}"))
}

#[tauri::command]
pub fn open_path(path: String) -> Result<(), String> {
    if path.trim().is_empty() {
        return Err("Path is empty.".to_string());
    }

    open::that_detached(path).map_err(|error| format!("Failed to open path: {error}"))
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
    use std::path::Path;

    #[test]
    fn settings_filename_is_stable() {
        let path = Path::new(SETTINGS_FILE);
        assert_eq!(
            path.file_name().and_then(|name| name.to_str()),
            Some("settings.json")
        );
    }
}
