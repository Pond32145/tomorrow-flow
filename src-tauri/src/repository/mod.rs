use crate::git::{path_to_string, repo_name};
use crate::models::{CommandError, RecentRepository};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

const MAX_RECENTS: usize = 20;
const RECENTS_FILE: &str = "recent-repositories.json";

#[derive(Debug, Default, Serialize, Deserialize)]
struct RecentsFile {
    repositories: Vec<RecentRepository>,
}

fn recents_path(app: &AppHandle) -> Result<PathBuf, CommandError> {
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
    Ok(dir.join(RECENTS_FILE))
}

fn read_recents(app: &AppHandle) -> Result<Vec<RecentRepository>, CommandError> {
    let path = recents_path(app)?;
    if !path.exists() {
        return Ok(Vec::new());
    }
    let data = fs::read_to_string(&path).map_err(|err| CommandError {
        title: "Could not read recent repositories".into(),
        message: "Tomorrow Flow could not read the recent repositories list.".into(),
        raw: err.to_string(),
    })?;
    let parsed: RecentsFile = serde_json::from_str(&data).unwrap_or_default();
    Ok(parsed.repositories)
}

fn write_recents(app: &AppHandle, repositories: Vec<RecentRepository>) -> Result<(), CommandError> {
    let path = recents_path(app)?;
    let data = serde_json::to_string_pretty(&RecentsFile { repositories }).map_err(|err| {
        CommandError {
            title: "Could not save recent repositories".into(),
            message: "Tomorrow Flow could not serialize the recent repositories list.".into(),
            raw: err.to_string(),
        }
    })?;
    fs::write(&path, data).map_err(|err| CommandError {
        title: "Could not save recent repositories".into(),
        message: "Tomorrow Flow could not write the recent repositories list.".into(),
        raw: err.to_string(),
    })
}

pub fn list(app: &AppHandle) -> Result<Vec<RecentRepository>, CommandError> {
    Ok(read_recents(app)?
        .into_iter()
        .filter(|item| Path::new(&item.path).exists())
        .collect())
}

pub fn add(app: &AppHandle, repo_path: &Path) -> Result<Vec<RecentRepository>, CommandError> {
    let path = path_to_string(repo_path);
    let mut repositories: Vec<RecentRepository> = read_recents(app)?
        .into_iter()
        .filter(|item| item.path != path)
        .collect();

    repositories.insert(
        0,
        RecentRepository {
            path,
            name: repo_name(repo_path),
            last_opened: now_iso8601(),
        },
    );
    repositories.truncate(MAX_RECENTS);
    write_recents(app, repositories.clone())?;
    Ok(repositories)
}

pub fn remove(app: &AppHandle, repo_path: &str) -> Result<Vec<RecentRepository>, CommandError> {
    let repositories: Vec<RecentRepository> = read_recents(app)?
        .into_iter()
        .filter(|item| item.path != repo_path)
        .collect();
    write_recents(app, repositories.clone())?;
    Ok(repositories)
}

fn now_iso8601() -> String {
    let secs = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    secs.to_string()
}
