mod settings;

use tauri::{
    image::Image,
    menu::{Menu, MenuItem},
    tray::{TrayIconBuilder, TrayIconEvent},
    Manager,
};

const RUNTIME_APP_ICON_BYTES: &[u8] = include_bytes!("../icons/128x128.png");

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            apply_window_icon(app)?;
            setup_tray(app)?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            settings::load_settings,
            settings::save_settings,
            settings::open_path,
            settings::open_terminal_at_path,
            settings::open_powershell_at_path,
            settings::open_explorer_at_path,
            settings::send_to_tray
        ])
        .run(tauri::generate_context!())
        .expect("failed to run File Shortcut Manager");
}

fn runtime_app_icon() -> tauri::Result<Image<'static>> {
    Image::from_bytes(RUNTIME_APP_ICON_BYTES)
}

fn apply_window_icon(app: &mut tauri::App) -> tauri::Result<()> {
    if let Some(window) = app.get_webview_window("main") {
        window.set_icon(runtime_app_icon()?)?;
    }

    Ok(())
}

fn setup_tray(app: &mut tauri::App) -> tauri::Result<()> {
    let show = MenuItem::with_id(app, "show", "열기", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "종료", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show, &quit])?;
    let tray = TrayIconBuilder::with_id("main")
        .icon(runtime_app_icon()?)
        .menu(&menu)
        .tooltip("File Shortcut Manager")
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "show" => show_main_window(app),
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if matches!(event, TrayIconEvent::DoubleClick { .. }) {
                show_main_window(tray.app_handle());
            }
        });

    tray.build(app)?;
    Ok(())
}

fn show_main_window(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.set_focus();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn runtime_app_icon_decodes() {
        let icon = runtime_app_icon().expect("runtime app icon should decode");

        assert_eq!(icon.width(), 128);
        assert_eq!(icon.height(), 128);
    }
}
