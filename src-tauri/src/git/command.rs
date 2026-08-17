use super::error::{map_git_error, GitError};
use super::progress::{parse_git_progress, take_progress_chunks};
use crate::models::{GitOutputEvent, GitProgressEvent};
use std::env;
use std::ffi::OsString;
use std::io::{BufReader, Read, Write};
use std::path::{Path, PathBuf};
use std::process::{ChildStderr, Command, Stdio};
use std::thread;
use std::time::Instant;
use tauri::{AppHandle, Emitter};

pub struct GitResult {
    pub stdout: String,
    pub stderr: String,
    pub success: bool,
    pub duration_ms: u64,
    pub command: String,
}

pub fn resolve_git(app: Option<&AppHandle>) -> PathBuf {
    if let Some(app) = app {
        if let Ok(settings) = crate::settings::load(app) {
            let custom = settings.git_executable.trim();
            if !custom.is_empty() {
                return PathBuf::from(custom);
            }
        }
    }
    prefer_quiet_git(git_executable())
}

pub fn git_executable() -> PathBuf {
    if let Ok(custom) = env::var("TOMORROW_FLOW_GIT") {
        let path = PathBuf::from(custom);
        if !path.as_os_str().is_empty() {
            return prefer_quiet_git(path);
        }
    }

    let binary = default_git_binary();
    if let Some(found) = search_path(binary) {
        return prefer_quiet_git(found);
    }

    #[cfg(windows)]
    if let Some(found) = windows_git_fallbacks() {
        return found;
    }

    PathBuf::from(binary)
}

/// If PATH resolved to Git\cmd\git.exe, prefer the quieter bin/mingw64 binary next to it.
fn prefer_quiet_git(path: PathBuf) -> PathBuf {
    #[cfg(windows)]
    {
        let is_cmd_launcher = path
            .file_name()
            .and_then(|name| name.to_str())
            .is_some_and(|name| name.eq_ignore_ascii_case("git.exe"))
            && path
                .parent()
                .and_then(|parent| parent.file_name())
                .and_then(|name| name.to_str())
                .is_some_and(|name| name.eq_ignore_ascii_case("cmd"));
        if is_cmd_launcher {
            if let Some(git_root) = path.parent().and_then(|cmd| cmd.parent()) {
                for parts in [&["mingw64", "bin", "git.exe"][..], &["bin", "git.exe"][..]] {
                    let mut candidate = git_root.to_path_buf();
                    for part in parts {
                        candidate.push(part);
                    }
                    if candidate.is_file() {
                        return candidate;
                    }
                }
            }
        }
    }
    path
}

pub fn default_git_binary() -> &'static str {
    if cfg!(windows) {
        "git.exe"
    } else {
        "git"
    }
}

fn search_path(binary: &str) -> Option<PathBuf> {
    let path_os = env::var_os("PATH")?;
    for dir in env::split_paths(&path_os) {
        let candidate = dir.join(binary);
        if candidate.is_file() {
            return Some(candidate);
        }
    }
    None
}

#[cfg(windows)]
fn windows_git_fallbacks() -> Option<PathBuf> {
    let mut roots = Vec::new();
    if let Ok(program_files) = env::var("ProgramFiles") {
        roots.push(PathBuf::from(program_files).join("Git"));
    }
    if let Ok(program_files_x86) = env::var("ProgramFiles(x86)") {
        roots.push(PathBuf::from(program_files_x86).join("Git"));
    }
    if let Ok(local_app_data) = env::var("LOCALAPPDATA") {
        roots.push(PathBuf::from(local_app_data).join("Programs").join("Git"));
    }

    // Prefer bin/ over cmd/: Git\cmd\git.exe is a console launcher that flashes windows
    // when spawned from a GUI app without CREATE_NO_WINDOW.
    let relatives: &[&[&str]] = &[
        &["mingw64", "bin", "git.exe"],
        &["bin", "git.exe"],
        &["cmd", "git.exe"],
    ];
    for root in roots {
        for parts in relatives {
            let mut candidate = root.clone();
            for part in *parts {
                candidate.push(part);
            }
            if candidate.is_file() {
                return Some(candidate);
            }
        }
    }

    None
}

/// Hide console windows when a GUI app spawns console-subsystem tools (git, ssh, …).
/// Without this, Windows allocates a visible conhost for every spawn — Fork/SourceTree
/// avoid that with the same CREATE_NO_WINDOW flag.
pub fn configure_hidden_console(cmd: &mut Command) {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    let _ = cmd;
}

pub fn run_git(app: Option<&AppHandle>, cwd: Option<&Path>, args: &[&str]) -> Result<GitResult, GitError> {
    run_git_os(app, cwd, args.iter().map(OsString::from).collect())
}

