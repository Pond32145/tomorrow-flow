<p align="center">
  <img src="public/logo.svg" width="72" alt="Tomorrow Flow">
</p>

<h1 align="center">Tomorrow Flow</h1>

<p align="center">
  A calm Git client for Windows and Linux.<br>
  Git Flow in sight. Errors that tell you what to do next. Keyboard-first, like Linear.
</p>

<p align="center">
  <a href="https://github.com/Pond32145/tomorrow-flow/releases/latest"><img src="https://img.shields.io/github/v/release/Pond32145/tomorrow-flow?style=for-the-badge&color=6aa8ff&label=latest" alt="Latest release"></a>
  <a href="https://github.com/Pond32145/tomorrow-flow/releases/latest"><img src="https://img.shields.io/badge/Windows-NSIS%20%2F%20MSI-2d333c?style=for-the-badge" alt="Windows"></a>
  <a href="https://github.com/Pond32145/tomorrow-flow/releases/latest"><img src="https://img.shields.io/badge/Linux-RPM%20%2F%20AppImage-2d333c?style=for-the-badge" alt="Linux"></a>
</p>

<p align="center">
  <a href="https://github.com/Pond32145/tomorrow-flow/releases/latest"><strong>Download the latest release →</strong></a>
</p>

---

## Download

You do **not** need Node, Rust, or `npm`. Install [Git](https://git-scm.com/downloads), then grab one file.

| Your machine | File on the release page | Then |
| --- | --- | --- |
| **Windows** | `Tomorrow.Flow_…_x64-setup.exe` | Double-click. No admin. |
| **Windows (MSI)** | `Tomorrow.Flow_…_x64_en-US.msi` | Double-click. |
| **Fedora / RHEL** | `Tomorrow.Flow-…-x86_64.rpm` | `sudo dnf install ./Tomorrow.Flow-*.rpm` |
| **Other Linux** | `Tomorrow.Flow_…_amd64.AppImage` | `chmod +x` it, then run it. |

That’s it. Open a repo and start working.

<details>
<summary><strong>Windows extras</strong></summary>

1. Install [Git for Windows](https://git-scm.com/download/win) if `git` is missing.
2. Windows 10/11 usually already has WebView2. If the app won’t open, install the [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/).
</details>

<details>
<summary><strong>Linux extras</strong></summary>

```bash
# Fedora
sudo dnf install ./Tomorrow.Flow-*-x86_64.rpm

# AppImage (any distro)
chmod +x Tomorrow.Flow_*_amd64.AppImage
./Tomorrow.Flow_*_amd64.AppImage
```
</details>

### ภาษาไทย

1. เปิด [Releases](https://github.com/Pond32145/tomorrow-flow/releases/latest)
2. เลือกไฟล์ตามเครื่อง — Windows ใช้ `.exe` · Fedora ใช้ `.rpm` · Linux อื่นใช้ `.AppImage`
3. ติดตั้ง Git ไว้บนเครื่อง แล้วเปิดแอปได้เลย ไม่ต้องลง Node หรือ Rust

---

## Why Tomorrow Flow

Built for people who live in Git Flow, not just a commit graph.

- **Git Flow, always visible** — production, develop, feature, release, hotfix on the status bar, toolbar, and sidebar.
- **Errors that recover** — conflicts, push, and auth failures come with the next action, not a wall of stderr.
- **Keyboard-first** — `Ctrl+K` command palette, `Ctrl+P` search, arrows through lists. Closer to Linear than a legacy Git GUI.

---

## Develop

Only if you are changing the app.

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

Build on the OS you want to ship. Linux cannot produce a Windows installer.

```bash
npm install
npm run pack:linux      # .rpm + AppImage
npm run pack:windows    # .exe + .msi
```

Installers land in `src-tauri/target/release/bundle/`.

Push a tag `v0.1.2` (or run **Pack** by hand) to build on GitHub Actions. Publish the draft under **Releases** so people can download it.
