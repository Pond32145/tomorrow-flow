use crate::git::{
    configure_hidden_console, git_executable, normalize_repo_path, path_to_string, repo_name,
    resolve_git, run_git, run_git_os, GitError,
};
use crate::models::GitOutputEvent;
use tauri::Emitter;
use crate::git::parser::{
    parse_commit_detail_record, parse_commit_lines, parse_name_status, parse_ref_list,
    parse_status_branch_header, parse_status_entry, parse_unified_diff,
};
use crate::models::{
    CommandError, CommitDetail, FileChange, FileDiff, PlatformInfo, RepoStatus, RepositoryInfo,
};
use crate::repository;
use std::ffi::OsString;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::Command;
use tauri::AppHandle;

pub mod accounts;
pub mod extra;
pub mod flow;
pub mod ops;

pub fn open_repository(app: &AppHandle, path: &str) -> Result<RepositoryInfo, CommandError> {
    let requested = PathBuf::from(path);
    if !requested.exists() {
        return Err(CommandError {
            title: "Folder not found".into(),
            message: "The selected folder no longer exists.".into(),
            raw: path.to_string(),
        });
    }

    let result = run_git(
        Some(app),
        Some(&requested),
        &["rev-parse", "--show-toplevel"],
    )?;
    let root = normalize_repo_path(result.stdout.trim());
    repository::add(app, &root)?;

    Ok(RepositoryInfo {
        name: repo_name(&root),
        path: path_to_string(&root),
    })
}

pub fn list_recent(app: &AppHandle) -> Result<Vec<crate::models::RecentRepository>, CommandError> {
    repository::list(app)
}

pub fn remove_recent(app: &AppHandle, path: &str) -> Result<Vec<crate::models::RecentRepository>, CommandError> {
    repository::remove(app, path)
}

pub fn clone_repository(app: &AppHandle, url: &str, destination: &str) -> Result<RepositoryInfo, CommandError> {
    let url = url.trim();
    if url.is_empty() {
        return Err(CommandError {
            title: "Repository URL required".into(),
            message: "Enter a Git remote URL to clone.".into(),
            raw: String::new(),
        });
    }

    let dest_dir = PathBuf::from(destination);
    if !dest_dir.exists() {
        return Err(CommandError {
            title: "Destination not found".into(),
            message: "Choose an existing folder for the cloned repository.".into(),
            raw: destination.to_string(),
        });
    }

    let name = name_from_url(url);
    let target = dest_dir.join(&name);
    if target.exists() {
        return Err(CommandError {
            title: "Folder already exists".into(),
            message: format!(
                "A folder named \"{name}\" already exists in the selected destination."
            ),
            raw: path_to_string(&target),
        });
    }

    run_git(
        Some(app),
        Some(&dest_dir),
        &["clone", "--progress", "--", url, &name],
    )?;

    open_repository(app, &path_to_string(&target))
}

pub fn get_platform() -> PlatformInfo {
    PlatformInfo {
        os: std::env::consts::OS.to_string(),
        git_executable: path_to_string(&git_executable()),
    }
}

