# Tomorrow Flow

Desktop Git client for Windows and Linux.

A calm, powerful Git workflow for developers — working tree, history, branches, remotes, and Git Flow in a native app.

You do **not** need Node, Rust, or `npm` to use it. Install Git, then download the installer.

## Download

Get the latest build from **[Releases](https://github.com/Pond32145/tomorrow-flow/releases/latest)**.

| You use | Download | How to install |
| --- | --- | --- |
| Fedora / RHEL | `Tomorrow Flow-*-x86_64.rpm` | `sudo dnf install ./Tomorrow\ Flow-*.rpm` |
| Other Linux | `Tomorrow_Flow-*-x86_64.AppImage` | `chmod +x` the file, then double-click or run it |
| Windows | `*-setup.exe` | Double-click (per-user, no admin) |
| Windows | `*.msi` | Double-click |

The other machine still needs **Git** on PATH (`git` / `git.exe`).

### Linux

```bash
# Fedora
sudo dnf install "./Tomorrow Flow-0.1.0-1.x86_64.rpm"

# AppImage (any distro)
chmod +x Tomorrow_Flow-0.1.0-x86_64.AppImage
./Tomorrow_Flow-0.1.0-x86_64.AppImage
```

### Windows

1. Install [Git for Windows](https://git-scm.com/download/win) if it is not already installed.
2. Run the `.exe` or `.msi` from the release.

Windows 10/11 already include WebView2 in most cases. If the app will not open, install the [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/).

## ดาวน์โหลด (ไทย)

ไปที่ [Releases](https://github.com/Pond32145/tomorrow-flow/releases/latest) แล้วเลือกไฟล์ตามเครื่อง

- **Fedora:** ไฟล์ `.rpm` → `sudo dnf install "./Tomorrow Flow-….rpm"`
- **Linux อื่น:** ไฟล์ `.AppImage` → `chmod +x` แล้วดับเบิลคลิก
- **Windows:** ไฟล์ `.exe` หรือ `.msi` → ดับเบิลคลิก

เครื่องปลายทางต้องมี Git ไม่ต้องลง Node หรือ Rust

## Develop

Need this only if you are changing the app.

- Node.js 20+
- Rust stable
- Git

**Fedora**

```bash
sudo dnf install webkit2gtk4.1-devel openssl-devel curl wget file \
  libappindicator-gtk3-devel librsvg2-devel libxdo-devel gtk3-devel pango-devel \
  rpm-build
sudo dnf group install c-development
```

**Windows**

Install [Microsoft C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) with “Desktop development with C++”, plus WebView2. For `.msi`, also install [WiX Toolset v3](https://wixtoolset.org/).

```bash
npm install
npm run tauri dev
```

## Package

Build on the OS you want to ship. Linux cannot produce a Windows `.exe`.

```bash
npm install
npm run pack:linux      # .rpm + AppImage
npm run pack:windows    # .exe + .msi
```

Installers are written to `src-tauri/target/release/bundle/`.

Push a tag `v0.1.0` (or run the **Pack** workflow by hand) to build Windows and Linux artifacts on GitHub Actions. Draft releases appear under **Releases** — publish the draft so people can download them.
