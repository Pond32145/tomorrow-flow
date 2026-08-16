mod commands;
mod git;
mod models;
mod repository;
mod settings;

use commands as git_commands;
use tauri::AppHandle;

async fn run_blocking<T, F>(task: F) -> Result<T, models::CommandError>
where
    T: Send + 'static,
    F: FnOnce() -> Result<T, models::CommandError> + Send + 'static,
{
    tauri::async_runtime::spawn_blocking(task)
        .await
        .unwrap_or_else(|err| {
            Err(models::CommandError {
                title: "Git task failed".into(),
                message: "Tomorrow Flow could not finish a Git operation.".into(),
                raw: err.to_string(),
            })
        })
}

#[tauri::command]
fn get_platform() -> models::PlatformInfo {
    git_commands::get_platform()
}

#[tauri::command]
async fn list_recent_repositories(
    app: AppHandle,
) -> Result<Vec<models::RecentRepository>, models::CommandError> {
    run_blocking(move || git_commands::list_recent(&app)).await
}

#[tauri::command]
async fn open_repository(
    app: AppHandle,
    path: String,
) -> Result<models::RepositoryInfo, models::CommandError> {
    run_blocking(move || git_commands::open_repository(&app, &path)).await
}

#[tauri::command]
async fn remove_recent_repository(
    app: AppHandle,
    path: String,
) -> Result<Vec<models::RecentRepository>, models::CommandError> {
    run_blocking(move || git_commands::remove_recent(&app, &path)).await
}

#[tauri::command]
async fn clone_repository(
    app: AppHandle,
    url: String,
    destination: String,
) -> Result<models::RepositoryInfo, models::CommandError> {
    run_blocking(move || git_commands::clone_repository(&app, &url, &destination)).await
}

#[tauri::command]
async fn get_status(app: AppHandle, path: String) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::get_status(&app, &path)).await
}

#[tauri::command]
async fn stage_files(
    app: AppHandle,
    path: String,
    paths: Vec<String>,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::stage_files(&app, &path, &paths)).await
}

#[tauri::command]
async fn unstage_files(
    app: AppHandle,
    path: String,
    paths: Vec<String>,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::unstage_files(&app, &path, &paths)).await
}

#[tauri::command]
async fn discard_files(
    app: AppHandle,
    path: String,
    paths: Vec<String>,
    mode: String,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::discard_files(&app, &path, &paths, &mode)).await
}

#[tauri::command]
async fn stage_all(app: AppHandle, path: String) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::stage_all(&app, &path)).await
}

#[tauri::command]
async fn unstage_all(app: AppHandle, path: String) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::unstage_all(&app, &path)).await
}

#[tauri::command]
async fn commit(
    app: AppHandle,
    path: String,
    message: String,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::commit(&app, &path, &message)).await
}

#[tauri::command]
async fn get_commits(
    app: AppHandle,
    path: String,
    skip: u32,
    limit: u32,
) -> Result<Vec<models::CommitSummary>, models::CommandError> {
    run_blocking(move || git_commands::get_commits(&app, &path, skip, limit)).await
}

#[tauri::command]
async fn get_commit_detail(
    app: AppHandle,
    path: String,
    sha: String,
) -> Result<models::CommitDetail, models::CommandError> {
    run_blocking(move || git_commands::get_commit_detail(&app, &path, &sha)).await
}

#[tauri::command]
async fn get_working_diff(
    app: AppHandle,
    path: String,
    file_path: String,
    staged: bool,
) -> Result<Vec<models::FileDiff>, models::CommandError> {
    run_blocking(move || git_commands::get_working_diff(&app, &path, &file_path, staged)).await
}

#[tauri::command]
async fn get_commit_diff(
    app: AppHandle,
    path: String,
    sha: String,
    file_path: String,
) -> Result<Vec<models::FileDiff>, models::CommandError> {
    run_blocking(move || git_commands::get_commit_diff(&app, &path, &sha, &file_path)).await
}

#[tauri::command]
async fn reveal_path(path: String) -> Result<(), models::CommandError> {
    run_blocking(move || git_commands::reveal_path(&path)).await
}

