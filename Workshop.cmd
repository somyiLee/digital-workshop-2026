@echo off
setlocal
chcp 65001 >nul
title AC Digital Workshop v4.4
pushd "%~dp0." || exit /b 1
set "WORKSHOP_NODE=node.exe"
if exist "%ProgramFiles%\nodejs\node.exe" set "WORKSHOP_NODE=%ProgramFiles%\nodejs\node.exe"
if exist "%~dp0node.exe" set "WORKSHOP_NODE=%~dp0node.exe"
"%WORKSHOP_NODE%" -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)" >nul 2>&1
if errorlevel 1 goto practice
if /I "%~1"=="--lan" goto event
echo [v4.4] 이 PC에서 진행자 화면을 엽니다. 진행 중에는 창을 닫지 마세요.
"%WORKSHOP_NODE%" server\windows.js
goto check
:event
echo [v4.4] 행사 Wi-Fi 모드입니다. 같은 네트워크의 기기에서 진행자 화면도 열 수 있습니다.
echo 신뢰할 수 있는 네트워크에서만 사용하세요. 종료하려면 Ctrl+C를 누르세요.
"%WORKSHOP_NODE%" server\windows.js --lan
:check
if errorlevel 1 pause
popd
exit /b
:practice
echo 이 PC에 Node.js 22.13 이상이 필요합니다. 가상 참여자 21명의 연습 화면을 엽니다.
echo 다른 기기에서 접속하려면 Node.js 22.13 이상을 설치한 뒤 다시 실행해 주세요.
start "" "%~dp0Workshop-v4.4.html"
popd
pause
