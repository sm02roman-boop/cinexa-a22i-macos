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

**CiNEXA Studio** is a native **macOS** display utility inspired by **BetterDisplay**, engineered specifically for the **Walton CiNEXA A22i (`WD215I09`)** 21.45" IPS 100Hz monitor on **Apple Silicon & Intel Macs**.

When connecting an external monitor to a MacBook through a **USB-C Hub**, macOS often leaves the MacBook screen as the Main Display and blocks native brightness/audio keys. **CiNEXA Studio** solves both natively through macOS **CoreGraphics** and **Apple Silicon `DCPAVServiceProxy` I²C DDC/CI**:

- **Live Hardware DDC/CI over Apple Silicon (`MCCS 2.2`)** — Directly reads and writes real monitor registers over `IOAVService` (with readback verification): Brightness (`0x10`), Contrast (`0x12`), Color Temp Preset (`0x14`), RGB Gain (`0x16/0x18/0x1A`), RGB Black Offset (`0x6C/0x6E/0x70`), Built-in 2W×2 Speaker Volume (`0x62` + Soft-Mute), Sharpness (`0x87`), OSD Language (`0xCC`), and Power Mode DPMS (`0xD6`).
- **GPU 256-LUT Optical Engine** — Smooth CoreGraphics 256-entry RGB gamma LUT for **Gamma (`0.70–1.50`)**, **Black Level Lift**, and **CiNEXA Eye-Care Low Blue Light Warmth**, cleanly covering features the WD215I09 firmware does not expose over DDC/CI.
- **Automatic Main Display & Auto-Apply Profile on USB-C Hub Connect** — Watches hot-plug topology in the background, waits for your USB-C hub link to settle, promotes your **CiNEXA A22i** to **Main Display** (`origin (0, 0)`), aligns your MacBook (`Above`, `Left`, `Right`, `Below`), and optionally applies your preferred preset automatically.
- **6 Calibrated WD215I09 Presets + Day/Night Circadian Auto-Schedule** — Instant 1-click switching between *CiNEXA Standard 100Hz*, *Deep Coding (Eye-Care)*, *100Hz Fast Gaming*, *Cinema / Movie*, *Paper Reading (Low Blue)*, and *Late Night Dim*, plus automatic Day/Night hour-based switching.
- **`⌘K` Spotlight Command Palette & BetterDisplay-Style Menu Bar Tray** — Press `⌘K` anywhere to jump to profiles, brightness, speaker volume, Un-Mirror, or Main Display; or control everything straight from the native macOS Menu Bar dropdown without opening the window.
- **Native Resolution, HiDPI & 100Hz Mode Switcher** — Enumerates and applies real `CGDisplayCopyAllDisplayModes` resolutions, Retina HiDPI scaling, rotation, mirroring/extending, and 60Hz / 75Hz / 100Hz refresh rates.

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

## Downloads (macOS Apple Silicon)

Download the latest compiled macOS installer (`v1.1.0`) from **[GitHub Releases](https://github.com/sm02roman-boop/cinexa-a22i-macos/releases/latest)**:

- **`CiNEXA-Studio-1.1.0-macOS-AppleSilicon.dmg`** — Drag-and-drop macOS installer
- **`CiNEXA-Studio-1.1.0-macOS-AppleSilicon.app.tar.gz`** — Portable `.app` bundle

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