#[tauri::command]
async fn checkout_branch(
    app: AppHandle,
    path: String,
    name: String,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::ops::checkout_branch(&app, &path, &name)).await
}

#[tauri::command]
async fn track_branch(
    app: AppHandle,
    path: String,
    name: String,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::ops::track_branch(&app, &path, &name)).await
}

#[tauri::command]
async fn create_branch(
    app: AppHandle,
    path: String,
    name: String,
    checkout: bool,
    start_point: Option<String>,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || {
        git_commands::ops::create_branch(&app, &path, &name, checkout, start_point.as_deref())
    })
    .await
}

#[tauri::command]
async fn rename_branch(
    app: AppHandle,
    path: String,
    old_name: String,
    new_name: String,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::ops::rename_branch(&app, &path, &old_name, &new_name)).await
}

#[tauri::command]
async fn delete_branch(
    app: AppHandle,
    path: String,
    name: String,
    force: bool,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::ops::delete_branch(&app, &path, &name, force)).await
}

#[tauri::command]
async fn fetch(app: AppHandle, path: String) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::ops::fetch(&app, &path)).await
}

#[tauri::command]
async fn pull(
    app: AppHandle,
    path: String,
    rebase: Option<bool>,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::ops::pull(&app, &path, rebase.unwrap_or(false))).await
}

#[tauri::command]
async fn push(
    app: AppHandle,
    path: String,
    force: Option<bool>,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::ops::push(&app, &path, force.unwrap_or(false))).await
}

#[tauri::command]
async fn merge_branch(
    app: AppHandle,
    path: String,
    name: String,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::ops::merge_branch(&app, &path, &name)).await
}

#[tauri::command]
async fn rebase_onto(
    app: AppHandle,
    path: String,
    name: String,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::ops::rebase_onto(&app, &path, &name)).await
}

#[tauri::command]
async fn abort_merge(app: AppHandle, path: String) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::ops::abort_merge(&app, &path)).await
}

#[tauri::command]
async fn abort_rebase(app: AppHandle, path: String) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::ops::abort_rebase(&app, &path)).await
}

#[tauri::command]
async fn abort_cherry_pick(
    app: AppHandle,
    path: String,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::ops::abort_cherry_pick(&app, &path)).await
}

#[tauri::command]
async fn abort_revert(app: AppHandle, path: String) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::ops::abort_revert(&app, &path)).await
}

#[tauri::command]
async fn get_graph(
    app: AppHandle,
    path: String,
    skip: u32,
    limit: u32,
) -> Result<Vec<models::GraphCommit>, models::CommandError> {
    run_blocking(move || git_commands::ops::get_graph(&app, &path, skip, limit)).await
}

#[tauri::command]
async fn stash_save(
    app: AppHandle,
    path: String,
    message: String,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::ops::stash_save(&app, &path, &message)).await
}

#[tauri::command]
async fn stash_list(
    app: AppHandle,
    path: String,
) -> Result<Vec<models::StashEntry>, models::CommandError> {
    run_blocking(move || git_commands::ops::stash_list(&app, &path)).await
}

#[tauri::command]
async fn stash_apply(
    app: AppHandle,
    path: String,
    selector: String,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::ops::stash_apply(&app, &path, &selector)).await
}

#[tauri::command]
async fn stash_pop(
    app: AppHandle,
    path: String,
    selector: String,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::ops::stash_pop(&app, &path, &selector)).await
}

#[tauri::command]
async fn stash_drop(
    app: AppHandle,
    path: String,
    selector: String,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::ops::stash_drop(&app, &path, &selector)).await
}

#[tauri::command]
async fn create_tag(
    app: AppHandle,
    path: String,
    name: String,
    sha: Option<String>,
    message: Option<String>,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || {
        git_commands::ops::create_tag(&app, &path, &name, sha.as_deref(), message.as_deref())
    })
    .await
}

#[tauri::command]
async fn delete_tag(
    app: AppHandle,
    path: String,
    name: String,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::ops::delete_tag(&app, &path, &name)).await
}

