@echo off
cd /d "%~dp0"
set LOG=%~dp0.sturdy-local\gittest2.txt
set GIT=C:\Users\taptp\AppData\Local\GitHubDesktop\app-3.5.8\resources\app\git\cmd\git.exe
echo TESTING GITHUB DESKTOP'S BUNDLED GIT > "%LOG%"
"%GIT%" --version >> "%LOG%" 2>&1
echo --- init --- >> "%LOG%"
"%GIT%" init -b main >> "%LOG%" 2>&1
echo --- add --- >> "%LOG%"
"%GIT%" add -A >> "%LOG%" 2>&1
echo --- commit --- >> "%LOG%"
"%GIT%" -c user.name="Philippe Tapsoba" -c user.email="tapsobabusiness@gmail.com" commit -m "SturdyBuddy MVP: Timmy 2.0 state machine, living world (monkey room, boss battles, jungle fm), hero loop, Chrome extension, zero-dependency local dev server" >> "%LOG%" 2>&1
echo --- log --- >> "%LOG%"
"%GIT%" log --oneline >> "%LOG%" 2>&1
echo --- count --- >> "%LOG%"
"%GIT%" ls-files >> "%LOG%.files" 2>&1
echo FINISHED >> "%LOG%"
exit