pub fn get_status(app: &AppHandle, repo_path: &str) -> Result<RepoStatus, CommandError> {
    let root = PathBuf::from(repo_path);
    let status_out = run_git(
        Some(app),
        Some(&root),
        &["status", "--porcelain=v2", "-b", "--untracked-files=normal"],
    )?;

    let mut branch = None;
    let mut upstream = None;
    let mut is_detached = false;
    let mut ahead = 0;
    let mut behind = 0;
    let mut staged = Vec::new();
    let mut unstaged = Vec::new();
    let mut untracked = Vec::new();
    let mut conflicts = Vec::new();

    for line in status_out.stdout.lines() {
        if line.starts_with("# branch.") {
            let (b, u, d, a, be) = parse_status_branch_header(line);
            if b.is_some() || d {
                branch = b;
                is_detached = d;
            }
            if u.is_some() {
                upstream = u;
            }
            if a > 0 || be > 0 || line.starts_with("# branch.ab ") {
                ahead = a;
                behind = be;
            }
            continue;
        }

        if let Some(entry) = parse_status_entry(line) {
            if line.starts_with("u ") {
                conflicts.push(entry.into_change());
                continue;
            }
            if entry.untracked {
                untracked.push(entry.into_change());
                continue;
            }
            if entry.index_status != "." && entry.index_status != "?" && entry.index_status != "!" {
                staged.push(FileChange {
                    path: entry.path.clone(),
                    original_path: entry.original_path.clone(),
                    index_status: entry.index_status.clone(),
                    worktree_status: entry.worktree_status.clone(),
                });
            }
            if entry.worktree_status != "." && entry.worktree_status != "?" && entry.worktree_status != "!"
            {
                unstaged.push(entry.into_change());
            }
        }
    }

    let local_branches = run_git(
        Some(app),
        Some(&root),
        &["branch", "--list", "--format=%(refname:short)"],
    )
    .map(|out| parse_ref_list(&out.stdout))
    .unwrap_or_default();

    let remote_branches = run_git(
        Some(app),
        Some(&root),
        &["branch", "-r", "--format=%(refname:short)"],
    )
    .map(|out| {
        parse_ref_list(&out.stdout)
            .into_iter()
            .filter(|name| !name.ends_with("/HEAD") && !name.contains(" -> "))
            .collect()
    })
    .unwrap_or_default();

    let tags = run_git(
        Some(app),
        Some(&root),
        &["tag", "--list", "--sort=-creatordate"],
    )
    .map(|out| parse_ref_list(&out.stdout))
    .unwrap_or_default();

    let is_clean = staged.is_empty() && unstaged.is_empty() && untracked.is_empty() && conflicts.is_empty();
    let operation = git_operation(app, &root);

    Ok(RepoStatus {
        path: path_to_string(&root),
        name: repo_name(&root),
        branch,
        upstream,
        is_detached,
        ahead,
        behind,
        is_clean,
        staged,
        unstaged,
        untracked,
        local_branches,
        remote_branches,
        tags,
        operation,
        git_flow: Some(flow::read_config(app, &root)),
        conflicts,
    })
}

pub fn stage_files(app: &AppHandle, repo_path: &str, paths: &[String]) -> Result<RepoStatus, CommandError> {
    git_with_paths(app, repo_path, &["add", "--"], paths)
}

pub fn unstage_files(app: &AppHandle, repo_path: &str, paths: &[String]) -> Result<RepoStatus, CommandError> {
    git_with_paths(app, repo_path, &["restore", "--staged", "--"], paths)
}

pub fn discard_files(
    app: &AppHandle,
    repo_path: &str,
    paths: &[String],
    mode: &str,
) -> Result<RepoStatus, CommandError> {
    match mode {
        "untracked" => git_with_paths(app, repo_path, &["clean", "-f", "--"], paths),
        "staged" => git_with_paths(
            app,
            repo_path,
            &["restore", "--source=HEAD", "--staged", "--worktree", "--"],
            paths,
        ),
        _ => git_with_paths(app, repo_path, &["restore", "--worktree", "--"], paths),
    }
}

pub fn stage_all(app: &AppHandle, repo_path: &str) -> Result<RepoStatus, CommandError> {
    run_git(Some(app), Some(Path::new(repo_path)), &["add", "-A"])?;
    get_status(app, repo_path)
}

pub fn unstage_all(app: &AppHandle, repo_path: &str) -> Result<RepoStatus, CommandError> {
    run_git(
        Some(app),
        Some(Path::new(repo_path)),
        &["restore", "--staged", ":"],
    )?;
    get_status(app, repo_path)
}

