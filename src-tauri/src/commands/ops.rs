use crate::git::run_git;
use crate::git::parser::{local_name_from_remote, parse_commit_lines, parse_graph_lines, parse_ref_list};
use crate::models::{
    AppSettings, CommandError, CommitSummary, GitIdentity, GraphCommit, RemoteInfo, RepoStatus,
    SearchResults, StashEntry,
};
use crate::repository;
use std::path::Path;
use tauri::AppHandle;

use super::{get_status};

pub fn checkout_branch(app: &AppHandle, repo_path: &str, name: &str) -> Result<RepoStatus, CommandError> {
    let name = name.trim();
    let status = get_status(app, repo_path)?;
    if status.remote_branches.iter().any(|branch| branch == name) {
        let local = local_name_from_remote(name);
        if status.local_branches.iter().any(|branch| branch == local) {
            run_git(Some(app), Some(Path::new(repo_path)), &["switch", "--", local])?;
        } else {
            run_git(
                Some(app),
                Some(Path::new(repo_path)),
                &["switch", "-c", local, "--track", name],
            )?;
        }
    } else if status.local_branches.iter().any(|branch| branch == name) {
        run_git(Some(app), Some(Path::new(repo_path)), &["switch", "--", name])?;
    } else {
        run_git(
            Some(app),
            Some(Path::new(repo_path)),
            &["switch", "--detach", "--", name],
        )?;
    }
    get_status(app, repo_path)
}

pub fn track_branch(app: &AppHandle, repo_path: &str, name: &str) -> Result<RepoStatus, CommandError> {
    let name = name.trim();
    require_name(name, "Branch required", "Select a remote branch to track.")?;
    let status = get_status(app, repo_path)?;
    if !status.remote_branches.iter().any(|branch| branch == name) {
        return Err(CommandError {
            title: "Remote branch not found".into(),
            message: format!("Fetch first, then track {name} as a local branch."),
            raw: name.to_string(),
        });
    }
    let local = local_name_from_remote(name);
    if status.local_branches.iter().any(|branch| branch == local) {
        run_git(
            Some(app),
            Some(Path::new(repo_path)),
            &["branch", "-u", name, local],
        )?;
    } else {
        run_git(
            Some(app),
            Some(Path::new(repo_path)),
            &["branch", "--track", local, name],
        )?;
    }
    get_status(app, repo_path)
}

pub fn create_branch(
    app: &AppHandle,
    repo_path: &str,
    name: &str,
    checkout: bool,
    start_point: Option<&str>,
) -> Result<RepoStatus, CommandError> {
    let name = name.trim();
    require_name(name, "Branch name required", "Enter a branch name.")?;
    let mut args = vec!["branch", "--", name];
    if let Some(start) = start_point.filter(|value| !value.is_empty()) {
        args.push(start);
    }
    run_git(Some(app), Some(Path::new(repo_path)), &args)?;
    if checkout {
        run_git(Some(app), Some(Path::new(repo_path)), &["switch", "--", name])?;
    }
    get_status(app, repo_path)
}

pub fn rename_branch(
    app: &AppHandle,
    repo_path: &str,
    old_name: &str,
    new_name: &str,
) -> Result<RepoStatus, CommandError> {
    require_name(new_name, "Branch name required", "Enter a new branch name.")?;
    run_git(
        Some(app),
        Some(Path::new(repo_path)),
        &["branch", "-m", old_name, new_name.trim()],
    )?;
    get_status(app, repo_path)
}

pub fn delete_branch(
    app: &AppHandle,
    repo_path: &str,
    name: &str,
    force: bool,
) -> Result<RepoStatus, CommandError> {
    let flag = if force { "-D" } else { "-d" };
    run_git(
        Some(app),
        Some(Path::new(repo_path)),
        &["branch", flag, "--", name],
    )?;
    get_status(app, repo_path)
}

pub fn fetch(app: &AppHandle, repo_path: &str) -> Result<RepoStatus, CommandError> {
    run_git(Some(app), Some(Path::new(repo_path)), &["fetch", "--all", "--prune", "--progress"])?;
    get_status(app, repo_path)
}

pub fn pull(app: &AppHandle, repo_path: &str, rebase: bool) -> Result<RepoStatus, CommandError> {
    if rebase {
        run_git(
            Some(app),
            Some(Path::new(repo_path)),
            &["pull", "--rebase", "--progress"],
        )?;
    } else {
        run_git(Some(app), Some(Path::new(repo_path)), &["pull", "--ff-only", "--progress"]).or_else(|_| {
            run_git(Some(app), Some(Path::new(repo_path)), &["pull", "--progress"])
        })?;
    }
    get_status(app, repo_path)
}

