@echo off
REM whisper-transcribe: 调用 whisper-cpp + large-v3-turbo 转录音频/视频
REM 用法: transcribe.bat <input-file> [output-dir]
REM 输出: <basename>.srt / .txt / .json (与输入同目录)

setlocal

set "WHISPER_CLI=C:\Users\16008\bin\whisper-cli.exe"
set "MODEL=C:\Users\16008\whisper-cpp\models\ggml-large-v3-turbo.bin"

if "%~1"=="" (
    echo Usage: %~nx0 ^<input-file^> [output-dir]
    echo   input-file: audio ^(flac/mp3/ogg/wav^) or video ^(mp4/mkv/webm^)
    echo   output-dir: optional, default same as input
    exit /b 1
)

set "INPUT=%~1"
set "OUTDIR=%~2"
if "%OUTDIR%"=="" set "OUTDIR=%~dp1"
set "BASENAME=%~n1"

REM 如果是视频，先抽音频
set "AUDIO_INPUT=%INPUT%"
for %%E in (mp4 mkv webm mov avi flv ts m4v) do (
    if /i "%~x1"==".%%E" (
        echo [transcribe] 抽音频: %INPUT%
        ffmpeg -y -i "%INPUT%" -vn -acodec pcm_s16le -ar 16000 -ac 1 "%OUTDIR%%BASENAME%.wav" -loglevel warning
        set "AUDIO_INPUT=%OUTDIR%%BASENAME%.wav"
        goto :transcribe
    )
)

:transcribe
echo [transcribe] 调用 whisper-cli ^(large-v3-turbo^)...
"%WHISPER_CLI%" -m "%MODEL%" -f "%AUDIO_INPUT%" -l auto -osrt -otxt -ojf --print-progress --split-on-word

REM 清理临时 wav
if /i not "%AUDIO_INPUT%"=="%INPUT%" (
    del /f /q "%AUDIO_INPUT%" 2>nul
    echo [transcribe] 清理临时 wav
)

echo.
echo [transcribe] 输出文件:
dir /b "%OUTDIR%%BASENAME%.srt" "%OUTDIR%%BASENAME%.txt" "%OUTDIR%%BASENAME%.json" 2>nul

endlocal