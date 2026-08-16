use crate::git::run_git;
use crate::models::{CommandError, GitFlowConfig, RepoStatus};
use std::path::Path;
use tauri::AppHandle;

use super::{get_status, ops};

pub fn read_config(app: &AppHandle, repo_path: &Path) -> GitFlowConfig {
    let production = config_get(app, repo_path, "gitflow.branch.master");
    let develop = config_get(app, repo_path, "gitflow.branch.develop");
    let initialized = !production.is_empty() && !develop.is_empty();
    GitFlowConfig {
        initialized,
        production: if production.is_empty() { "main".into() } else { production },
        develop: if develop.is_empty() { "develop".into() } else { develop },
        feature_prefix: normalize_prefix(&config_get(app, repo_path, "gitflow.prefix.feature"), "feature/"),
        release_prefix: normalize_prefix(&config_get(app, repo_path, "gitflow.prefix.release"), "release/"),
        hotfix_prefix: normalize_prefix(&config_get(app, repo_path, "gitflow.prefix.hotfix"), "hotfix/"),
        version_tag_prefix: {
            let value = config_get(app, repo_path, "gitflow.prefix.versiontag");
            if value.is_empty() { "v".into() } else { value }
        },
    }
}

pub fn init_git_flow(
    app: &AppHandle,
    repo_path: &str,
    config: GitFlowConfig,
) -> Result<RepoStatus, CommandError> {
    let path = Path::new(repo_path);
    let production = config.production.trim();
    let develop = config.develop.trim();
    require_branch_name(production, "Production branch required")?;
    require_branch_name(develop, "Development branch required")?;
    if production == develop {
        return Err(CommandError {
            title: "Git Flow branches must differ".into(),
            message: "Use different names for the production and development branches.".into(),
            raw: String::new(),
        });
    }

    let status = get_status(app, repo_path)?;
    if !status.local_branches.iter().any(|branch| branch == production) {
        return Err(CommandError {
            title: "Production branch missing".into(),
            message: format!("Create {production} first, then initialize Git Flow."),
            raw: production.to_string(),
        });
    }

    config_set(app, path, "gitflow.branch.master", production)?;
    config_set(app, path, "gitflow.branch.develop", develop)?;
    config_set(
        app,
        path,
        "gitflow.prefix.feature",
        &normalize_prefix(&config.feature_prefix, "feature/"),
    )?;
    config_set(
        app,
        path,
        "gitflow.prefix.release",
        &normalize_prefix(&config.release_prefix, "release/"),
    )?;
    config_set(
        app,
        path,
        "gitflow.prefix.hotfix",
        &normalize_prefix(&config.hotfix_prefix, "hotfix/"),
    )?;
    config_set(
        app,
        path,
        "gitflow.prefix.versiontag",
        config.version_tag_prefix.trim(),
    )?;

    if !status.local_branches.iter().any(|branch| branch == develop) {
        run_git(Some(app), Some(path), &["branch", "--", develop, production])?;
    }
    get_status(app, repo_path)
}

pub fn start_git_flow(
    app: &AppHandle,
    repo_path: &str,
    kind: &str,
    name: &str,
    start_point: Option<&str>,
) -> Result<RepoStatus, CommandError> {
    let config = require_initialized(app, repo_path)?;
    let prefix = prefix_for(&config, kind)?;
    let branch = flow_branch_name(prefix, name)?;
    let default_base = base_for(&config, kind)?;
    let base = start_point
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .unwrap_or(&default_base)
        .to_string();
    let status = get_status(app, repo_path)?;
    let has_local = status.local_branches.iter().any(|item| item == &base);
    let has_remote = status.remote_branches.iter().any(|item| item == &base);
    if !has_local && !has_remote {
        return Err(CommandError {
            title: "Git Flow base missing".into(),
            message: format!("{base} does not exist. Initialize Git Flow or track that branch first."),
            raw: base,
        });
    }
    if status.local_branches.iter().any(|item| item == &branch) {
        run_git(Some(app), Some(Path::new(repo_path)), &["switch", "--", &branch])?;
    } else {
        run_git(
            Some(app),
            Some(Path::new(repo_path)),
            &["switch", "-c", &branch, "--", &base],
        )?;
    }
    get_status(app, repo_path)
}

