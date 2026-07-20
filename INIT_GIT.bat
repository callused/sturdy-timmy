@echo off
title SturdyBuddy - git init
cd /d "%~dp0"

echo.
echo   Creating the git repository...
echo.

git init -b main
git add -A
git commit -m "SturdyBuddy MVP: Timmy 2.0 state machine, living world, hero loop, extension, zero-dep local dev server"

echo.
echo   ============================================================
echo    Local repo created. To publish to GitHub:
echo.
echo    1. Make an EMPTY repo at https://github.com/new
echo         name: sturdybuddy      (do NOT add a README)
echo.
echo    2. Run these two lines (replace YOURNAME):
echo         git remote add origin https://github.com/YOURNAME/sturdybuddy.git
echo         git push -u origin main
echo.
echo    Or just open GitHub Desktop - it will see this folder.
echo   ============================================================
echo.
git log --oneline
echo.
pause