#[tauri::command]
async fn list_remotes(
    app: AppHandle,
    path: String,
) -> Result<Vec<models::RemoteInfo>, models::CommandError> {
    run_blocking(move || git_commands::ops::list_remotes(&app, &path)).await
}

#[tauri::command]
async fn add_remote(
    app: AppHandle,
    path: String,
    name: String,
    url: String,
) -> Result<Vec<models::RemoteInfo>, models::CommandError> {
    run_blocking(move || git_commands::ops::add_remote(&app, &path, &name, &url)).await
}

#[tauri::command]
async fn remove_remote(
    app: AppHandle,
    path: String,
    name: String,
) -> Result<Vec<models::RemoteInfo>, models::CommandError> {
    run_blocking(move || git_commands::ops::remove_remote(&app, &path, &name)).await
}

#[tauri::command]
async fn compare_branches(
    app: AppHandle,
    path: String,
    from: String,
    to: String,
) -> Result<Vec<models::CommitSummary>, models::CommandError> {
    run_blocking(move || git_commands::ops::compare_branches(&app, &path, &from, &to)).await
}

#[tauri::command]
async fn cherry_pick(
    app: AppHandle,
    path: String,
    sha: String,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::ops::cherry_pick(&app, &path, &sha)).await
}

#[tauri::command]
async fn revert_commit(
    app: AppHandle,
    path: String,
    sha: String,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::ops::revert(&app, &path, &sha)).await
}

#[tauri::command]
async fn search_repository(
    app: AppHandle,
    path: String,
    query: String,
) -> Result<models::SearchResults, models::CommandError> {
    run_blocking(move || git_commands::ops::search(&app, &path, &query)).await
}

#[tauri::command]
async fn get_identity(
    app: AppHandle,
    path: Option<String>,
) -> Result<models::GitIdentity, models::CommandError> {
    run_blocking(move || git_commands::ops::get_identity(&app, path.as_deref())).await
}

#[tauri::command]
async fn set_identity(
    app: AppHandle,
    user_name: String,
    user_email: String,
    default_branch: String,
) -> Result<models::GitIdentity, models::CommandError> {
    run_blocking(move || git_commands::ops::set_identity(&app, &user_name, &user_email, &default_branch))
        .await
}

#[tauri::command]
async fn get_settings(app: AppHandle) -> Result<models::AppSettings, models::CommandError> {
    run_blocking(move || git_commands::ops::get_settings(&app)).await
}

#[tauri::command]
async fn save_settings(
    app: AppHandle,
    settings: models::AppSettings,
) -> Result<models::AppSettings, models::CommandError> {
    run_blocking(move || git_commands::ops::save_settings(&app, settings)).await
}

#[tauri::command]
async fn list_accounts(app: AppHandle) -> Result<models::AccountsState, models::CommandError> {
    run_blocking(move || git_commands::accounts::list_accounts(&app)).await
}

#[tauri::command]
async fn save_account(
    app: AppHandle,
    provider: String,
    host: String,
    username: String,
    token: String,
) -> Result<models::AccountsState, models::CommandError> {
    run_blocking(move || git_commands::accounts::save_account(&app, provider, host, username, token)).await
}

#[tauri::command]
async fn delete_account(app: AppHandle, id: String) -> Result<models::AccountsState, models::CommandError> {
    run_blocking(move || git_commands::accounts::delete_account(&app, id)).await
}

#[tauri::command]
async fn list_ssh_keys() -> Result<Vec<models::SshKeyInfo>, models::CommandError> {
    run_blocking(git_commands::accounts::list_ssh_keys).await
}

#[tauri::command]
async fn generate_ssh_key(comment: String) -> Result<Vec<models::SshKeyInfo>, models::CommandError> {
    run_blocking(move || git_commands::accounts::generate_ssh_key(comment)).await
}

#[tauri::command]
async fn add_ssh_key_to_agent(path: String) -> Result<(), models::CommandError> {
    run_blocking(move || git_commands::accounts::add_ssh_key_to_agent(path)).await
}

#[tauri::command]
async fn get_git_flow(
    app: AppHandle,
    path: String,
) -> Result<models::GitFlowConfig, models::CommandError> {
    run_blocking(move || Ok(git_commands::flow::read_config(&app, std::path::Path::new(&path)))).await
}