pub fn finish_git_flow(
    app: &AppHandle,
    repo_path: &str,
    kind: &str,
    name: &str,
    delete_branch: bool,
    push: bool,
    tag: bool,
) -> Result<RepoStatus, CommandError> {
    let config = require_initialized(app, repo_path)?;
    let status = get_status(app, repo_path)?;
    let requested = if name.trim().is_empty() {
        status.branch.clone().unwrap_or_default()
    } else {
        name.trim().to_string()
    };
    if requested.is_empty() {
        return Err(CommandError {
            title: "No Git Flow branch".into(),
            message: "Check out a feature, release, or hotfix branch first.".into(),
            raw: String::new(),
        });
    }
    let guessed_kind = infer_kind(&config, &requested).ok();
    let kind = guessed_kind.unwrap_or(normalize_kind(if kind.trim().is_empty() {
        "feature"
    } else {
        kind
    })?);
    let prefix = prefix_for(&config, kind)?;
    let branch = if status.local_branches.iter().any(|item| item == &requested) {
        requested
    } else {
        flow_branch_name(prefix, &requested)?
    };
    if !status.local_branches.iter().any(|item| item == &branch) {
        return Err(CommandError {
            title: "Branch not found".into(),
            message: format!("{branch} is not a local branch. Track it before finishing Git Flow."),
            raw: branch,
        });
    }

    let path = Path::new(repo_path);
    match kind {
        "feature" => {
            switch_to(app, path, &config.develop)?;
            merge_no_ff(app, path, &branch)?;
        }
        "release" | "hotfix" => {
            switch_to(app, path, &config.production)?;
            merge_no_ff(app, path, &branch)?;
            if tag {
                let tag_name = version_tag(&config.version_tag_prefix, strip_prefix(prefix, &branch));
                let message = format!("{kind} {tag_name}");
                run_git(
                    Some(app),
                    Some(path),
                    &["tag", "-a", &tag_name, "-m", &message],
                )?;
            }
            switch_to(app, path, &config.develop)?;
            merge_no_ff(app, path, &branch)?;
        }
        _ => unreachable!(),
    }

    if delete_branch {
        run_git(Some(app), Some(path), &["branch", "-d", "--", &branch])?;
    }

    if push {
        let remote = default_remote(app, repo_path);
        run_git(Some(app), Some(path), &["push", "--progress", &remote, &config.develop])?;
        if kind != "feature" {
            run_git(
                Some(app),
                Some(path),
                &["push", "--progress", &remote, &config.production],
            )?;
            if tag {
                let tag_name = version_tag(&config.version_tag_prefix, strip_prefix(prefix, &branch));
                run_git(Some(app), Some(path), &["push", "--progress", &remote, &tag_name])?;
            }
        }
    }

    get_status(app, repo_path)
}

fn require_initialized(app: &AppHandle, repo_path: &str) -> Result<GitFlowConfig, CommandError> {
    let config = read_config(app, Path::new(repo_path));
    if !config.initialized {
        return Err(CommandError {
            title: "Git Flow is not initialized".into(),
            message: "Initialize Git Flow for this repository first.".into(),
            raw: String::new(),
        });
    }
    Ok(config)
}

fn prefix_for<'a>(config: &'a GitFlowConfig, kind: &str) -> Result<&'a str, CommandError> {
    match normalize_kind(kind)? {
        "feature" => Ok(&config.feature_prefix),
        "release" => Ok(&config.release_prefix),
        "hotfix" => Ok(&config.hotfix_prefix),
        _ => unreachable!(),
    }
}

