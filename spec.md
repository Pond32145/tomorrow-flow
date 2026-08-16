# Tomorrow Flow — Desktop Git Client

สร้าง Desktop Application ชื่อ **Tomorrow Flow**

เป็น Git Client สำหรับ Developer ที่รองรับ **Windows และ Linux (Fedora)** โดยมี UX ที่ได้รับแรงบันดาลใจจาก Git Client ระดับมืออาชีพ เช่น Fork และ SourceTree แต่ต้องออกแบบ Visual Identity ใหม่ทั้งหมด ห้าม copy UI, layout, branding หรือ asset ของโปรแกรมอื่นโดยตรง

## 1. Product Vision

Tomorrow Flow คือ Git Client ที่ให้ความรู้สึก:

* Premium
* Minimal
* Fast
* Professional
* Developer-focused
* Clean
* Modern
* Native desktop application
* ไม่ดูเหมือนเว็บที่ถูกเอามาทำเป็น Desktop App
* ไม่ดูเหมือน AI-generated dashboard

เป้าหมายคือ:

> "A calm, powerful Git workflow for developers."

UI ต้องเน้นการใช้งานจริงมากกว่าการใส่ decoration

---

# 2. Tech Stack

ใช้:

* Tauri
* React
* TypeScript
* Tailwind CSS
* shadcn/ui
* Lucide Icons
* Zustand สำหรับ client state
* TanStack Query ถ้าจำเป็น
* Rust สำหรับ native / Git integration

ไม่ใช้ Next.js

ไม่ต้องมี Backend

ไม่ต้องมี Database

Git repository อยู่บนเครื่องของผู้ใช้

Architecture ต้องรองรับ:

* Windows
* Linux
* Fedora
* และสามารถขยายไป macOS ได้ในอนาคต

---

# 3. Design Direction

## Visual Style

ให้ศึกษาความรู้สึกของ:

* Fork
* Linear
* Raycast
* Arc
* VS Code
* GitKraken

แต่ **ห้าม clone**

ต้องสร้าง Design System ของ Tomorrow Flow เอง

ภาพรวม:

```text
Premium
Minimal
Dense but readable
Developer-focused
Subtle
Fast
```

ไม่ต้องมี:

* Gradient เยอะ
* Glassmorphism หนัก ๆ
* Neon
* Huge cards
* Dashboard style
* Floating cards เยอะเกินไป
* Hero section
* Marketing UI
* Excessive animations
* สีสันฉูดฉาด

โปรแกรมต้องดูเหมือนเครื่องมือที่ Developer ใช้ทุกวัน

---

# 4. Color System

Default Theme:

Dark

Background ใช้ neutral dark tone

ตัวอย่าง concept:

```text
App Background
#0D0E10

Sidebar
#111214

Panel
#151619

Border
rgba(255,255,255,0.06)

Primary Text
#F5F5F5

Secondary Text
#9B9B9B
```

อย่าผูก UI กับสีตัวอย่างเหล่านี้แบบ hard-code ทุกจุด

สร้าง semantic tokens เช่น:

```text
--background
--foreground
--sidebar
--panel
--border
--muted
--accent
--success
--warning
--danger
```

Accent Color ต้องใช้แบบ subtle

ไม่ต้องทำทุกอย่างเป็นสี Accent

---

# 5. Main Application Layout

ออกแบบ Layout หลักให้คล้าย Desktop Git Client ระดับ Professional

```text
┌──────────────────────────────────────────────────────────────┐
│ Tomorrow Flow                         Sync   +   Search   ⚙  │
├───────────────┬──────────────────────────────────────────────┤
│               │                                              │
│ REPOSITORY    │                                              │
│               │             MAIN CONTENT                     │
│ project       │                                              │
│               │                                              │
│ BRANCHES      │                                              │
│  Local        │                                              │
│   main        │                                              │
│   develop     │                                              │
│   feature/*   │                                              │
│               │                                              │
│  Remote       │                                              │
│   origin/main │                                              │
│               │                                              │
│ TAGS          │                                              │
│               │                                              │
├───────────────┴──────────────────────────────────────────────┤
│ main ✓                         Clean                         │
└──────────────────────────────────────────────────────────────┘
```

Layout ต้อง:

* ใช้พื้นที่หน้าจออย่างมีประสิทธิภาพ
* Sidebar สามารถ resize ได้
* Panel สามารถ resize ได้
* ไม่ใช้ card ซ้อน card เยอะ
* Border บางและ subtle
* Spacing สม่ำเสมอ
* Typography ชัดเจน

---

# 6. Navigation