pub fn commit(app: &AppHandle, repo_path: &str, message: &str) -> Result<RepoStatus, CommandError> {
    let message = message.trim();
    if message.is_empty() {
        return Err(CommandError {
            title: "Commit message required".into(),
            message: "Enter a commit message before committing.".into(),
            raw: String::new(),
        });
    }

    let started = std::time::Instant::now();
    let exe = resolve_git(Some(app));
    let mut child = Command::new(&exe);
    child
        .args(["commit", "--no-status", "-F", "-"])
        .current_dir(repo_path)
        .env("GIT_TERMINAL_PROMPT", "0")
        .env("GIT_OPTIONAL_LOCKS", "0")
        .stdin(std::process::Stdio::piped())
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::piped());
    configure_hidden_console(&mut child);

    let mut process = child.spawn().map_err(GitError::from)?;
    if let Some(mut stdin) = process.stdin.take() {
        stdin.write_all(message.as_bytes()).map_err(GitError::from)?;
    }
    let output = process.wait_with_output().map_err(GitError::from)?;
    let stdout = String::from_utf8_lossy(&output.stdout).into_owned();
    let stderr = String::from_utf8_lossy(&output.stderr).into_owned();
    let duration_ms = started.elapsed().as_millis() as u64;
    let success = output.status.success();

    let _ = app.emit(
        "git-output",
        GitOutputEvent {
            command: "$ git commit".into(),
            stdout: stdout.clone(),
            stderr: stderr.clone(),
            success,
            duration_ms,
        },
    );

    if !success {
        return Err(crate::git::error::map_git_error("commit", &stderr, &stdout).into());
    }

    get_status(app, repo_path)
}

pub fn get_commits(
    app: &AppHandle,
    repo_path: &str,
    skip: u32,
    limit: u32,
) -> Result<Vec<crate::models::CommitSummary>, CommandError> {
    let limit = limit.clamp(1, 500).to_string();
    let skip = skip.to_string();
    let result = run_git(
        Some(app),
        Some(Path::new(repo_path)),
        &[
            "-c",
            "log.showSignature=false",
            "log",
            "--pretty=format:%H%x1f%h%x1f%s%x1f%an%x1f%ae%x1f%at%x1f%D%x1e",
            &format!("--skip={skip}"),
            &format!("--max-count={limit}"),
        ],
    );

    match result {
        Ok(out) => Ok(parse_commit_lines(&out.stdout)),
        Err(err) if err.raw.to_lowercase().contains("does not have any commits") => Ok(Vec::new()),
        Err(err) => Err(err.into()),
    }
}

pub fn get_commit_detail(
    app: &AppHandle,
    repo_path: &str,
    sha: &str,
) -> Result<CommitDetail, CommandError> {
    let show = run_git(
        Some(app),
        Some(Path::new(repo_path)),
        &[
            "-c",
            "log.showSignature=false",
            "show",
            "-s",
            "--format=%H%x1f%h%x1f%s%x1f%an%x1f%ae%x1f%at%x1f%b%x1f%D",
            sha,
        ],
    )?;
    let (commit, body) = parse_commit_detail_record(&show.stdout).ok_or(CommandError {
        title: "Commit not found".into(),
        message: "Tomorrow Flow could not read that commit.".into(),
        raw: sha.to_string(),
    })?;

    let names = run_git(
        Some(app),
        Some(Path::new(repo_path)),
        &["diff-tree", "--no-commit-id", "--name-status", "-r", "-M", sha],
    )?;

    Ok(CommitDetail {
        commit,
        body,
        files: parse_name_status(&names.stdout),
    })
}

pub fn get_working_diff(
    app: &AppHandle,
    repo_path: &str,
    path: &str,
    staged: bool,
) -> Result<Vec<FileDiff>, CommandError> {
    let unified = unified_arg(app);
    let mut args = vec!["diff", "--no-color", unified.as_str(), "--find-renames"];
    if staged {
        args.push("--cached");
    }
    args.push("--");
    args.push(path);

    let out = run_git(Some(app), Some(Path::new(repo_path)), &args)?;
    let diffs = parse_unified_diff(&out.stdout);
    if diffs.is_empty() && !out.stdout.trim().is_empty() {
        return Ok(parse_unified_diff(&out.stdout));
    }
    if diffs.is_empty() {
        return Ok(vec![FileDiff {
            path: path.to_string(),
            old_path: None,
            status: "M".into(),
            hunks: Vec::new(),
            is_binary: out.stdout.contains("Binary files"),
        }]);
    }
    Ok(diffs)
}