#[tauri::command]
async fn init_git_flow(
    app: AppHandle,
    path: String,
    config: models::GitFlowConfig,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::flow::init_git_flow(&app, &path, config)).await
}

#[tauri::command]
async fn start_git_flow(
    app: AppHandle,
    path: String,
    kind: String,
    name: String,
    start_point: Option<String>,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || {
        git_commands::flow::start_git_flow(&app, &path, &kind, &name, start_point.as_deref())
    })
    .await
}

#[tauri::command]
async fn finish_git_flow(
    app: AppHandle,
    path: String,
    kind: String,
    name: String,
    delete_branch: bool,
    push: bool,
    tag: bool,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || {
        git_commands::flow::finish_git_flow(&app, &path, &kind, &name, delete_branch, push, tag)
    })
    .await
}

#[tauri::command]
async fn init_repository(
    app: AppHandle,
    path: String,
) -> Result<models::RepositoryInfo, models::CommandError> {
    run_blocking(move || git_commands::extra::init_repository(&app, &path)).await
}

#[tauri::command]
async fn ignore_paths(
    app: AppHandle,
    path: String,
    paths: Vec<String>,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::extra::ignore_paths(&app, &path, &paths)).await
}

#[tauri::command]
async fn amend_commit(
    app: AppHandle,
    path: String,
    message: String,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::extra::amend_commit(&app, &path, &message)).await
}

#[tauri::command]
async fn undo_commit(app: AppHandle, path: String) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::extra::undo_commit(&app, &path)).await
}

#[tauri::command]
async fn continue_operation(
    app: AppHandle,
    path: String,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::extra::continue_operation(&app, &path)).await
}

#[tauri::command]
async fn take_conflict(
    app: AppHandle,
    path: String,
    file_path: String,
    side: String,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::extra::take_conflict(&app, &path, &file_path, &side)).await
}

#[tauri::command]
async fn delete_remote_branch(
    app: AppHandle,
    path: String,
    name: String,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::extra::delete_remote_branch(&app, &path, &name)).await
}

#[tauri::command]
async fn apply_hunk(
    app: AppHandle,
    path: String,
    patch: String,
    reverse: bool,
) -> Result<models::RepoStatus, models::CommandError> {
    run_blocking(move || git_commands::extra::apply_hunk(&app, &path, &patch, reverse)).await
}

#[tauri::command]
async fn open_terminal(path: String) -> Result<(), models::CommandError> {
    run_blocking(move || git_commands::extra::open_terminal(&path)).await
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .invoke_handler(tauri::generate_handler![
            get_platform,
            list_recent_repositories,
            open_repository,
            remove_recent_repository,
            clone_repository,
            get_status,
            stage_files,
            unstage_files,
            discard_files,
            stage_all,
            unstage_all,
            commit,
            get_commits,
            get_commit_detail,
            get_working_diff,
            get_commit_diff,
            reveal_path,
            checkout_branch,
            track_branch,
            create_branch,
            rename_branch,
            delete_branch,
            fetch,
            pull,
            push,
            merge_branch,
            rebase_onto,
            abort_merge,
            abort_rebase,
            abort_cherry_pick,
            abort_revert,
            get_graph,
            stash_save,
            stash_list,
            stash_apply,
            stash_pop,
            stash_drop,
            create_tag,
            delete_tag,
            list_remotes,
            add_remote,
            remove_remote,
            compare_branches,
            cherry_pick,
            revert_commit,
            search_repository,
            get_identity,
            set_identity,
            get_settings,
            save_settings,
            list_accounts,
            save_account,
            delete_account,
            list_ssh_keys,
            generate_ssh_key,
            add_ssh_key_to_agent,
            get_git_flow,
            init_git_flow,
            start_git_flow,
            finish_git_flow,
            init_repository,
            ignore_paths,
            amend_commit,
            undo_commit,
            continue_operation,
            take_conflict,
            delete_remote_branch,
            apply_hunk,
            open_terminal,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Tomorrow Flow");
}