Sidebar ประกอบด้วย:

## Repository

แสดง repository ปัจจุบัน

เช่น:

```text
Tomorrow Flow
└── my-project
```

## Branches

```text
LOCAL

main
develop
feature/auth
feature/payment
```

## Remote

```text
ORIGIN

main
develop
```

## Tags

```text
v1.0.0
v1.1.0
v2.0.0
```

สามารถ collapse section ได้

---

# 7. Top Toolbar

Toolbar ต้อง minimal

ประกอบด้วย:

```text
← Back

Current Branch
main

Fetch
Pull
Push

Create Branch
Merge
Stash

Search
Settings
```

แต่ไม่ควรใส่ทุก action พร้อมกันจนรก

Primary actions:

```text
Fetch
Pull
Push
```

Secondary actions อยู่ใน dropdown/menu

ใช้ Tooltip เมื่อจำเป็น

---

# 8. Repository Overview

เมื่อเปิด repository ให้แสดง Git Graph เป็น primary content

ตัวอย่าง:

```text
main

●────●────●────────●
      \              \
       ●────●         ●
            \
             ●────●
```

แต่ต้องสร้าง Git Graph ที่ดู professional

Requirements:

* Commit nodes
* Branch lines
* Branch labels
* Merge commits
* HEAD indicator
* Current branch highlight
* Remote branch
* Tag
* Hover state
* Selected commit
* Smooth scrolling
* Virtualized rendering หาก commit เยอะ

Graph ต้องเป็นหนึ่งในจุดเด่นของ Tomorrow Flow

---

# 9. Commit List

Commit แต่ละรายการแสดง:

```text
●  Fix authentication flow

   John Doe
   2 hours ago

   a82c91d
```

แสดง:

* Commit message
* Author
* Date
* Short SHA
* Branch / tag indicator

Hover:

* subtle background
* action buttons

Selected:

* clear but subtle highlight

---

# 10. Commit Detail

เมื่อเลือก commit:

```text
Fix authentication flow

a82c91d
John Doe
2 hours ago

────────────────────────

CHANGED FILES

M  src/auth/login.ts
M  src/auth/session.ts
A  src/auth/types.ts

────────────────────────

DIFF
```

ต้องมี Diff Viewer ที่อ่านง่าย

รองรับ:

* Added lines
* Removed lines
* Modified lines
* File headers
* Line numbers
* Syntax highlighting
* Expand/collapse hunks

---

# 11. Working Tree

ต้องมีหน้าสำหรับ:

```text
Changes

STAGED
✓ src/auth.ts
✓ src/user.ts

UNSTAGED
M src/app.ts
M src/config.ts

UNTRACKED
? README.md
```

Actions:

```text
Stage
Unstage
Discard
Stage All
Unstage All
Commit
```

Commit Composer:

```text
Commit message

[ Fix authentication flow                  ]

[ Commit ]
```

ต้องมี keyboard shortcut:

```text
Ctrl/Cmd + Enter
```

สำหรับ Commit

---

# 12. Branch Management

ต้องสามารถ:

* Create branch
* Checkout
* Rename
* Delete
* Merge
* Rebase
* Compare branches

Branch menu:

```text
Checkout
Create Branch
Rename
Delete
Merge into current
Rebase onto
Copy branch name
```

Dangerous operations ต้องมี confirmation

---

# 13. Git Operations

รองรับ:

```text
status
add
restore
commit
push
pull
fetch
branch
checkout
switch
merge
rebase
stash
tag
log
diff
remote
```

Git operation ทุกอย่างต้องมี:

* Loading state
* Success state
* Error state
* Progress feedback

อย่าปล่อยให้ UI ค้างโดยไม่มี feedback

---

# 14. Terminal / Git Output

เพิ่ม Git Output panel แบบ collapsible

เช่น:

```text
Git Output

$ git fetch origin

From github.com:user/project
   a82c91d..b91a32f  main -> origin/main

✓ Completed in 1.2s
```

ต้องมี:

* Clear output
* Copy
* Auto scroll
* Error highlighting

---

# 15. Command Palette

เพิ่ม Command Palette:

```text
⌘ / Ctrl + K
```

ตัวอย่าง:

```text
Search commands...

> Commit
> Push
> Pull
> Fetch
> Create Branch
> Checkout Branch
> Stash
> Open Repository
> Clone Repository
> Settings
```

UX ต้องใกล้เคียง Raycast / Linear

---

# 16. Global Search

Shortcut:

```text
Ctrl/Cmd + P
```

ค้นหา:

* Commit
* Branch
* Tag
* File
* Repository

