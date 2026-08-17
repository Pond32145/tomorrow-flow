use crate::git::{configure_hidden_console, run_git, run_git_with_input};
use crate::models::{AccountsState, CommandError, HostingAccount, SshKeyInfo};
use std::fs;
#[cfg(not(windows))]
use std::path::Path;
use std::path::PathBuf;
use std::process::Command;
use tauri::{AppHandle, Manager};

pub fn list_accounts(app: &AppHandle) -> Result<AccountsState, CommandError> {
    let (helper, helper_label) = ensure_credential_helper(app)?;
    Ok(AccountsState {
        helper,
        helper_label,
        accounts: load_accounts(app)?,
    })
}

pub fn save_account(
    app: &AppHandle,
    provider: String,
    host: String,
    username: String,
    token: String,
) -> Result<AccountsState, CommandError> {
    let host = normalize_host(&host);
    let username = username.trim().to_string();
    let token = token.trim().to_string();
    if host.is_empty() || username.is_empty() || token.is_empty() {
        return Err(CommandError {
            title: "Account details required".into(),
            message: "Enter the host, username, and a personal access token.".into(),
            raw: String::new(),
        });
    }

    ensure_credential_helper(app)?;
    let payload = format!("protocol=https\nhost={host}\nusername={username}\npassword={token}\n\n");
    run_git_with_input(Some(app), None, &["credential", "approve"], &payload).map_err(CommandError::from)?;

    let mut accounts = load_accounts(app)?;
    let id = format!("https:{host}:{username}");
    accounts.retain(|item| item.id != id);
    accounts.push(HostingAccount {
        id,
        provider: provider.trim().to_lowercase(),
        host,
        username,
        protocol: "https".into(),
    });
    save_accounts(app, &accounts)?;
    list_accounts(app)
}

pub fn delete_account(app: &AppHandle, id: String) -> Result<AccountsState, CommandError> {
    let mut accounts = load_accounts(app)?;
    if let Some(account) = accounts.iter().find(|item| item.id == id).cloned() {
        let payload = format!(
            "protocol=https\nhost={}\nusername={}\n\n",
            account.host, account.username
        );
        let _ = run_git_with_input(Some(app), None, &["credential", "reject"], &payload);
    }
    accounts.retain(|item| item.id != id);
    save_accounts(app, &accounts)?;
    list_accounts(app)
}

pub fn list_ssh_keys() -> Result<Vec<SshKeyInfo>, CommandError> {
    let dir = ssh_dir()?;
    if !dir.exists() {
        return Ok(Vec::new());
    }
    let mut keys = Vec::new();
    let entries = fs::read_dir(&dir).map_err(|err| io_error("Could not read SSH keys", err))?;
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|ext| ext.to_str()) != Some("pub") {
            continue;
        }
        let public_key = fs::read_to_string(&path).unwrap_or_default();
        keys.push(SshKeyInfo {
            name: path
                .file_stem()
                .map(|name| name.to_string_lossy().into_owned())
                .unwrap_or_else(|| "key".into()),
            path: path.to_string_lossy().into_owned(),
            public_key: public_key.trim().to_string(),
        });
    }
    keys.sort_by(|left, right| left.name.cmp(&right.name));
    Ok(keys)
}

pub fn generate_ssh_key(comment: String) -> Result<Vec<SshKeyInfo>, CommandError> {
    let dir = ssh_dir()?;
    fs::create_dir_all(&dir).map_err(|err| io_error("Could not create .ssh", err))?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(&dir, fs::Permissions::from_mode(0o700));
    }

    let mut path = dir.join("id_ed25519");
    if path.exists() {
        path = dir.join("id_ed25519_tomorrow_flow");
    }
    if path.exists() {
        return Err(CommandError {
            title: "SSH key already exists".into(),
            message: "An Ed25519 key is already on this machine. Copy the public key to GitHub or GitLab instead of creating another one.".into(),
            raw: path.display().to_string(),
        });
    }

    let comment = if comment.trim().is_empty() {
        "tomorrow-flow".to_string()
    } else {
        comment.trim().to_string()
    };
    let mut cmd = Command::new("ssh-keygen");
    cmd.args(["-t", "ed25519", "-C", &comment, "-f"])
        .arg(&path)
        .args(["-N", ""]);
    configure_hidden_console(&mut cmd);
    let status = cmd.status().map_err(|err| CommandError {
            title: "Could not generate SSH key".into(),
            message: "ssh-keygen is not available. Install OpenSSH and try again.".into(),
            raw: err.to_string(),
        })?;
    if !status.success() {
        return Err(CommandError {
            title: "Could not generate SSH key".into(),
            message: "ssh-keygen failed.".into(),
            raw: String::new(),
        });
    }
    let _ = add_ssh_key_to_agent(path.to_string_lossy().into_owned());
    list_ssh_keys()
}

