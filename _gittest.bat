@echo off
cd /d "%~dp0"
set LOG=%~dp0.sturdy-local\gittest.txt
echo RUNNING FROM EXPLORER > "%LOG%"
echo --- git --version --- >> "%LOG%"
"C:\Program Files\Git\cmd\git.exe" --version >> "%LOG%" 2>&1
echo --- git init --- >> "%LOG%"
"C:\Program Files\Git\cmd\git.exe" init -b main >> "%LOG%" 2>&1
echo --- git add --- >> "%LOG%"
"C:\Program Files\Git\cmd\git.exe" add -A >> "%LOG%" 2>&1
echo --- git commit --- >> "%LOG%"
"C:\Program Files\Git\cmd\git.exe" -c user.name="Philippe Tapsoba" -c user.email="tapsobabusiness@gmail.com" commit -m "SturdyBuddy MVP: Timmy 2.0 state machine, living world, hero loop, extension, zero-dep local dev server" >> "%LOG%" 2>&1
echo --- git log --- >> "%LOG%"
"C:\Program Files\Git\cmd\git.exe" log --oneline >> "%LOG%" 2>&1
echo FINISHED >> "%LOG%"
exit
