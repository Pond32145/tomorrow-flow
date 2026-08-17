use crate::git::{run_git, run_git_with_input};
use crate::models::{CommandError, RepoStatus, RepositoryInfo};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use tauri::AppHandle;

use super::{get_status, git_operation, open_repository};

pub fn init_repository(app: &AppHandle, path: &str) -> Result<RepositoryInfo, CommandError> {
    let root = PathBuf::from(path);
    if !root.exists() {
        fs::create_dir_all(&root).map_err(|err| CommandError {
            title: "Could not create folder".into(),
            message: "Tomorrow Flow could not create that folder.".into(),
            raw: err.to_string(),
        })?;
    }
    if root.join(".git").exists() {
        return open_repository(app, path);
    }
    run_git(Some(app), Some(&root), &["init"])?;
    open_repository(app, path)
}

pub fn ignore_paths(app: &AppHandle, repo_path: &str, paths: &[String]) -> Result<RepoStatus, CommandError> {
    if paths.is_empty() {
        return get_status(app, repo_path);
    }
    let file = Path::new(repo_path).join(".gitignore");
    let mut contents = fs::read_to_string(&file).unwrap_or_default();
    if !contents.is_empty() && !contents.ends_with('\n') {
        contents.push('\n');
    }
    for path in paths {
        let line = path.trim();
        if line.is_empty() {
            continue;
        }
        let already = contents.lines().any(|existing| existing.trim() == line);
        if !already {
            contents.push_str(line);
            contents.push('\n');
        }
    }
    fs::write(&file, contents).map_err(|err| CommandError {
        title: "Could not update .gitignore".into(),
        message: "Tomorrow Flow could not write .gitignore.".into(),
        raw: err.to_string(),
    })?;
    get_status(app, repo_path)
}

pub fn amend_commit(app: &AppHandle, repo_path: &str, message: &str) -> Result<RepoStatus, CommandError> {
    let message = message.trim();
    if message.is_empty() {
        run_git(
            Some(app),
            Some(Path::new(repo_path)),
            &["commit", "--amend", "--no-edit", "--no-status"],
        )?;
    } else {
        run_git_with_input(
            Some(app),
            Some(Path::new(repo_path)),
            &["commit", "--amend", "--no-status", "-F", "-"],
            message,
        )?;
    }
    get_status(app, repo_path)
}

pub fn undo_commit(app: &AppHandle, repo_path: &str) -> Result<RepoStatus, CommandError> {
    run_git(
        Some(app),
        Some(Path::new(repo_path)),
        &["reset", "--soft", "HEAD~1"],
    )?;
    get_status(app, repo_path)
}

pub fn continue_operation(app: &AppHandle, repo_path: &str) -> Result<RepoStatus, CommandError> {
    let operation = git_operation(app, Path::new(repo_path)).unwrap_or_else(|| "merge".into());
    let args: &[&str] = match operation.as_str() {
        "rebase" => &["-c", "core.editor=true", "rebase", "--continue"],
        "cherry-pick" => &["-c", "core.editor=true", "cherry-pick", "--continue"],
        "revert" => &["-c", "core.editor=true", "revert", "--continue"],
        _ => &["-c", "core.editor=true", "merge", "--continue"],
    };
    run_git(Some(app), Some(Path::new(repo_path)), args)?;
    get_status(app, repo_path)
}

pub fn take_conflict(
    app: &AppHandle,
    repo_path: &str,
    path: &str,
    side: &str,
) -> Result<RepoStatus, CommandError> {
    let flag = if side == "theirs" { "--theirs" } else { "--ours" };
    run_git(
        Some(app),
        Some(Path::new(repo_path)),
        &["checkout", flag, "--", path],
    )?;
    run_git(Some(app), Some(Path::new(repo_path)), &["add", "--", path])?;
    get_status(app, repo_path)
}

pub fn delete_remote_branch(app: &AppHandle, repo_path: &str, name: &str) -> Result<RepoStatus, CommandError> {
    let name = name.trim();
    let (remote, branch) = name.split_once('/').ok_or_else(|| CommandError {
        title: "Remote branch required".into(),
        message: "Select a remote branch to delete.".into(),
        raw: name.to_string(),
    })?;
    run_git(
        Some(app),
        Some(Path::new(repo_path)),
        &["push", "--progress", remote, "--delete", branch],
    )?;
    get_status(app, repo_path)
}

pub fn apply_hunk(
    app: &AppHandle,
    repo_path: &str,
    patch: &str,
    reverse: bool,
) -> Result<RepoStatus, CommandError> {
    let mut args = vec!["apply", "--cached", "--whitespace=nowarn"];
    if reverse {
        args.push("--reverse");
    }
    args.push("-");
    run_git_with_input(Some(app), Some(Path::new(repo_path)), &args, patch)?;
    get_status(app, repo_path)
}

pub fn open_terminal(path: &str) -> Result<(), CommandError> {
    let cwd = PathBuf::from(path);
    if !cwd.exists() {
        return Err(CommandError {
            title: "Folder not found".into(),
            message: "That repository folder no longer exists.".into(),
            raw: path.to_string(),
        });
    }

    #[cfg(windows)]
    {
        use crate::git::configure_hidden_console;
        let mut launcher = Command::new("cmd");
        launcher
            .args(["/C", "start", "cmd", "/K", "cd", "/D", path])
            .current_dir(&cwd);
        // Hide the short-lived launcher console; `start` still opens a visible terminal.
        configure_hidden_console(&mut launcher);
        launcher.spawn().map_err(|err| terminal_error(err))?;
        return Ok(());
    }

    #[cfg(not(windows))]
    {
        let cwd = fs::canonicalize(&cwd).unwrap_or(cwd);
        let dir = cwd.to_string_lossy().into_owned();
        let dir_flag = format!("--dir={dir}");
        let gnome_dir = format!("--working-directory={dir}");
        let konsole_dir = format!("--workdir={dir}");
        let candidates: [&[&str]; 12] = [
            &["ptyxis", "--new-window", "--working-directory", &dir],
            &["xdg-terminal-exec", &dir_flag],
            &["gnome-terminal", &gnome_dir],
            &["kgx", &gnome_dir],
            &["konsole", &konsole_dir],
            &["xfce4-terminal", &gnome_dir],
            &["tilix", &gnome_dir],
            &["alacritty", "--working-directory", &dir],
            &["kitty", "--directory", &dir],
            &["wezterm", "start", "--cwd", &dir],
            &["foot", "--working-directory", &dir],
            &["xterm", "-e", "sh", "-c", "cd \"$1\" && exec \"${SHELL:-bash}\" -l", "sh", &dir],
        ];
        for args in candidates {
            let (program, rest) = args.split_first().unwrap();
            if Command::new(program).args(rest).current_dir(&cwd).spawn().is_ok() {
                return Ok(());
            }
        }
        Err(CommandError {
            title: "Could not open terminal".into(),
            message: "Install a terminal emulator such as Ptyxis or GNOME Terminal.".into(),
            raw: dir,
        })
    }
}

#[cfg(windows)]
fn terminal_error(err: std::io::Error) -> CommandError {
    CommandError {
        title: "Could not open terminal".into(),
        message: "Tomorrow Flow could not launch a terminal in this repository.".into(),
        raw: err.to_string(),
    }
}