pub fn push(app: &AppHandle, repo_path: &str, force: bool) -> Result<RepoStatus, CommandError> {
    let mut args = vec!["push", "--progress"];
    if force {
        args.push("--force-with-lease");
    }
    match run_git(Some(app), Some(Path::new(repo_path)), &args) {
        Ok(_) => {}
        Err(err) if !force && needs_upstream(&err.raw) => {
            run_git(
                Some(app),
                Some(Path::new(repo_path)),
                &["push", "--progress", "-u", "origin", "HEAD"],
            )?;
        }
        Err(err) => return Err(err.into()),
    }
    get_status(app, repo_path)
}

pub fn merge_branch(app: &AppHandle, repo_path: &str, name: &str) -> Result<RepoStatus, CommandError> {
    run_git(
        Some(app),
        Some(Path::new(repo_path)),
        &["merge", "--no-edit", "--", name],
    )?;
    get_status(app, repo_path)
}

pub fn rebase_onto(app: &AppHandle, repo_path: &str, name: &str) -> Result<RepoStatus, CommandError> {
    run_git(Some(app), Some(Path::new(repo_path)), &["rebase", "--", name])?;
    get_status(app, repo_path)
}

pub fn abort_merge(app: &AppHandle, repo_path: &str) -> Result<RepoStatus, CommandError> {
    run_git(Some(app), Some(Path::new(repo_path)), &["merge", "--abort"])?;
    get_status(app, repo_path)
}

pub fn abort_rebase(app: &AppHandle, repo_path: &str) -> Result<RepoStatus, CommandError> {
    run_git(Some(app), Some(Path::new(repo_path)), &["rebase", "--abort"])?;
    get_status(app, repo_path)
}

pub fn abort_cherry_pick(app: &AppHandle, repo_path: &str) -> Result<RepoStatus, CommandError> {
    run_git(Some(app), Some(Path::new(repo_path)), &["cherry-pick", "--abort"])?;
    get_status(app, repo_path)
}

pub fn abort_revert(app: &AppHandle, repo_path: &str) -> Result<RepoStatus, CommandError> {
    run_git(Some(app), Some(Path::new(repo_path)), &["revert", "--abort"])?;
    get_status(app, repo_path)
}

pub fn get_graph(
    app: &AppHandle,
    repo_path: &str,
    skip: u32,
    limit: u32,
) -> Result<Vec<GraphCommit>, CommandError> {
    let limit = limit.clamp(1, 800).to_string();
    let skip = skip.to_string();
    let result = run_git(
        Some(app),
        Some(Path::new(repo_path)),
        &[
            "-c",
            "log.showSignature=false",
            "log",
            "--all",
            "--topo-order",
            "--decorate=short",
            "--pretty=format:%H%x1f%P%x1f%h%x1f%s%x1f%an%x1f%ae%x1f%at%x1f%D%x1e",
            &format!("--skip={skip}"),
            &format!("--max-count={limit}"),
        ],
    );
    match result {
        Ok(out) => Ok(parse_graph_lines(&out.stdout)),
        Err(err) if err.raw.to_lowercase().contains("does not have any commits") => Ok(Vec::new()),
        Err(err) => Err(err.into()),
    }
}

pub fn stash_save(app: &AppHandle, repo_path: &str, message: &str) -> Result<RepoStatus, CommandError> {
    if message.trim().is_empty() {
        run_git(Some(app), Some(Path::new(repo_path)), &["stash", "push", "-u"])?;
    } else {
        run_git(
            Some(app),
            Some(Path::new(repo_path)),
            &["stash", "push", "-u", "-m", message.trim()],
        )?;
    }
    get_status(app, repo_path)
}

pub fn stash_list(app: &AppHandle, repo_path: &str) -> Result<Vec<StashEntry>, CommandError> {
    let out = run_git(
        Some(app),
        Some(Path::new(repo_path)),
        &["stash", "list", "--pretty=format:%gd%x1f%gs%x1f%ct"],
    )?;
    Ok(out
        .stdout
        .lines()
        .enumerate()
        .filter_map(|(index, line)| {
            let mut parts = line.split('\u{1f}');
            let selector = parts.next()?.to_string();
            let message = parts.next().unwrap_or("WIP").to_string();
            let timestamp = parts.next().unwrap_or("0").parse().unwrap_or(0);
            Some(StashEntry {
                index: index as u32,
                selector,
                message,
                timestamp,
            })
        })
        .collect())
}

pub fn stash_apply(app: &AppHandle, repo_path: &str, selector: &str) -> Result<RepoStatus, CommandError> {
    run_git(Some(app), Some(Path::new(repo_path)), &["stash", "apply", selector])?;
    get_status(app, repo_path)
}

pub fn stash_pop(app: &AppHandle, repo_path: &str, selector: &str) -> Result<RepoStatus, CommandError> {
    run_git(Some(app), Some(Path::new(repo_path)), &["stash", "pop", selector])?;
    get_status(app, repo_path)
}

