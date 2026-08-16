use crate::models::{CommitSummary, DiffHunk, DiffLine, FileChange, FileDiff};

pub fn parse_status_branch_header(line: &str) -> (Option<String>, Option<String>, bool, u32, u32) {
    let mut branch = None;
    let mut upstream = None;
    let mut detached = false;
    let mut ahead = 0;
    let mut behind = 0;

    if let Some(value) = line.strip_prefix("# branch.head ") {
        if value.trim() == "(detached)" {
            detached = true;
        } else {
            branch = Some(value.trim().to_string());
        }
    } else if let Some(value) = line.strip_prefix("# branch.upstream ") {
        upstream = Some(value.trim().to_string());
    } else if let Some(value) = line.strip_prefix("# branch.ab ") {
        for token in value.split_whitespace() {
            if let Some(num) = token.strip_prefix('+') {
                ahead = num.parse().unwrap_or(0);
            } else if let Some(num) = token.strip_prefix('-') {
                behind = num.parse().unwrap_or(0);
            }
        }
    }

    (branch, upstream, detached, ahead, behind)
}

pub fn parse_status_entry(line: &str) -> Option<StatusEntry> {
    if line.starts_with("# ") || line.is_empty() {
        return None;
    }

    if let Some(path) = line.strip_prefix("? ") {
        return Some(StatusEntry {
            path: unquote_path(path),
            original_path: None,
            index_status: "?".into(),
            worktree_status: "?".into(),
            untracked: true,
        });
    }

    if let Some(path) = line.strip_prefix("! ") {
        return Some(StatusEntry {
            path: unquote_path(path),
            original_path: None,
            index_status: "!".into(),
            worktree_status: "!".into(),
            untracked: false,
        });
    }

    let kind = line.chars().next()?;
    if kind != '1' && kind != '2' && kind != 'u' {
        return None;
    }

    let rest = line.get(2..)?;
    let mut parts = rest.splitn(2, ' ');
    let xy = parts.next()?;
    let remainder = parts.next().unwrap_or("");

    let index_status = xy.chars().next().unwrap_or('.').to_string();
    let worktree_status = xy.chars().nth(1).unwrap_or('.').to_string();

    if kind == '2' {
        let remainder = skip_tokens(remainder, 7)?;
        let (path, original) = remainder.split_once('\t').unwrap_or((remainder, ""));
        return Some(StatusEntry {
            path: unquote_path(path),
            original_path: if original.is_empty() {
                None
            } else {
                Some(unquote_path(original))
            },
            index_status,
            worktree_status,
            untracked: false,
        });
    }

    // Ordinary:  sub mH mI mW hH hI path
    // Unmerged:  sub m1 m2 m3 mW h1 h2 h3 path
    let skip = if kind == 'u' { 8 } else { 6 };
    let path = skip_tokens(remainder, skip)?;
    Some(StatusEntry {
        path: unquote_path(path),
        original_path: None,
        index_status,
        worktree_status,
        untracked: false,
    })
}

fn skip_tokens(input: &str, count: usize) -> Option<&str> {
    let mut rest = input;
    for _ in 0..count {
        rest = rest.split_once(' ')?.1;
    }
    let path = rest.trim();
    if path.is_empty() {
        None
    } else {
        Some(path)
    }
}

fn unquote_path(path: &str) -> String {
    let path = path.trim();
    if let Some(inner) = path.strip_prefix('"').and_then(|value| value.strip_suffix('"')) {
        inner.replace("\\\\", "\\").replace("\\\"", "\"")
    } else {
        path.to_string()
    }
}

#[derive(Debug, Clone)]
pub struct StatusEntry {
    pub path: String,
    pub original_path: Option<String>,
    pub index_status: String,
    pub worktree_status: String,
    pub untracked: bool,
}

impl StatusEntry {
    pub fn into_change(self) -> FileChange {
        FileChange {
            path: self.path,
            original_path: self.original_path,
            index_status: self.index_status,
            worktree_status: self.worktree_status,
        }
    }
}

pub fn parse_commit_lines(output: &str) -> Vec<CommitSummary> {
    output
        .split('\u{1e}')
        .filter_map(|record| parse_commit_record(record, false))
        .collect()
}

