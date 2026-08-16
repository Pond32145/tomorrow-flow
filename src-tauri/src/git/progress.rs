use crate::models::GitProgressEvent;

pub fn parse_git_progress(line: &str) -> Option<GitProgressEvent> {
    let trimmed = line.trim();
    if trimmed.is_empty() {
        return None;
    }
    let percent = percent_in(trimmed)?;
    let lower = trimmed.to_lowercase();
    let (phase, overall) = if lower.contains("receiving objects") {
        ("Receiving objects", 15 + percent.saturating_mul(70) / 100)
    } else if lower.contains("resolving deltas") {
        ("Resolving deltas", 85 + percent.saturating_mul(13) / 100)
    } else if lower.contains("compressing objects") {
        ("Compressing", 8 + percent.saturating_mul(7) / 100)
    } else if lower.contains("counting objects") {
        ("Counting objects", 2 + percent.saturating_mul(6) / 100)
    } else if lower.contains("writing objects") {
        ("Writing objects", 20 + percent.saturating_mul(65) / 100)
    } else if lower.contains("updating files") || lower.contains("checking out files") {
        ("Updating files", 90 + percent.saturating_mul(9) / 100)
    } else {
        ("Working", percent)
    };

    Some(GitProgressEvent {
        percent: overall.min(99),
        phase: phase.into(),
        detail: trimmed.to_string(),
    })
}

fn percent_in(line: &str) -> Option<u32> {
    let bytes = line.as_bytes();
    for index in 0..bytes.len() {
        if bytes[index] != b'%' || index == 0 {
            continue;
        }
        let mut start = index;
        while start > 0 && bytes[start - 1].is_ascii_digit() {
            start -= 1;
        }
        if start == index {
            continue;
        }
        if let Ok(value) = std::str::from_utf8(&bytes[start..index]).unwrap_or("").parse::<u32>() {
            if value <= 100 {
                return Some(value);
            }
        }
    }
    None
}

pub fn take_progress_chunks(buffer: &mut Vec<u8>) -> Vec<Vec<u8>> {
    let mut chunks = Vec::new();
    loop {
        let Some(pos) = buffer.iter().position(|byte| *byte == b'\r' || *byte == b'\n') else {
            break;
        };
        let chunk = buffer.drain(..=pos).collect::<Vec<_>>();
        let without_break = if chunk.len() <= 1 {
            Vec::new()
        } else {
            chunk[..chunk.len() - 1].to_vec()
        };
        if !without_break.is_empty() {
            chunks.push(without_break);
        }
    }
    chunks
}

#[cfg(test)]
mod tests {
    use super::{parse_git_progress, take_progress_chunks};

    #[test]
    fn parses_receiving_objects() {
        let progress = parse_git_progress("Receiving objects:  45% (450/1000), 1.20 MiB | 400.00 KiB/s").unwrap();
        assert_eq!(progress.phase, "Receiving objects");
        assert_eq!(progress.percent, 15 + 45 * 70 / 100);
    }

    #[test]
    fn splits_carriage_returns() {
        let mut buffer = b"Receiving objects: 10%\rReceiving objects: 20%\nleftover".to_vec();
        let chunks = take_progress_chunks(&mut buffer);
        assert_eq!(chunks.len(), 2);
        assert_eq!(buffer, b"leftover");
    }
}