pub fn run_git_os(
    app: Option<&AppHandle>,
    cwd: Option<&Path>,
    args: Vec<OsString>,
) -> Result<GitResult, GitError> {
    let exe = resolve_git(app);
    let started = Instant::now();
    let display_args: Vec<String> = args
        .iter()
        .map(|arg| arg.to_string_lossy().into_owned())
        .collect();
    let command = display_git_command(&display_args);

    let mut cmd = Command::new(&exe);
    cmd.args(&args)
        .stdin(Stdio::null())
        .env("GIT_TERMINAL_PROMPT", "0")
        .env("GIT_OPTIONAL_LOCKS", "0")
        .env("GIT_FLUSH", "1");
    configure_hidden_console(&mut cmd);
    apply_credential_env(&mut cmd);

    if let Some(dir) = cwd {
        cmd.current_dir(dir);
    }

    if is_network_command(&display_args) {
        if let Some(app) = app {
            let _ = app.emit(
                "git-progress",
                GitProgressEvent {
                    percent: 0,
                    phase: "Connecting".into(),
                    detail: command.clone(),
                },
            );
        }
    }

    let mut child = cmd
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(GitError::from)?;
    let stdout_pipe = child.stdout.take();
    let stderr_pipe = child.stderr.take();
    let progress_app = app.cloned();

    let stdout_thread = thread::spawn(move || {
        let mut stdout = String::new();
        if let Some(pipe) = stdout_pipe {
            let _ = BufReader::new(pipe).read_to_string(&mut stdout);
        }
        stdout
    });
    let stderr_thread = thread::spawn(move || read_stderr_with_progress(stderr_pipe, progress_app));

    let status = child.wait().map_err(GitError::from)?;
    let stdout = stdout_thread.join().unwrap_or_default();
    let stderr = stderr_thread.join().unwrap_or_default();
    let duration_ms = started.elapsed().as_millis() as u64;
    let success = status.success();

    let result = GitResult {
        stdout,
        stderr,
        success,
        duration_ms,
        command,
    };

    emit_git_output(app, &display_args, &result);

    if !result.success {
        let operation = git_verb(&display_args).unwrap_or("command");
        return Err(map_git_error(operation, &result.stderr, &result.stdout));
    }

    Ok(result)
}

pub fn run_git_with_input(
    app: Option<&AppHandle>,
    cwd: Option<&Path>,
    args: &[&str],
    input: &str,
) -> Result<GitResult, GitError> {
    let exe = resolve_git(app);
    let display_args: Vec<String> = args.iter().map(|arg| (*arg).to_string()).collect();
    let command = display_git_command(&display_args);
    let started = Instant::now();
    let mut cmd = Command::new(&exe);
    cmd.args(args)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .env("GIT_TERMINAL_PROMPT", "0")
        .env("GIT_OPTIONAL_LOCKS", "0");
    configure_hidden_console(&mut cmd);
    apply_credential_env(&mut cmd);
    if let Some(dir) = cwd {
        cmd.current_dir(dir);
    }

    let mut child = cmd.spawn().map_err(GitError::from)?;
    if let Some(mut stdin) = child.stdin.take() {
        stdin.write_all(input.as_bytes()).map_err(GitError::from)?;
    }
    let output = child.wait_with_output().map_err(GitError::from)?;
    let result = GitResult {
        stdout: String::from_utf8_lossy(&output.stdout).into_owned(),
        stderr: String::from_utf8_lossy(&output.stderr).into_owned(),
        success: output.status.success(),
        duration_ms: started.elapsed().as_millis() as u64,
        command,
    };
    emit_git_output(app, &display_args, &result);
    if !result.success {
        let operation = args.first().copied().unwrap_or("command");
        return Err(map_git_error(operation, &result.stderr, &result.stdout));
    }
    Ok(result)
}

fn apply_credential_env(cmd: &mut Command) {
    if env::var_os("GIT_SSH_COMMAND").is_none() {
        cmd.env("GIT_SSH_COMMAND", "ssh -o ConnectTimeout=20");
    }

    let askpass = env::var_os("SSH_ASKPASS").or_else(detect_askpass);
    let Some(askpass) = askpass else {
        return;
    };
    cmd.env("SSH_ASKPASS", &askpass);
    cmd.env("SSH_ASKPASS_REQUIRE", "prefer");
    if env::var_os("GIT_ASKPASS").is_none() {
        cmd.env("GIT_ASKPASS", &askpass);
    }
}

fn detect_askpass() -> Option<OsString> {
    const CANDIDATES: &[&str] = &[
        "/usr/libexec/openssh/gnome-ssh-askpass",
        "/usr/libexec/seahorse/ssh-askpass",
        "/usr/libexec/openssh/ssh-askpass",
        "/usr/lib/ssh/gnome-ssh-askpass",
        "/usr/bin/ksshaskpass",
        "/usr/bin/ssh-askpass",
        "/usr/bin/lxqt-openssh-askpass",
    ];
    CANDIDATES
        .iter()
        .map(PathBuf::from)
        .find(|path| path.is_file())
        .map(OsString::from)
}

fn emit_git_output(app: Option<&AppHandle>, args: &[String], result: &GitResult) {
    if !should_log_output(args) {
        return;
    }
    let Some(app) = app else {
        return;
    };
    let _ = app.emit(
        "git-output",
        GitOutputEvent {
            command: result.command.clone(),
            stdout: result.stdout.clone(),
            stderr: result.stderr.clone(),
            success: result.success,
            duration_ms: result.duration_ms,
        },
    );
}

