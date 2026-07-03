@echo off
REM video-learning Windows 入口（stub）
REM 由于 cmd 处理含空格路径复杂，请直接用 git bash:
REM   bash "E:\Desktop\me-os\skills\video-learning\transcribe.sh" <input>

if "%~1"=="" (
    echo 用法: %~nx0 ^<input-file^> [output-dir]
    echo 注意: 请用 git bash 直接运行 transcribe.sh，本 .bat 是 stub
    exit /b 1
)

echo [video-learning] 请用 git bash 跑:
echo   bash "E:\Desktop\me-os\skills\video-learning\transcribe.sh" "%~1" "%~2"
exit /b 1