pub fn add_ssh_key_to_agent(path: String) -> Result<(), CommandError> {
    let key = PathBuf::from(path.trim());
    let private = if key.extension().and_then(|ext| ext.to_str()) == Some("pub") {
        key.with_extension("")
    } else {
        key
    };
    if !private.exists() {
        return Err(CommandError {
            title: "SSH key not found".into(),
            message: "Tomorrow Flow could not find that private key.".into(),
            raw: private.display().to_string(),
        });
    }
    let mut cmd = Command::new("ssh-add");
    cmd.arg(&private);
    configure_hidden_console(&mut cmd);
    let status = cmd.status().map_err(|err| CommandError {
            title: "Could not add SSH key".into(),
            message: "ssh-add is not available. Start the SSH agent and try again.".into(),
            raw: err.to_string(),
        })?;
    if !status.success() {
        return Err(CommandError {
            title: "Could not add SSH key".into(),
            message: "The SSH agent rejected the key. Unlock it in GNOME Keyring, then try again.".into(),
            raw: private.display().to_string(),
        });
    }
    Ok(())
}

fn ensure_credential_helper(app: &AppHandle) -> Result<(String, String), CommandError> {
    let current = run_git(Some(app), None, &["config", "--global", "--get", "credential.helper"])
        .map(|result| result.stdout.trim().to_string())
        .unwrap_or_default();
    if !current.is_empty() {
        return Ok((current.clone(), helper_label(&current)));
    }

    let (helper, label) = detect_helper(app)?;
    run_git(
        Some(app),
        None,
        &["config", "--global", "credential.helper", &helper],
    )
    .map_err(CommandError::from)?;
    Ok((helper, label))
}

fn detect_helper(app: &AppHandle) -> Result<(String, String), CommandError> {
    #[cfg(windows)]
    {
        let _ = app;
        return Ok(("manager".into(), "Windows Credential Manager".into()));
    }

    #[cfg(not(windows))]
    {
        if let Ok(result) = run_git(Some(app), None, &["--exec-path"]) {
            let libsecret = Path::new(result.stdout.trim()).join("git-credential-libsecret");
            if libsecret.is_file() {
                return Ok((
                    libsecret.to_string_lossy().into_owned(),
                    "GNOME Keyring (libsecret)".into(),
                ));
            }
        }
        Ok((
            "store".into(),
            "Git credential store (~/.git-credentials)".into(),
        ))
    }
}

fn helper_label(helper: &str) -> String {
    let lower = helper.to_lowercase();
    if lower.contains("libsecret") {
        "GNOME Keyring (libsecret)".into()
    } else if lower.contains("manager") || lower.contains("wincred") {
        "Windows Credential Manager".into()
    } else if lower.contains("osxkeychain") {
        "macOS Keychain".into()
    } else if lower == "store" {
        "Git credential store (~/.git-credentials)".into()
    } else {
        helper.to_string()
    }
}

fn load_accounts(app: &AppHandle) -> Result<Vec<HostingAccount>, CommandError> {
    let path = accounts_path(app)?;
    if !path.exists() {
        return Ok(Vec::new());
    }
    let data = fs::read_to_string(&path).unwrap_or_default();
    Ok(serde_json::from_str(&data).unwrap_or_default())
}

fn save_accounts(app: &AppHandle, accounts: &[HostingAccount]) -> Result<(), CommandError> {
    let path = accounts_path(app)?;
    let data = serde_json::to_string_pretty(accounts).map_err(|err| CommandError {
        title: "Could not save accounts".into(),
        message: "Tomorrow Flow could not serialize hosting accounts.".into(),
        raw: err.to_string(),
    })?;
    fs::write(&path, data).map_err(|err| io_error("Could not write accounts", err))?;
    Ok(())
}

fn accounts_path(app: &AppHandle) -> Result<PathBuf, CommandError> {
    let dir = app.path().app_data_dir().map_err(|err| CommandError {
        title: "Could not read application data".into(),
        message: "Tomorrow Flow could not access its application data directory.".into(),
        raw: err.to_string(),
    })?;
    if !dir.exists() {
        fs::create_dir_all(&dir).map_err(|err| io_error("Could not create application data", err))?;
    }
    Ok(dir.join("accounts.json"))
}

fn ssh_dir() -> Result<PathBuf, CommandError> {
    let home = std::env::var_os("HOME")
        .or_else(|| std::env::var_os("USERPROFILE"))
        .ok_or_else(|| CommandError {
            title: "Home folder not found".into(),
            message: "Tomorrow Flow could not locate your home directory.".into(),
            raw: String::new(),
        })?;
    Ok(PathBuf::from(home).join(".ssh"))
}

fn normalize_host(value: &str) -> String {
    value
        .trim()
        .trim_start_matches("https://")
        .trim_start_matches("http://")
        .trim_end_matches('/')
        .split('/')
        .next()
        .unwrap_or_default()
        .to_string()
}

fn io_error(message: &str, err: std::io::Error) -> CommandError {
    CommandError {
        title: "Accounts failed".into(),
        message: message.into(),
        raw: err.to_string(),
    }
}
