@echo off
chcp 65001 >nul
cd /d "%~dp0"
rem Node.js の場所を確実に通す（再起動していなくても動くように）
set "PATH=C:\Program Files\nodejs;%PATH%"
echo ============================================
echo   輸入管理システムを起動します
echo   （この黒い画面は閉じないでください）
echo ============================================
echo.
echo 起動中... しばらくお待ちください。
echo 準備ができたら自動でブラウザが開きます。
echo.
start "" cmd /c "timeout /t 8 >nul & start http://localhost:3000"
call npm run dev
pause
