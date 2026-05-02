# Sturdy — Timmy keeps you sturdy

Sturdy is a local-first desktop app concept. Timmy is a small gorilla accountability pet who helps you start focus blocks, track tasks, and test intervention flows.

## Current status

This is an MVP scaffold. The app runs as a web app and can be wrapped by Electron. Browser/computer awareness is currently demo/simulated unless a real native bridge is added later.

## Tech Stack

- Electron
- React 18
- Vite
- TypeScript
- Tailwind CSS
- Framer Motion
- Zustand
- Lucide React

## Setup on Windows

Open PowerShell in this folder, then run:

```powershell
npm install
npm run dev
```

Open:

```text
http://localhost:5173
```

To run the Electron desktop window:

```powershell
npm run electron:dev
```

To build:

```powershell
npm run build
npm run electron:build
```

## Folders

- `electron/` — desktop wrapper
- `src/` — React app
- `src/pages/` — main screens
- `src/components/` — reusable UI
- `src/store.ts` — app state
- `extension/` — future Chrome extension scaffold
