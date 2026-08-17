use crate::models::CommandError;
use std::fmt;

#[derive(Debug, Clone)]
pub struct GitError {
    pub title: String,
    pub message: String,
    pub raw: String,
}

impl GitError {
    pub fn new(title: impl Into<String>, message: impl Into<String>, raw: impl Into<String>) -> Self {
        Self {
            title: title.into(),
            message: message.into(),
            raw: raw.into(),
        }
    }
}

impl fmt::Display for GitError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}: {}", self.title, self.message)
    }
}

impl From<GitError> for CommandError {
    fn from(value: GitError) -> Self {
        CommandError {
            title: value.title,
            message: value.message,
            raw: value.raw,
        }
    }
}

impl From<std::io::Error> for GitError {
    fn from(value: std::io::Error) -> Self {
        if value.kind() == std::io::ErrorKind::NotFound {
            GitError::new(
                "Git not found",
                "Tomorrow Flow could not find a Git executable. Install Git and make sure it is available on your PATH.",
                value.to_string(),
            )
        } else {
            GitError::new("Git operation failed", value.to_string(), value.to_string())
        }
    }
}

pub fn map_git_error(operation: &str, stderr: &str, stdout: &str) -> GitError {
    let raw = if !stderr.trim().is_empty() {
        stderr.trim().to_string()
    } else {
        stdout.trim().to_string()
    };
    let lower = raw.to_lowercase();

    if lower.contains("not a git repository") {
        return GitError::new(
            "Not a Git repository",
            "The selected folder is not a Git repository. Open a folder that contains a .git directory, or clone a repository first.",
            raw,
        );
    }

    if lower.contains("nothing to commit") {
        return GitError::new(
            "Nothing to commit",
            "There are no staged changes to commit.",
            raw,
        );
    }

    if lower.contains("please tell me who you are")
        || (lower.contains("user.email") && lower.contains("user.name"))
        || lower.contains("empty ident name")
    {
        return GitError::new(
            "Git identity is not configured",
            "Set your Git user name and email in Settings before committing.",
            raw,
        );
    }

    if lower.contains("conflict") {
        let title = if operation == "rebase" {
            "Rebase conflict"
        } else if operation == "cherry-pick" {
            "Cherry-pick conflict"
        } else if operation == "revert" {
            "Revert conflict"
        } else {
            "Merge conflict"
        };
        return GitError::new(
            title,
            "Git could not complete the operation because of conflicting changes. Resolve the conflicts in the working tree, then continue.",
            raw,
        );
    }

    if lower.contains("failed to push")
        || lower.contains("non-fast-forward")
        || lower.contains("updates were rejected")
    {
        return GitError::new(
            "Push failed",
            "The remote branch contains commits that are not available in your local branch.\n\nTry pulling the latest changes before pushing again.",
            raw,
        );
    }

    if lower.contains("permission denied (publickey)")
        || lower.contains("could not read from remote repository") && lower.contains("publickey")
        || lower.contains("no matching host key")
    {
        return GitError::new(
            "SSH authentication failed",
            "This remote uses SSH. Add your public key to the host, then load the key into the SSH agent from Settings → Accounts.",
            raw,
        );
    }

    if lower.contains("authentication failed")
        || lower.contains("http basic: access denied")
        || lower.contains("invalid username or password")
        || lower.contains("could not read username")
        || lower.contains("terminal prompts disabled")
        || lower.contains("access token")
        || lower.contains("401")
        || (lower.contains("could not read from remote") && !lower.contains("could not resolve"))
        || (lower.contains("permission denied") && !lower.contains("could not resolve"))
    {
        return GitError::new(
            "Authentication required",
            "This remote needs a username and password or personal access token. Tomorrow Flow can save them on this computer.",
            raw,
        );
    }

    if lower.contains("could not resolve host")
        || lower.contains("connection timed out")
        || lower.contains("operation timed out")
        || lower.contains("connection refused")
        || lower.contains("host key verification failed")
    {
        return GitError::new(
            "Remote connection failed",
            "Tomorrow Flow could not reach the remote. Check the URL, your network, and your Git credentials.",
            raw,
        );
    }

    if lower.contains("already exists") {
        return GitError::new(
            "Already exists",
            "A branch or tag with that name already exists. Choose a different name.",
            raw,
        );
    }

    if lower.contains("cannot delete") && lower.contains("checked out") {
        return GitError::new(
            "Cannot delete current branch",
            "Switch to another branch before deleting this one.",
            raw,
        );
    }

    if lower.contains("not fully merged") {
        return GitError::new(
            "Branch is not fully merged",
            "This branch still contains commits that are not on the current branch. Delete it only if you are sure those commits are no longer needed.",
            raw,
        );
    }

    if lower.contains("no stash") {
        return GitError::new(
            "No stash entries",
            "There is nothing in the stash to apply.",
            raw,
        );
    }

    if lower.contains("pathspec") && lower.contains("did not match") {
        return GitError::new(
            "Path not found",
            "Git could not find one of the selected files. It may have been moved or deleted.",
            raw,
        );
    }

    if raw.is_empty() {
        return GitError::new(
            format!("Git {operation} failed"),
            "The Git operation could not be completed. Open Git Output for details.",
            raw,
        );
    }

    GitError::new(
        format!("Git {operation} failed"),
        first_useful_line(&raw),
        raw,
    )
}

fn first_useful_line(raw: &str) -> String {
    raw.lines()
        .map(str::trim)
        .find(|line| !line.is_empty() && !line.starts_with("error: ") && !line.starts_with("fatal: "))
        .or_else(|| raw.lines().map(str::trim).find(|line| !line.is_empty()))
        .unwrap_or("The Git operation could not be completed. Open Git Output for details.")
        .trim_start_matches("error: ")
        .trim_start_matches("fatal: ")
        .to_string()
}
