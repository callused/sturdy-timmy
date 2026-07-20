# Finishing the GitHub push — 2 minutes, one time only

## Where it stands right now ✅

- **Repo created on GitHub:** https://github.com/sob4music-afk/sturdybuddy — **Private**, empty, waiting.
- **Local git repo:** created, `main` branch, **2 commits**, all 141 files staged and committed.
- **Remote:** already wired to the GitHub URL.
- **Everything is ready.** The only missing step is authentication.

## What's blocking it (diagnosed, not guessed)

**Avast is killing git's child processes.** Proof from a full git trace:

```
git ls-remote → connected to github.com:443 ✅ → HTTP 401 (normal, private repo) ✅
→ run_command: 'git credential-manager get'  ← Avast kills this, exit 128
```

Every git command run *anywhere* on this machine — Explorer, cmd, any tool — returns
`BUG (fork bomb): C:\Program Files\Git\bin\git.exe`. Networking is fine; git simply
can't launch the helper that reads your saved GitHub login. GitHub Desktop won't
launch either, for the same reason.

This also means: **git is broken machine-wide for all future dev work**, not just this push.
Worth fixing regardless.

## Fix it (do this once)

1. Open **Avast** → **Menu** → **Settings** → **General** → **Exceptions** → **Add Exception**
2. Add these two paths:
   - `C:\Program Files\Git\`
   - `C:\Users\taptp\AppData\Local\GitHubDesktop\`
3. Also check **Protection → Core Shields → Behavior Shield → blocked apps** and un-block
   `git.exe` if it's listed there.

## Then publish (one double-click)

Double-click **`_push3.bat`** in this folder.

A browser window will open asking you to authorize GitHub — you're already signed in as
`sob4music-afk`, so it's one click. When it closes, the push completes.

**Verify it worked** — the log lands at `.sturdy-local\push3.txt` and should end with:
```
push_exit=0
<sha>  refs/heads/main
```
And https://github.com/sob4music-afk/sturdybuddy will show 141 files.

## If you'd rather not touch Avast

Two alternatives that skip local git entirely:

- **github.dev** — open https://github.dev/sob4music-afk/sturdybuddy , drag the whole
  `sturdybuddy-app` folder into the file explorer panel, then commit from the sidebar.
  Runs fully in the browser with your existing login.
- **GitHub Desktop** after adding the Avast exception — it will find this folder
  automatically (it's already a git repo with commits) and "Publish" in one click.

## Note on accounts

Your saved Windows credential is for GitHub user **`callused`**, but the repo was created
under **`sob4music-afk`** (the account signed into Chrome). After the Avast fix, the
authorize prompt will store `sob4music-afk` correctly. If you'd rather the repo live under
`callused` — alongside your existing `sturdy-timmy` repo — say so and I'll repoint the
remote; it's one line.