fn git_verb(args: &[String]) -> Option<&str> {
    let mut skip_next = false;
    for arg in args {
        if skip_next {
            skip_next = false;
            continue;
        }
        if arg == "-c" {
            skip_next = true;
            continue;
        }
        if arg.starts_with('-') {
            continue;
        }
        return Some(arg.as_str());
    }
    None
}

fn should_log_output(args: &[String]) -> bool {
    match git_verb(args) {
        Some("fetch" | "pull" | "push" | "clone" | "commit" | "merge" | "rebase" | "cherry-pick"
            | "revert" | "checkout" | "switch" | "init" | "add" | "reset" | "restore" | "clean"
            | "apply") => true,
        Some("branch") => {
            let listing = args.iter().any(|arg| {
                arg == "--list" || arg == "-r" || arg == "-a" || arg.starts_with("--format")
            });
            let mutating = args.iter().any(|arg| {
                matches!(arg.as_str(), "-d" | "-D" | "-m" | "--delete" | "--move")
            });
            mutating || !listing
        }
        Some("tag") => !args.iter().any(|arg| arg == "--list" || arg.starts_with("--sort")),
        Some("stash") => args.iter().any(|arg| {
            matches!(arg.as_str(), "push" | "save" | "apply" | "pop" | "drop" | "clear")
        }),
        Some("remote") => args.iter().any(|arg| {
            matches!(arg.as_str(), "add" | "remove" | "rm" | "rename" | "set-url")
        }),
        _ => false,
    }
}

fn display_git_command(args: &[String]) -> String {
    let mut parts = Vec::new();
    let mut skip_next = false;
    for arg in args {
        if skip_next {
            skip_next = false;
            continue;
        }
        if arg == "-c" || arg == "-F" {
            skip_next = true;
            continue;
        }
        if matches!(
            arg.as_str(),
            "--no-status"
                | "--progress"
                | "--porcelain=v2"
                | "--porcelain"
                | "--untracked-files=normal"
                | "--whitespace=nowarn"
                | "-"
        ) {
            continue;
        }
        parts.push(arg.as_str());
    }
    format!("$ git {}", parts.join(" "))
}

fn is_network_command(args: &[String]) -> bool {
    matches!(git_verb(args), Some("fetch" | "pull" | "push" | "clone"))
}

fn read_stderr_with_progress(pipe: Option<ChildStderr>, app: Option<AppHandle>) -> String {
    let Some(pipe) = pipe else {
        return String::new();
    };
    let mut reader = BufReader::new(pipe);
    let mut tmp = [0u8; 2048];
    let mut carry = Vec::new();
    let mut full = String::new();
    let mut last_percent = None;
    let mut last_phase = String::new();

    loop {
        let read = match reader.read(&mut tmp) {
            Ok(0) | Err(_) => break,
            Ok(count) => count,
        };
        carry.extend_from_slice(&tmp[..read]);
        for chunk in take_progress_chunks(&mut carry) {
            append_progress_line(&chunk, &mut full, &app, &mut last_percent, &mut last_phase);
        }
    }
    if !carry.is_empty() {
        append_progress_line(&carry, &mut full, &app, &mut last_percent, &mut last_phase);
    }
    full
}

fn append_progress_line(
    chunk: &[u8],
    full: &mut String,
    app: &Option<AppHandle>,
    last_percent: &mut Option<u32>,
    last_phase: &mut String,
) {
    let line = String::from_utf8_lossy(chunk);
    let trimmed = line.trim();
    if trimmed.is_empty() {
        return;
    }
    full.push_str(trimmed);
    full.push('\n');
    let Some(progress) = parse_git_progress(trimmed) else {
        return;
    };
    if *last_percent == Some(progress.percent) && last_phase == &progress.phase {
        return;
    }
    *last_percent = Some(progress.percent);
    last_phase.clone_from(&progress.phase);
    if let Some(app) = app {
        let _ = app.emit("git-progress", progress);
    }
}

pub fn normalize_repo_path(raw: &str) -> PathBuf {
    let trimmed = raw.trim();

    #[cfg(windows)]
    {
        if trimmed.len() >= 3
            && trimmed.starts_with('/')
            && trimmed.as_bytes().get(2) == Some(&b'/')
        {
            if let Some(drive) = trimmed.chars().nth(1) {
                if drive.is_ascii_alphabetic() {
                    let rest = trimmed[2..].replace('/', "\\");
                    return PathBuf::from(format!("{}:{}", drive.to_ascii_uppercase(), rest));
                }
            }
        }
    }

    PathBuf::from(trimmed)
}

pub fn path_to_string(path: &Path) -> String {
    path.to_string_lossy().into_owned()
}

pub fn repo_name(path: &Path) -> String {
    path.file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .filter(|name| !name.is_empty())
        .unwrap_or_else(|| path_to_string(path))
}
