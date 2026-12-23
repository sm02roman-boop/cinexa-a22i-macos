<div align="center">

<img src="./docs/assets/banner.svg" alt="CiNEXA Studio — Walton CiNEXA A22i for macOS" width="100%" />

<br />
<br />

[![Build macOS Universal](https://img.shields.io/github/actions/workflow/status/sm02roman-boop/cinexa-a22i-macos/build-macos.yml?style=flat-square&label=macOS%20Universal%20Build&logo=apple&logoColor=white)](https://github.com/sm02roman-boop/cinexa-a22i-macos/actions/workflows/build-macos.yml)
[![Release](https://img.shields.io/github/v/release/sm02roman-boop/cinexa-a22i-macos?style=flat-square&color=0A84FF&label=Release)](https://github.com/sm02roman-boop/cinexa-a22i-macos/releases/latest)
[![macOS](https://img.shields.io/badge/macOS-12%2B%20Apple%20Silicon%20%26%20Intel-30D158?style=flat-square&logo=macos&logoColor=white)](https://github.com/sm02roman-boop/cinexa-a22i-macos/releases/latest)
[![Rust + Tauri 2](https://img.shields.io/badge/Core-Rust%20%2B%20Tauri%202-F5B942?style=flat-square&logo=rust&logoColor=white)](#languages-and-technology-stack)

<br />

**[Overview](#overview)** &nbsp;·&nbsp;
**[USB-C Hub Auto Main Display](#usb-c-hub-auto-main-display)** &nbsp;·&nbsp;
**[Architecture](#architecture)** &nbsp;·&nbsp;
**[Tech Stack](#languages-and-technology-stack)** &nbsp;·&nbsp;
**[Download macOS DMG](#downloads-macos-universal)**

</div>

---

## Overview

**CiNEXA Studio** is a native **macOS** display utility inspired by **BetterDisplay**, engineered specifically for the **Walton CiNEXA A22i (`WD215I09`)** 21.45" IPS 100Hz monitor.

When connecting an external monitor to a MacBook through a **USB-C Hub**, macOS often leaves the MacBook screen as the Main Display (keeping the Menu Bar and Dock on the laptop) and blocks standard hardware DDC brightness controls. **CiNEXA Studio** solves both natively through macOS **CoreGraphics**:

- **Automatic Main Display on USB-C Hub Connect** — Watches macOS display hot-plug topology in the background, waits for your USB-C hub's HDMI/DisplayPort link to stabilize, and automatically promotes your **CiNEXA A22i** to **Main Display** (`origin (0, 0)`) while cleanly aligning your MacBook screen (`Above`, `Left`, `Right`, or `Below`).
- **BetterDisplay-Style Luminance & Eye-Care Control** — Smooth 256-entry CoreGraphics RGB gamma LUT brightness dimming and CiNEXA Low Blue Light warmth that work reliably even through USB-C hubs that strip I²C DDC/CI.
- **Native Resolution, HiDPI & 100Hz Mode Switcher** — Enumerates and applies real `CGDisplayCopyAllDisplayModes` resolutions, Retina HiDPI scaling, and 60Hz / 75Hz / 100Hz refresh rates.
- **Menu Bar App & Launch at Login** — Lives quietly in your macOS menu bar with one-click *Promote External Display to Main* and optional `~/Library/LaunchAgents/com.cinexa.studio.plist` autostart.

---

## Spatial Studio Interface

Unlike conventional left-sidebar display utilities, **CiNEXA Studio** uses a **Matte Carbon Spatial Desk-First interface** with a centered floating capsule dock, live physical desk topology stage (Walton CiNEXA A22i + USB-C Hub link + MacBook Display), tactile camera-dial optical faders, and a floating bottom HUD strip:

<div align="center">
  <img src="./docs/assets/preview-spatial-stage.png" alt="CiNEXA Studio Spatial Desk Stage Interface" width="96%" />
  <br />
  <sub><b>Spatial Desk Stage</b> — Live monitor arrangement, USB-C Hub Auto-Main status, optical luminance/warmth faders, and floating quick-action HUD.</sub>
</div>

---

## USB-C Hub Auto Main Display

1. Plug in your **USB-C Hub** connected to the **Walton CiNEXA A22i (`WD215I09`)**.
2. CiNEXA Studio's background Rust watcher detects the new `CGDirectDisplayID`.
3. Matches your display by **Model Keywords** (`WD215I09, CiNEXA, A22i, Walton`), **Any External Display** (ideal if your USB-C hub masks the monitor name), or a **Pinned Display ID**.
4. Waits your configured **USB-C Hub Settle Delay** (default `1800 ms`) so display link training finishes cleanly.
5. Commits a permanent `CGBeginDisplayConfiguration` → `CGConfigureDisplayOrigin(target, 0, 0)` → `CGCompleteDisplayConfiguration` transaction, moving the macOS **Menu Bar & Dock** onto the CiNEXA A22i automatically.

---

## Architecture

```mermaid
flowchart LR
    UI["React 19 + TypeScript UI\n(BetterDisplay-Inspired Studio Views)"] <-->|Tauri 2 IPC| CMD["Rust Core & USB Hub Watcher\n(commands.rs · lib.rs)"]
    CMD --> CG["macOS CoreGraphics FFI\nCGConfigureDisplayOrigin · CGDisplaySetDisplayMode\nCGSetDisplayTransferByTable"]
    CMD --> SP["macOS System Profiler & LaunchAgents\nsystem_profiler SPDisplaysDataType · plist"]
    CG <--> MON["MacBook Built-in +\nWalton CiNEXA A22i (WD215I09)\nvia USB-C Hub"]
```

---

## Languages and Technology Stack

| Language | Layer | Responsibilities |
| :--- | :--- | :--- |
| **Rust** (`Edition 2021`) | Native macOS Backend | Direct `CoreGraphics` & `CoreFoundation` FFI, USB-C hub hot-plug display watcher thread, `CGConfigureDisplayOrigin` Main Display promotion, `CGSetDisplayTransferByTable` 256-LUT gamma dimming & warmth, `LaunchAgents` plist management, and macOS Menu Bar tray. |
| **TypeScript** (`5.8`, strict) | Desktop Interface | BetterDisplay-inspired macOS studio UI, visual Display Arrangement Canvas, USB Hub Auto-Main rule editor, HiDPI/100Hz switcher, profiles, and JSON diagnostics export. |
| **CSS / Tailwind CSS v4** | macOS Design System | Obsidian Sonoma/Sequoia visual language (`#0C0E13` / `#161A23` / `#0A84FF` / `#30D158` / `#FF9F0A`), SF Pro typography, and Control Center pill sliders. |
| **HTML5** | WebView Host | Native WKWebView entry shell with macOS overlay titlebar integration. |
| **YAML & Shell** | CI/CD Release Pipeline | Automated `macos-latest` GitHub Actions build producing Universal (`aarch64` + `x86_64`) `.dmg` and `.app` releases. |

---

## Downloads (macOS Universal)

Download the latest compiled Universal macOS installer (works natively on **Apple Silicon M1–M4** and **Intel Macs**) from **[GitHub Releases](https://github.com/sm02roman-boop/cinexa-a22i-macos/releases/latest)**:

- **`CiNEXA-Studio-1.0.0-macOS-universal.dmg`** — Drag-and-drop macOS installer
- **`CiNEXA-Studio-1.0.0-macOS-universal.app.tar.gz`** — Portable `.app` bundle

> **First Launch Tip:** Because this open-source build is not notarized with a paid Apple Developer certificate, on first launch right-click **CiNEXA Studio.app → Open** (or run `xattr -cr "/Applications/CiNEXA Studio.app"` in Terminal).

---

## Building From Source (macOS)

```bash
git clone https://github.com/sm02roman-boop/cinexa-a22i-macos.git
cd cinexa-a22i-macos
npm ci
npm run tauri dev
npm run tauri build -- --target universal-apple-darwin
```

---

<div align="center">

**CiNEXA Studio** — *Walton CiNEXA A22i (WD215I09) for macOS*

<sub>Made with love Roman</sub>

</div>