pub fn stash_drop(app: &AppHandle, repo_path: &str, selector: &str) -> Result<RepoStatus, CommandError> {
    run_git(Some(app), Some(Path::new(repo_path)), &["stash", "drop", selector])?;
    get_status(app, repo_path)
}

pub fn create_tag(
    app: &AppHandle,
    repo_path: &str,
    name: &str,
    sha: Option<&str>,
    message: Option<&str>,
) -> Result<RepoStatus, CommandError> {
    require_name(name, "Tag name required", "Enter a tag name.")?;
    let mut args = vec!["tag".to_string()];
    if let Some(message) = message.map(str::trim).filter(|value| !value.is_empty()) {
        args.push("-a".into());
        args.push(name.trim().into());
        args.push("-m".into());
        args.push(message.into());
    } else {
        args.push(name.trim().into());
    }
    if let Some(sha) = sha.map(str::trim).filter(|value| !value.is_empty()) {
        args.push(sha.into());
    }
    let refs: Vec<&str> = args.iter().map(String::as_str).collect();
    run_git(Some(app), Some(Path::new(repo_path)), &refs)?;
    get_status(app, repo_path)
}

pub fn delete_tag(app: &AppHandle, repo_path: &str, name: &str) -> Result<RepoStatus, CommandError> {
    run_git(Some(app), Some(Path::new(repo_path)), &["tag", "-d", "--", name])?;
    get_status(app, repo_path)
}

pub fn list_remotes(app: &AppHandle, repo_path: &str) -> Result<Vec<RemoteInfo>, CommandError> {
    let out = run_git(Some(app), Some(Path::new(repo_path)), &["remote", "-v"])?;
    let mut remotes: Vec<RemoteInfo> = Vec::new();
    for line in out.stdout.lines() {
        let mut parts = line.split_whitespace();
        let name = parts.next().unwrap_or("");
        let url = parts.next().unwrap_or("");
        let kind = parts.next().unwrap_or("");
        if name.is_empty() || url.is_empty() {
            continue;
        }
        if let Some(existing) = remotes.iter_mut().find(|remote| remote.name == name) {
            if kind.contains("push") {
                existing.push_url = url.to_string();
            } else {
                existing.fetch_url = url.to_string();
            }
        } else {
            remotes.push(RemoteInfo {
                name: name.to_string(),
                fetch_url: url.to_string(),
                push_url: url.to_string(),
            });
        }
    }
    Ok(remotes)
}

pub fn add_remote(app: &AppHandle, repo_path: &str, name: &str, url: &str) -> Result<Vec<RemoteInfo>, CommandError> {
    require_name(name, "Remote name required", "Enter a remote name.")?;
    require_name(url, "Remote URL required", "Enter a remote URL.")?;
    run_git(
        Some(app),
        Some(Path::new(repo_path)),
        &["remote", "add", name.trim(), url.trim()],
    )?;
    list_remotes(app, repo_path)
}

pub fn remove_remote(app: &AppHandle, repo_path: &str, name: &str) -> Result<Vec<RemoteInfo>, CommandError> {
    run_git(Some(app), Some(Path::new(repo_path)), &["remote", "remove", name])?;
    list_remotes(app, repo_path)
}

pub fn compare_branches(
    app: &AppHandle,
    repo_path: &str,
    from: &str,
    to: &str,
) -> Result<Vec<CommitSummary>, CommandError> {
    let range = format!("{from}..{to}");
    let result = run_git(
        Some(app),
        Some(Path::new(repo_path)),
        &[
            "-c",
            "log.showSignature=false",
            "log",
            "--pretty=format:%H%x1f%h%x1f%s%x1f%an%x1f%ae%x1f%at%x1f%D%x1e",
            "--max-count=200",
            &range,
        ],
    );
    match result {
        Ok(out) => Ok(parse_commit_lines(&out.stdout)),
        Err(err) => Err(err.into()),
    }
}

pub fn cherry_pick(app: &AppHandle, repo_path: &str, sha: &str) -> Result<RepoStatus, CommandError> {
    run_git(Some(app), Some(Path::new(repo_path)), &["cherry-pick", "--", sha])?;
    get_status(app, repo_path)
}

pub fn revert(app: &AppHandle, repo_path: &str, sha: &str) -> Result<RepoStatus, CommandError> {
    run_git(
        Some(app),
        Some(Path::new(repo_path)),
        &["revert", "--no-edit", "--", sha],
    )?;
    get_status(app, repo_path)
}