Search UI ต้องเร็วและ minimal

---

# 17. Repository Open / Clone

Initial screen:

```text
Tomorrow Flow

Your Git workspace

[ Open Repository ]

[ Clone Repository ]

Recent Repositories

my-project
another-project
website
api
```

อย่าทำเป็น marketing landing page

ให้เหมือน application launcher

---

# 18. Empty States

อย่าใช้ illustration ใหญ่ ๆ

ตัวอย่าง:

```text
No repository selected

Open an existing Git repository
or clone one from a remote.

[ Open Repository ]  [ Clone Repository ]
```

Simple typography + icon เล็ก ๆ

---

# 19. Dialog Design

Dialog ต้อง:

* Compact
* Clean
* Keyboard friendly
* Clear hierarchy

เช่น Create Branch:

```text
Create Branch

Branch name

[ feature/authentication ]

☐ Checkout branch

          Cancel    Create
```

---

# 20. Toast / Notifications

ใช้สำหรับ:

```text
✓ Commit created
✓ Push completed
✓ Pull completed
✓ Branch created
✓ Repository cloned

✕ Push failed
✕ Merge conflict
```

Toast ต้องไม่รบกวนผู้ใช้

---

# 21. Keyboard Shortcuts

ต้องออกแบบให้ Power User ใช้งานได้

ตัวอย่าง:

```text
Ctrl/Cmd + K    Command Palette
Ctrl/Cmd + P    Search
Ctrl/Cmd + Enter Commit
Ctrl/Cmd + Shift + P Push
Ctrl/Cmd + Shift + F Fetch
Ctrl/Cmd + Shift + L Pull
Ctrl/Cmd + B    Toggle Sidebar
Ctrl/Cmd + ,    Settings
```

Shortcut ต้องแสดงใน Command Palette

---

# 22. Settings

Settings ต้องเป็น application settings จริง ๆ

Sections:

```text
General
Git
Appearance
Keyboard Shortcuts
Repositories
Diff
Notifications
Advanced
```

Appearance:

```text
Dark
Light
System
```

Git:

```text
Git executable
Global username
Global email
Default branch
```

---

# 23. Cross Platform

ห้าม assume OS เป็น Linux เท่านั้น

ต้องออกแบบ abstraction สำหรับ:

```text
Windows
Linux
macOS
```

Git executable:

Windows:

```text
git.exe
```

Linux:

```text
git
```

Path handling ต้องใช้ platform-aware API

ห้าม hard-code:

```text
C:\...
/home/...
```

---

# 24. Performance

Tomorrow Flow ต้องรู้สึกเร็ว

ต้อง:

* ไม่ block UI
* Git operation เป็น async
* ใช้ virtualization สำหรับ commit history ขนาดใหญ่
* Lazy load diff
* ไม่โหลด repository ทั้งหมดถ้าไม่จำเป็น
* Cache Git data เมื่อเหมาะสม
* Debounce search
* Avoid unnecessary React re-render

เป้าหมาย:

> Application ต้องตอบสนองทันทีแม้ repository มี commit หลายพันรายการ

---

# 25. Animation

Animation ต้อง subtle

ใช้:

* opacity
* transform
* 100–180ms transitions

ห้าม:

* bounce
* excessive spring
* flashy animation
* animation ทุก element

UI ต้องรู้สึก fast

---

# 26. Icons

ใช้ Lucide Icons

ห้ามใช้ emoji เป็น UI icon

ไม่ใช้:

```text
📁
🌿
⚡
🚀
🔥
```

ให้ใช้ icon ที่ consistent

---

# 27. Typography

ใช้ font ที่อ่าน code และ UI ได้ดี

แนะนำ:

```text
Inter
Geist
JetBrains Mono
```

UI:

```text
Inter / Geist
```

Git SHA / code / diff:

```text
JetBrains Mono
```

Typography ต้อง compact แบบ professional developer tool

---

# 28. Important UX Rule

อย่าทำ UI เป็น:

```text
Card
  Card
    Card
      Card
```

และอย่าทำ:

```text
Gradient background
Huge title
Three giant cards
Dashboard statistics
```

Tomorrow Flow ไม่ใช่ SaaS Dashboard

มันคือ **Desktop Developer Tool**

---

# 29. Branding

Application name:

```text
Tomorrow Flow
```

Primary logo:

สร้างเป็น abstract symbol ที่เกี่ยวกับ:

* Flow
* Branch
* Connection
* Version history

ไม่ใช้ Git logo

ไม่ใช้ GitHub logo เป็น logo หลัก

