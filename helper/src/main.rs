use std::env;
use std::fs;
use std::os::unix::fs::PermissionsExt;
use std::path::Path;
use std::process::{Command, exit};
use std::thread;
use std::time::UNIX_EPOCH;

fn is_executable(path: &str) -> bool {
    fs::metadata(path)
        .map(|m| m.is_file() && (m.permissions().mode() & 0o111 != 0))
        .unwrap_or(false)
}

fn json_escape(s: &str) -> String {
    let mut out = String::with_capacity(s.len() + 2);
    out.push('"');
    for c in s.chars() {
        match c {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c if (c as u32) < 0x20 => {
                out.push_str(&format!("\\u{:04x}", c as u32));
            }
            c => out.push(c),
        }
    }
    out.push('"');
    out
}

fn cmd_probe_auth() {
    let face_handle = thread::spawn(|| {
        if Path::new("/etc/pam.d/omafaze-lock").is_file() && is_executable("/usr/bin/omafaze") {
            Command::new("/usr/bin/omafaze")
                .args(["ready", "lock"])
                .status()
                .map(|s| s.success())
                .unwrap_or(false)
        } else {
            false
        }
    });

    let fp_handle = thread::spawn(|| {
        if Path::new("/etc/pam.d/omarchy-lock-fingerprint").is_file() {
            let user = env::var("USER").unwrap_or_default();
            match Command::new("fprintd-list")
                .env("LC_ALL", "C")
                .arg(&user)
                .output()
            {
                Ok(out) => {
                    let mut combined = String::from_utf8_lossy(&out.stdout).into_owned();
                    combined.push_str(&String::from_utf8_lossy(&out.stderr));
                    combined
                }
                Err(_) => "no".to_string(),
            }
        } else {
            "no".to_string()
        }
    });

    let face = face_handle.join().unwrap_or(false);
    let fp = fp_handle.join().unwrap_or_else(|_| "no".to_string());
    println!("{{\"face\":{},\"fingerprint\":{}}}", face, json_escape(&fp));
}

fn cmd_readlink(path_arg: &str) {
    let Ok(canon) = fs::canonicalize(path_arg) else {
        exit(1);
    };
    let stamp = fs::metadata(&canon)
        .map(|m| {
            let mtime = m
                .modified()
                .ok()
                .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                .map(|d| d.as_secs())
                .unwrap_or(0);
            format!("{}:{}", mtime, m.len())
        })
        .unwrap_or_default();
    println!("{}\n{}", canon.display(), stamp);
}

fn cmd_face_reset() {
    if is_executable("/usr/bin/omafaze") {
        let _ = Command::new("/usr/bin/omafaze").arg("reset").status();
    }
}

fn cmd_wake() {
    let _ = Command::new("omarchy-system-wake").status();
}

fn cmd_blank() {
    let _ = Command::new("omarchy-brightness-keyboard").arg("off").status();
    let _ = Command::new("omarchy-brightness-display").arg("off").status();
}

fn cmd_stranded_check() {
    let ppid = std::os::unix::process::parent_id().to_string();
    let code = Command::new("omarchy-hyprland-session-lock-stranded")
        .arg(&ppid)
        .status()
        .map(|s| s.code().unwrap_or(1))
        .unwrap_or(1);
    exit(code);
}

fn main() {
    let mut args = env::args().skip(1);
    match args.next().as_deref() {
        Some("probe-auth") => cmd_probe_auth(),
        Some("readlink") => {
            if let Some(p) = args.next() {
                cmd_readlink(&p);
            } else {
                exit(2);
            }
        }
        Some("face-reset") => cmd_face_reset(),
        Some("wake") => cmd_wake(),
        Some("blank") => cmd_blank(),
        Some("stranded-check") => cmd_stranded_check(),
        _ => {
            eprintln!("Usage: w-lockscreen-helper <probe-auth|readlink <path>|face-reset|wake|blank|stranded-check>");
            exit(2);
        }
    }
}