pub fn get_commit_diff(
    app: &AppHandle,
    repo_path: &str,
    sha: &str,
    path: &str,
) -> Result<Vec<FileDiff>, CommandError> {
    let unified = unified_arg(app);
    let out = run_git(
        Some(app),
        Some(Path::new(repo_path)),
        &[
            "show",
            "--no-color",
            unified.as_str(),
            "--find-renames",
            "--format=",
            sha,
            "--",
            path,
        ],
    )?;
    Ok(parse_unified_diff(&out.stdout))
}

pub fn reveal_path(path: &str) -> Result<(), CommandError> {
    let target = PathBuf::from(path);
    if !target.exists() {
        return Err(CommandError {
            title: "Path not found".into(),
            message: "That file or folder no longer exists.".into(),
            raw: path.to_string(),
        });
    }

    let result = {
        #[cfg(target_os = "windows")]
        {
            Command::new("explorer")
                .arg("/select,")
                .arg(&target)
                .spawn()
        }
        #[cfg(target_os = "macos")]
        {
            Command::new("open").arg("-R").arg(&target).spawn()
        }
        #[cfg(target_os = "linux")]
        {
            let dir = if target.is_dir() {
                target.clone()
            } else {
                target.parent().unwrap_or(&target).to_path_buf()
            };
            Command::new("xdg-open").arg(dir).spawn()
        }
        #[cfg(not(any(target_os = "windows", target_os = "macos", target_os = "linux")))]
        {
            Command::new("xdg-open").arg(&target).spawn()
        }
    };

    result.map_err(|err| CommandError {
        title: "Could not open file manager".into(),
        message: "Tomorrow Flow could not reveal that path in the system file manager.".into(),
        raw: err.to_string(),
    })?;
    Ok(())
}

fn git_with_paths(
    app: &AppHandle,
    repo_path: &str,
    prefix: &[&str],
    paths: &[String],
) -> Result<RepoStatus, CommandError> {
    if paths.is_empty() {
        return get_status(app, repo_path);
    }
    let mut args: Vec<OsString> = prefix.iter().map(OsString::from).collect();
    for path in paths {
        args.push(OsString::from(path));
    }
    run_git_os(Some(app), Some(Path::new(repo_path)), args)?;
    get_status(app, repo_path)
}

fn name_from_url(url: &str) -> String {
    let trimmed = url
        .trim()
        .trim_end_matches('/')
        .trim_end_matches('\\');
    let trimmed = trimmed.strip_suffix(".git").unwrap_or(trimmed);
    trimmed
        .rsplit(['/', ':', '\\'])
        .next()
        .filter(|name| !name.is_empty())
        .unwrap_or("repository")
        .to_string()
}

fn unified_arg(app: &AppHandle) -> String {
    let context = crate::settings::load(app)
        .map(|settings| settings.diff_context.clamp(0, 12))
        .unwrap_or(3);
    format!("--unified={context}")
}

pub fn git_operation(app: &AppHandle, root: &Path) -> Option<String> {
    let out = run_git(Some(app), Some(root), &["rev-parse", "--git-dir"]).ok()?;
    let git_dir = PathBuf::from(out.stdout.trim());
    let git_dir = if git_dir.is_absolute() {
        git_dir
    } else {
        root.join(git_dir)
    };
    if git_dir.join("CHERRY_PICK_HEAD").exists() {
        Some("cherry-pick".into())
    } else if git_dir.join("REVERT_HEAD").exists() {
        Some("revert".into())
    } else if git_dir.join("MERGE_HEAD").exists() {
        Some("merge".into())
    } else if git_dir.join("rebase-merge").exists() || git_dir.join("rebase-apply").exists() {
        Some("rebase".into())
    } else {
        None
    }
}