pub fn search(
    app: &AppHandle,
    repo_path: &str,
    query: &str,
) -> Result<SearchResults, CommandError> {
    let query = query.trim();
    let lowered = query.to_lowercase();
    let status = get_status(app, repo_path).ok();
    let recents = repository::list(app).unwrap_or_default();

    let mut commits = Vec::new();
    if !query.is_empty() {
        if let Ok(out) = run_git(
            Some(app),
            Some(Path::new(repo_path)),
            &[
                "-c",
                "log.showSignature=false",
                "log",
                "--all",
                "--regexp-ignore-case",
                "--grep",
                query,
                "--pretty=format:%H%x1f%h%x1f%s%x1f%an%x1f%ae%x1f%at%x1f%D%x1e",
                "--max-count=20",
            ],
        ) {
            commits = parse_commit_lines(&out.stdout);
        }
        if commits.len() < 8 {
            if let Ok(out) = run_git(
                Some(app),
                Some(Path::new(repo_path)),
                &[
                    "-c",
                    "log.showSignature=false",
                    "log",
                    "--all",
                    query,
                    "--pretty=format:%H%x1f%h%x1f%s%x1f%an%x1f%ae%x1f%at%x1f%D%x1e",
                    "--max-count=8",
                ],
            ) {
                for commit in parse_commit_lines(&out.stdout) {
                    if !commits.iter().any(|item| item.sha == commit.sha) {
                        commits.push(commit);
                    }
                }
            }
        }
    }

    let branches = status
        .as_ref()
        .map(|status| {
            status
                .local_branches
                .iter()
                .chain(status.remote_branches.iter())
                .filter(|name| query.is_empty() || name.to_lowercase().contains(&lowered))
                .cloned()
                .take(20)
                .collect()
        })
        .unwrap_or_default();

    let tags = status
        .as_ref()
        .map(|status| {
            status
                .tags
                .iter()
                .filter(|name| query.is_empty() || name.to_lowercase().contains(&lowered))
                .cloned()
                .take(20)
                .collect()
        })
        .unwrap_or_default();

    let mut files = Vec::new();
    if let Ok(out) = run_git(Some(app), Some(Path::new(repo_path)), &["ls-files"]) {
        files = parse_ref_list(&out.stdout)
            .into_iter()
            .filter(|path| query.is_empty() || path.to_lowercase().contains(&lowered))
            .take(20)
            .collect();
    }

    let repositories = recents
        .into_iter()
        .filter(|item| {
            query.is_empty()
                || item.name.to_lowercase().contains(&lowered)
                || item.path.to_lowercase().contains(&lowered)
        })
        .take(10)
        .collect();

    Ok(SearchResults {
        commits,
        branches,
        tags,
        files,
        repositories,
    })
}

pub fn get_identity(app: &AppHandle, repo_path: Option<&str>) -> Result<GitIdentity, CommandError> {
    let cwd = repo_path.map(Path::new);
    let user_name = run_git(Some(app), cwd, &["config", "--get", "user.name"])
        .map(|out| out.stdout.trim().to_string())
        .unwrap_or_default();
    let user_email = run_git(Some(app), cwd, &["config", "--get", "user.email"])
        .map(|out| out.stdout.trim().to_string())
        .unwrap_or_default();
    let default_branch = run_git(
        Some(app),
        cwd,
        &["config", "--get", "init.defaultBranch"],
    )
    .map(|out| out.stdout.trim().to_string())
    .unwrap_or_else(|_| "main".into());
    Ok(GitIdentity {
        user_name,
        user_email,
        default_branch: if default_branch.is_empty() {
            "main".into()
        } else {
            default_branch
        },
    })
}

pub fn set_identity(
    app: &AppHandle,
    user_name: &str,
    user_email: &str,
    default_branch: &str,
) -> Result<GitIdentity, CommandError> {
    if !user_name.trim().is_empty() {
        run_git(
            Some(app),
            None,
            &["config", "--global", "user.name", user_name.trim()],
        )?;
    }
    if !user_email.trim().is_empty() {
        run_git(
            Some(app),
            None,
            &["config", "--global", "user.email", user_email.trim()],
        )?;
    }
    if !default_branch.trim().is_empty() {
        run_git(
            Some(app),
            None,
            &["config", "--global", "init.defaultBranch", default_branch.trim()],
        )?;
    }
    get_identity(app, None)
}

pub fn get_settings(app: &AppHandle) -> Result<AppSettings, CommandError> {
    crate::settings::load(app)
}

pub fn save_settings(app: &AppHandle, settings: AppSettings) -> Result<AppSettings, CommandError> {
    crate::settings::save(app, &settings)
}

fn require_name(value: &str, title: &str, message: &str) -> Result<(), CommandError> {
    if value.trim().is_empty() {
        return Err(CommandError {
            title: title.into(),
            message: message.into(),
            raw: String::new(),
        });
    }
    Ok(())
}

fn needs_upstream(raw: &str) -> bool {
    let lower = raw.to_lowercase();
    lower.contains("has no upstream")
        || lower.contains("no upstream branch")
        || lower.contains("does not match any")
}
