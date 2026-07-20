@echo off
cd /d "%~dp0"
set LOG=%~dp0.sturdy-local\push.txt
set GIT=C:\Users\taptp\AppData\Local\GitHubDesktop\app-3.5.8\resources\app\git\cmd\git.exe

echo === cleanup temp diagnostic files === > "%LOG%"
"%GIT%" rm --cached _probe.bat _gittest.bat _gittest2.bat _push.bat >> "%LOG%" 2>&1
del /q _probe.bat _gittest.bat >nul 2>&1
"%GIT%" add -A >> "%LOG%" 2>&1
"%GIT%" -c user.name="Philippe Tapsoba" -c user.email="tapsobabusiness@gmail.com" commit -q -m "chore: drop local diagnostic scripts" >> "%LOG%" 2>&1

echo === remote === >> "%LOG%"
"%GIT%" remote remove origin >> "%LOG%" 2>&1
"%GIT%" remote add origin https://github.com/sob4music-afk/sturdybuddy.git >> "%LOG%" 2>&1
"%GIT%" remote -v >> "%LOG%" 2>&1

echo === push === >> "%LOG%"
"%GIT%" -c credential.helper=manager push -u origin main >> "%LOG%" 2>&1
echo push_exit=%errorlevel% >> "%LOG%"

echo === state === >> "%LOG%"
"%GIT%" log --oneline >> "%LOG%" 2>&1
"%GIT%" status -sb >> "%LOG%" 2>&1
echo FINISHED >> "%LOG%"
exit