pub fn parse_commit_record(record: &str, _with_body: bool) -> Option<CommitSummary> {
    let record = record.trim_matches('\0').trim();
    if record.is_empty() {
        return None;
    }

    let mut fields = record.split('\u{1f}');
    let sha = fields.next()?.trim();
    if sha.is_empty() {
        return None;
    }
    let short_sha = fields.next().unwrap_or("").trim();
    let subject = fields.next().unwrap_or("").trim();
    let author_name = fields.next().unwrap_or("").trim();
    let author_email = fields.next().unwrap_or("").trim();
    let timestamp = fields.next().unwrap_or("0").trim().parse().unwrap_or(0);
    let refs_raw = fields.next().unwrap_or("").trim();

    Some(CommitSummary {
        sha: sha.to_string(),
        short_sha: if short_sha.is_empty() {
            sha.chars().take(7).collect()
        } else {
            short_sha.to_string()
        },
        subject: subject.to_string(),
        author_name: author_name.to_string(),
        author_email: author_email.to_string(),
        timestamp,
        refs: parse_refs(refs_raw),
    })
}

pub fn parse_commit_detail_record(record: &str) -> Option<(CommitSummary, String)> {
    let record = record.trim_matches('\0').trim();
    if record.is_empty() {
        return None;
    }

    let mut fields = record.split('\u{1f}');
    let sha = fields.next()?.trim().to_string();
    let short_sha = fields.next().unwrap_or("").trim().to_string();
    let subject = fields.next().unwrap_or("").trim().to_string();
    let author_name = fields.next().unwrap_or("").trim().to_string();
    let author_email = fields.next().unwrap_or("").trim().to_string();
    let timestamp = fields.next().unwrap_or("0").trim().parse().unwrap_or(0);
    let body = fields.next().unwrap_or("").trim().to_string();
    let refs_raw = fields.next().unwrap_or("").trim();

    Some((
        CommitSummary {
            sha: sha.clone(),
            short_sha: if short_sha.is_empty() {
                sha.chars().take(7).collect()
            } else {
                short_sha
            },
            subject,
            author_name,
            author_email,
            timestamp,
            refs: parse_refs(refs_raw),
        },
        body,
    ))
}

fn parse_refs(raw: &str) -> Vec<String> {
    if raw.is_empty() {
        return Vec::new();
    }
    let mut refs = Vec::new();
    for item in raw.split(',').map(str::trim).filter(|item| !item.is_empty()) {
        if item == "HEAD" {
            refs.push("HEAD".into());
        } else if let Some(branch) = item.strip_prefix("HEAD -> ") {
            refs.push("HEAD".into());
            refs.push(branch.to_string());
        } else if let Some(tag) = item.strip_prefix("tag: ") {
            refs.push(tag.to_string());
        } else {
            refs.push(item.to_string());
        }
    }
    refs
}

pub fn parse_graph_lines(output: &str) -> Vec<crate::models::GraphCommit> {
    output
        .split('\u{1e}')
        .filter_map(parse_graph_record)
        .collect()
}

fn parse_graph_record(record: &str) -> Option<crate::models::GraphCommit> {
    let record = record.trim_matches('\0').trim();
    if record.is_empty() {
        return None;
    }
    let mut fields = record.split('\u{1f}');
    let sha = fields.next()?.trim();
    if sha.is_empty() {
        return None;
    }
    let parents = fields
        .next()
        .unwrap_or("")
        .split_whitespace()
        .filter(|part| !part.is_empty())
        .map(str::to_string)
        .collect();
    let short_sha = fields.next().unwrap_or("").trim();
    let subject = fields.next().unwrap_or("").trim();
    let author_name = fields.next().unwrap_or("").trim();
    let author_email = fields.next().unwrap_or("").trim();
    let timestamp = fields.next().unwrap_or("0").trim().parse().unwrap_or(0);
    let refs_raw = fields.next().unwrap_or("").trim();
    Some(crate::models::GraphCommit {
        sha: sha.to_string(),
        short_sha: if short_sha.is_empty() {
            sha.chars().take(7).collect()
        } else {
            short_sha.to_string()
        },
        subject: subject.to_string(),
        author_name: author_name.to_string(),
        author_email: author_email.to_string(),
        timestamp,
        refs: parse_refs(refs_raw),
        parents,
    })
}

pub fn parse_name_status(output: &str) -> Vec<FileChange> {
    output
        .lines()
        .filter_map(|line| {
            let line = line.trim_end();
            if line.is_empty() {
                return None;
            }
            let mut parts = line.split('\t');
            let status = parts.next()?.chars().next().unwrap_or('M').to_string();
            let first = parts.next()?.to_string();
            let second = parts.next().map(str::to_string);
            if let Some(path) = second {
                Some(FileChange {
                    path,
                    original_path: Some(first),
                    index_status: status,
                    worktree_status: ".".into(),
                })
            } else {
                Some(FileChange {
                    path: first,
                    original_path: None,
                    index_status: status,
                    worktree_status: ".".into(),
                })
            }
        })
        .collect()
}