ไม่ copy Fork logo

Brand ต้องสามารถใช้เป็น:

```text
App icon
Window icon
Linux desktop icon
Windows icon
Website favicon
```

---

# 30. Application Shell

ต้องมี:

```text
Window title
Sidebar
Toolbar
Main content
Bottom status bar
Command palette
Dialogs
Toast
Context menu
```

รองรับ:

* Window resizing
* Minimum window size
* Sidebar resizing
* Keyboard navigation
* Focus states

---

# 31. Context Menus

Repository:

```text
Open
Reveal in Finder/Explorer
Copy Path
Remove from Recent
```

Branch:

```text
Checkout
Create Branch
Rename
Delete
Merge
Rebase
Copy Name
```

Commit:

```text
Copy SHA
Copy Commit Message
Create Branch
Create Tag
Cherry-pick
Revert
```

File:

```text
Open
Reveal
Copy Path
Stage
Unstage
Discard
```

---

# 32. Error UX

Git error ต้องแสดงแบบมนุษย์อ่านได้

ไม่ควรเอา raw stderr ยาว ๆ โยนใส่ผู้ใช้ทันที

ตัวอย่าง:

```text
Push failed

The remote branch contains commits that are not
available in your local branch.

Try pulling the latest changes before pushing again.

[ Pull Changes ]    [ View Git Output ]
```

แต่ต้องมี "View Git Output" สำหรับ Developer ที่ต้องการ debug

---

# 33. MVP

เริ่มทำจาก MVP ก่อน

ลำดับ:

### Phase 1

* Application Shell
* Open Repository
* Recent Repository
* Repository Status
* Working Tree
* Stage / Unstage
* Commit
* Commit History
* Commit Detail
* Diff Viewer

### Phase 2

* Branch
* Checkout
* Create Branch
* Delete Branch
* Fetch
* Pull
* Push

### Phase 3

* Git Graph
* Merge
* Rebase
* Stash
* Tag
* Remote

### Phase 4

* Command Palette
* Global Search
* Keyboard shortcuts
* Settings
* Advanced Git operations

### Phase 5

* Performance optimization
* Windows packaging
* Fedora RPM
* AppImage
* Auto update
* Application icon
* Production polish

---

# 34. Code Quality

ใช้ architecture ที่ maintainable

แนะนำ:

```text
src/
├── components/
│   ├── ui/
│   ├── layout/
│   ├── git/
│   ├── repository/
│   ├── commit/
│   ├── branch/
│   └── diff/
│
├── features/
│   ├── repository/
│   ├── commits/
│   ├── branches/
│   ├── working-tree/
│   ├── remotes/
│   └── settings/
│
├── stores/
├── hooks/
├── lib/
├── types/
└── styles/
```

Rust:

```text
src-tauri/
├── src/
│   ├── commands/
│   ├── git/
│   ├── repository/
│   ├── models/
│   └── main.rs
```

แยก Git abstraction ออกจาก UI

React ไม่ควรเรียก Git command โดยตรง

---

# 35. Development Rules

ก่อน implement ให้:

1. วิเคราะห์ project structure ปัจจุบัน
2. ถ้ามี code อยู่แล้ว ให้ preserve ส่วนที่ดี
3. อย่า rewrite project โดยไม่จำเป็น
4. สร้าง Design System ก่อน
5. สร้าง Application Shell
6. ทำ mock Git data ก่อนเพื่อพัฒนา UI
7. จากนั้นค่อยเชื่อม Rust/Tauri กับ Git จริง
8. ทดสอบทั้ง Windows และ Linux

ทุก feature ต้องมี:

* Loading state
* Empty state
* Error state
* Success state

---

# 36. Final Quality Bar

เมื่อเปิด Tomorrow Flow แล้ว ผู้ใช้ควรรู้สึกว่า:

> "นี่คือ Git Client ที่สร้างมาเพื่อ Developer จริง ๆ"

ไม่ใช่:

> "นี่คือเว็บ Dashboard ที่เอามาใส่ Desktop"

และไม่ใช่:

> "นี่คือ clone ของ SourceTree"

ต้องมี identity ของ **Tomorrow Flow** เอง

เป้าหมายด้าน UX:

**Fork-level usability + Linear-level polish + Tomorrow Flow identity**

เริ่มจาก **Application Shell + Repository Open + Working Tree + Commit History + Diff Viewer** ก่อน

อย่า implement feature ทั้งหมดพร้อมกัน

ให้ UI foundation และ design system มีคุณภาพก่อน แล้วค่อยขยาย Git features ทีละ Phase
