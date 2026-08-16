use crate::models::{AppSettings, CommandError};
use std::fs;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

fn settings_path(app: &AppHandle) -> Result<PathBuf, CommandError> {
    let dir = app.path().app_data_dir().map_err(|err| CommandError {
        title: "Could not read application data".into(),
        message: "Tomorrow Flow could not access its application data directory.".into(),
        raw: err.to_string(),
    })?;
    if !dir.exists() {
        fs::create_dir_all(&dir).map_err(|err| CommandError {
            title: "Could not create application data".into(),
            message: "Tomorrow Flow could not create its application data directory.".into(),
            raw: err.to_string(),
        })?;
    }
    Ok(dir.join("settings.json"))
}

pub fn load(app: &AppHandle) -> Result<AppSettings, CommandError> {
    let path = settings_path(app)?;
    if !path.exists() {
        return Ok(AppSettings::default());
    }
    let data = fs::read_to_string(&path).unwrap_or_default();
    Ok(serde_json::from_str(&data).unwrap_or_default())
}

pub fn save(app: &AppHandle, settings: &AppSettings) -> Result<AppSettings, CommandError> {
    let path = settings_path(app)?;
    let data = serde_json::to_string_pretty(settings).map_err(|err| CommandError {
        title: "Could not save settings".into(),
        message: "Tomorrow Flow could not serialize settings.".into(),
        raw: err.to_string(),
    })?;
    fs::write(&path, data).map_err(|err| CommandError {
        title: "Could not save settings".into(),
        message: "Tomorrow Flow could not write settings.".into(),
        raw: err.to_string(),
    })?;
    Ok(settings.clone())
}