pub fn parse_unified_diff(output: &str) -> Vec<FileDiff> {
    let mut files = Vec::new();
    let mut current_path = String::new();
    let mut current_old_path: Option<String> = None;
    let mut current_status = "M".to_string();
    let mut current_hunks: Vec<DiffHunk> = Vec::new();
    let mut current_binary = false;
    let mut current_hunk: Option<DiffHunk> = None;
    let mut old_line = 0u32;
    let mut new_line = 0u32;

    let flush_hunk = |hunks: &mut Vec<DiffHunk>, hunk: &mut Option<DiffHunk>| {
        if let Some(hunk) = hunk.take() {
            hunks.push(hunk);
        }
    };

    let flush_file = |files: &mut Vec<FileDiff>,
                      path: &mut String,
                      old_path: &mut Option<String>,
                      status: &mut String,
                      hunks: &mut Vec<DiffHunk>,
                      binary: &mut bool,
                      hunk: &mut Option<DiffHunk>| {
        flush_hunk(hunks, hunk);
        if path.is_empty() && hunks.is_empty() && !*binary {
            return;
        }
        files.push(FileDiff {
            path: path.clone(),
            old_path: old_path.take(),
            status: status.clone(),
            hunks: std::mem::take(hunks),
            is_binary: *binary,
        });
        path.clear();
        *status = "M".into();
        *binary = false;
    };

    for line in output.lines() {
        if let Some(rest) = line.strip_prefix("diff --git ") {
            flush_file(
                &mut files,
                &mut current_path,
                &mut current_old_path,
                &mut current_status,
                &mut current_hunks,
                &mut current_binary,
                &mut current_hunk,
            );
            if let Some((old, new)) = rest.split_once(' ') {
                let old = old.trim_start_matches("a/");
                let new = new.trim_start_matches("b/");
                current_old_path = if old != new { Some(old.to_string()) } else { None };
                current_path = new.to_string();
            }
            continue;
        }

        if line.starts_with("new file mode") {
            current_status = "A".into();
            continue;
        }
        if line.starts_with("deleted file mode") {
            current_status = "D".into();
            continue;
        }
        if line.starts_with("rename from ") {
            current_status = "R".into();
            current_old_path = Some(line.trim_start_matches("rename from ").to_string());
            continue;
        }
        if line.starts_with("rename to ") {
            current_path = line.trim_start_matches("rename to ").to_string();
            continue;
        }
        if line.starts_with("Binary files ") || line.starts_with("GIT binary patch") {
            current_binary = true;
            continue;
        }
        if line.starts_with("--- ") || line.starts_with("+++ ") || line.starts_with("index ") {
            continue;
        }

        if let Some(header) = line.strip_prefix("@@") {
            flush_hunk(&mut current_hunks, &mut current_hunk);
            if let Some((ranges, rest)) = parse_hunk_header(line) {
                old_line = ranges.0;
                new_line = ranges.1;
                current_hunk = Some(DiffHunk {
                    header: if rest.is_empty() {
                        line.to_string()
                    } else {
                        format!("@@{}@@{}", ranges_text(line), rest)
                    },
                    old_start: ranges.0,
                    new_start: ranges.1,
                    lines: Vec::new(),
                });
                let _ = header;
            }
            continue;
        }

        if let Some(hunk) = current_hunk.as_mut() {
            if let Some(content) = line.strip_prefix('+') {
                hunk.lines.push(DiffLine {
                    kind: "add".into(),
                    content: content.to_string(),
                    old_number: None,
                    new_number: Some(new_line),
                });
                new_line += 1;
            } else if let Some(content) = line.strip_prefix('-') {
                hunk.lines.push(DiffLine {
                    kind: "delete".into(),
                    content: content.to_string(),
                    old_number: Some(old_line),
                    new_number: None,
                });
                old_line += 1;
            } else if let Some(content) = line.strip_prefix(' ') {
                hunk.lines.push(DiffLine {
                    kind: "context".into(),
                    content: content.to_string(),
                    old_number: Some(old_line),
                    new_number: Some(new_line),
                });
                old_line += 1;
                new_line += 1;
            } else if line.starts_with('\\') {
                hunk.lines.push(DiffLine {
                    kind: "meta".into(),
                    content: line.to_string(),
                    old_number: None,
                    new_number: None,
                });
            }
        }
    }

    flush_file(
        &mut files,
        &mut current_path,
        &mut current_old_path,
        &mut current_status,
        &mut current_hunks,
        &mut current_binary,
        &mut current_hunk,
    );

    files
}

