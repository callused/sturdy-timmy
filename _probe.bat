@echo off
cd /d "%~dp0"
set LOG=%~dp0.sturdy-local\probe.txt
echo === GIT === > "%LOG%"
git --version >> "%LOG%" 2>&1
echo === GH CLI === >> "%LOG%"
gh --version >> "%LOG%" 2>&1
echo === GH AUTH === >> "%LOG%"
gh auth status >> "%LOG%" 2>&1
echo === GIT USER === >> "%LOG%"
git config --global user.name >> "%LOG%" 2>&1
git config --global user.email >> "%LOG%" 2>&1
echo === CRED HELPER === >> "%LOG%"
git config --global credential.helper >> "%LOG%" 2>&1
echo === REPO STATE === >> "%LOG%"
git status --short >> "%LOG%" 2>&1
git log --oneline -3 >> "%LOG%" 2>&1
echo DONE >> "%LOG%"