fn base_for(config: &GitFlowConfig, kind: &str) -> Result<String, CommandError> {
    match normalize_kind(kind)? {
        "hotfix" => Ok(config.production.clone()),
        _ => Ok(config.develop.clone()),
    }
}

fn infer_kind(config: &GitFlowConfig, branch: &str) -> Result<&'static str, CommandError> {
    if branch.starts_with(&config.feature_prefix) {
        Ok("feature")
    } else if branch.starts_with(&config.release_prefix) {
        Ok("release")
    } else if branch.starts_with(&config.hotfix_prefix) {
        Ok("hotfix")
    } else {
        Err(CommandError {
            title: "Not a Git Flow branch".into(),
            message: format!("{branch} is not a feature, release, or hotfix branch."),
            raw: branch.to_string(),
        })
    }
}

fn normalize_kind(kind: &str) -> Result<&'static str, CommandError> {
    match kind.trim().to_ascii_lowercase().as_str() {
        "feature" => Ok("feature"),
        "release" => Ok("release"),
        "hotfix" => Ok("hotfix"),
        _ => Err(CommandError {
            title: "Unknown Git Flow type".into(),
            message: "Use feature, release, or hotfix.".into(),
            raw: kind.to_string(),
        }),
    }
}

fn flow_branch_name(prefix: &str, name: &str) -> Result<String, CommandError> {
    let trimmed = name.trim().trim_matches('/');
    require_branch_name(trimmed, "Name required")?;
    let suffix = strip_prefix(prefix, trimmed);
    if suffix.is_empty() {
        return Err(CommandError {
            title: "Name required".into(),
            message: "Enter a name after the Git Flow prefix.".into(),
            raw: String::new(),
        });
    }
    Ok(format!("{prefix}{suffix}"))
}

fn strip_prefix<'a>(prefix: &str, name: &'a str) -> &'a str {
    name.strip_prefix(prefix).unwrap_or(name)
}

fn version_tag(prefix: &str, name: &str) -> String {
    if prefix.is_empty() || name.starts_with(prefix) {
        name.to_string()
    } else {
        format!("{prefix}{name}")
    }
}

fn switch_to(app: &AppHandle, path: &Path, name: &str) -> Result<(), CommandError> {
    run_git(Some(app), Some(path), &["switch", "--", name])?;
    Ok(())
}

fn merge_no_ff(app: &AppHandle, path: &Path, name: &str) -> Result<(), CommandError> {
    run_git(
        Some(app),
        Some(path),
        &["merge", "--no-ff", "--no-edit", "--", name],
    )?;
    Ok(())
}

fn default_remote(app: &AppHandle, repo_path: &str) -> String {
    ops::list_remotes(app, repo_path)
        .ok()
        .and_then(|remotes| {
            remotes
                .iter()
                .find(|remote| remote.name == "origin")
                .or_else(|| remotes.first())
                .map(|remote| remote.name.clone())
        })
        .unwrap_or_else(|| "origin".into())
}

fn config_get(app: &AppHandle, repo_path: &Path, key: &str) -> String {
    run_git(Some(app), Some(repo_path), &["config", "--local", "--get", key])
        .map(|out| out.stdout.trim().to_string())
        .unwrap_or_default()
}

fn config_set(app: &AppHandle, repo_path: &Path, key: &str, value: &str) -> Result<(), CommandError> {
    run_git(Some(app), Some(repo_path), &["config", "--local", key, value])?;
    Ok(())
}

fn normalize_prefix(value: &str, fallback: &str) -> String {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        return fallback.to_string();
    }
    if trimmed.ends_with('/') {
        trimmed.to_string()
    } else {
        format!("{trimmed}/")
    }
}

fn require_branch_name(value: &str, title: &str) -> Result<(), CommandError> {
    if value.trim().is_empty() {
        return Err(CommandError {
            title: title.into(),
            message: "Enter a branch name.".into(),
            raw: String::new(),
        });
    }
    Ok(())
}