fn parse_hunk_header(line: &str) -> Option<((u32, u32), String)> {
    let line = line.trim();
    let after = line.strip_prefix("@@")?;
    let (ranges, rest) = after.split_once("@@")?;
    let ranges = ranges.trim();
    let mut old_start = 0;
    let mut new_start = 0;
    for token in ranges.split_whitespace() {
        if let Some(value) = token.strip_prefix('-') {
            old_start = value.split(',').next()?.parse().ok()?;
        } else if let Some(value) = token.strip_prefix('+') {
            new_start = value.split(',').next()?.parse().ok()?;
        }
    }
    Some(((old_start, new_start), rest.to_string()))
}

fn ranges_text(line: &str) -> String {
    line.split("@@")
        .nth(1)
        .map(|part| format!(" {part} "))
        .unwrap_or_default()
}

pub fn parse_ref_list(output: &str) -> Vec<String> {
    output
        .lines()
        .map(str::trim)
        .filter(|line| !line.is_empty())
        .map(str::to_string)
        .collect()
}

/// `origin/feature/auth` → `feature/auth`. Keeps nested Git Flow names intact.
pub fn local_name_from_remote(remote_ref: &str) -> &str {
    remote_ref.split_once('/').map(|(_, rest)| rest).unwrap_or(remote_ref)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_porcelain_v2_modified_and_untracked() {
        let modified =
            parse_status_entry("1 .M N... 100644 100644 100644 abcdef abcdef src/app.ts").unwrap();
        assert_eq!(modified.path, "src/app.ts");
        assert_eq!(modified.worktree_status, "M");
        assert!(!modified.untracked);

        let both = parse_status_entry(
            "1 MM N... 100644 100644 100644 728b316fe8c1ef1697e4e09e4d5c0ab0e52c9b9d bf93b31fa4b8e5cbc4ce6aedb1e48c0d8f5c0e0b app/services/layout.tsx",
        )
        .unwrap();
        assert_eq!(both.path, "app/services/layout.tsx");
        assert_eq!(both.index_status, "M");
        assert_eq!(both.worktree_status, "M");

        let untracked = parse_status_entry("? README.md").unwrap();
        assert!(untracked.untracked);
        assert_eq!(untracked.path, "README.md");

        let renamed = parse_status_entry("2 R. N... 100644 100644 100644 abcdef abcdef R100 app/new.tsx\tapp/old.tsx")
            .unwrap();
        assert_eq!(renamed.path, "app/new.tsx");
        assert_eq!(renamed.original_path.as_deref(), Some("app/old.tsx"));
        assert_eq!(renamed.index_status, "R");

        let unmerged = parse_status_entry(
            "u UU N... 100644 100644 100644 100644 aaa bbb ccc src/conflict.ts",
        )
        .unwrap();
        assert_eq!(unmerged.path, "src/conflict.ts");
        assert_eq!(unmerged.index_status, "U");
        assert_eq!(unmerged.worktree_status, "U");

        let quoted = parse_status_entry(
            r#"1 .M N... 100644 100644 100644 abcdef abcdef "src/foo bar.ts""#,
        )
        .unwrap();
        assert_eq!(quoted.path, "src/foo bar.ts");
    }

    #[test]
    fn parses_unified_diff_hunks() {
        let diff = "\
diff --git a/src/app.ts b/src/app.ts
--- a/src/app.ts
+++ b/src/app.ts
@@ -1,3 +1,4 @@
 line
-removed
+added
 context
";
        let files = parse_unified_diff(diff);
        assert_eq!(files.len(), 1);
        assert_eq!(files[0].path, "src/app.ts");
        assert_eq!(files[0].hunks.len(), 1);
        assert_eq!(files[0].hunks[0].lines.len(), 4);
        assert_eq!(files[0].hunks[0].lines[1].kind, "delete");
        assert_eq!(files[0].hunks[0].lines[2].kind, "add");
    }

    #[test]
    fn local_name_keeps_git_flow_prefix() {
        assert_eq!(local_name_from_remote("origin/feature/auth"), "feature/auth");
        assert_eq!(local_name_from_remote("origin/main"), "main");
        assert_eq!(local_name_from_remote("upstream/hotfix/1.2.1"), "hotfix/1.2.1");
        assert_eq!(local_name_from_remote("main"), "main");
    }
}
