#!/usr/bin/env bash
# whisper-transcribe: 调用 whisper-cpp + large-v3-turbo 转录音频/视频
# 用法: transcribe.sh <input-file> [output-dir]
# 输出: <basename>.srt / .txt / .json (与输入同目录)

set -e

WHISPER_CLI="C:\\Users\\16008\\bin\\whisper-cli.exe"
MODEL="C:\\Users\\16008\\whisper-cpp\\models\\ggml-large-v3-turbo.bin"

if [ -z "$1" ]; then
    echo "用法: transcribe.sh <input-file> [output-dir]"
    echo "  input-file: 音频 (flac/mp3/ogg/wav) 或视频 (mp4/mkv/webm 等)"
    echo "  output-dir: 可选，默认与输入同目录"
    exit 1
fi

INPUT="$1"
OUTDIR="${2:-$(dirname "$INPUT")}"
BASENAME="$(basename "$INPUT" | sed 's/\.[^.]*$//')"

# Windows 路径转义
INPUT_WIN=$(cygpath -w "$INPUT" 2>/dev/null || echo "$INPUT")
OUTDIR_WIN=$(cygpath -w "$OUTDIR" 2>/dev/null || echo "$OUTDIR")

# 如果是视频，先抽音频
TEMP_WAV=""
EXT="${INPUT##*.}"
EXT_LOWER=$(echo "$EXT" | tr '[:upper:]' '[:lower:]')
if [[ "$EXT_LOWER" =~ ^(mp4|mkv|webm|mov|avi|flv|ts|m4v)$ ]]; then
    TEMP_WAV="$OUTDIR/$BASENAME.wav"
    echo "[transcribe] 抽音频: $INPUT → $TEMP_WAV"
    ffmpeg -y -i "$INPUT" -vn -acodec pcm_s16le -ar 16000 -ac 1 "$TEMP_WAV" -loglevel warning
    INPUT_WIN=$(cygpath -w "$TEMP_WAV" 2>/dev/null || echo "$TEMP_WAV")
fi

cd "$OUTDIR"

echo "[transcribe] 调用 whisper-cli (large-v3-turbo)..."
"$WHISPER_CLI" \
    -m "$MODEL" \
    -f "$INPUT_WIN" \
    -l auto \
    -osrt -otxt -ojf \
    --print-progress \
    --split-on-word

# 清理临时 wav
if [ -n "$TEMP_WAV" ] && [ -f "$TEMP_WAV" ]; then
    rm -f "$TEMP_WAV"
    echo "[transcribe] 清理临时 wav"
fi

echo ""
echo "[transcribe] 输出文件:"
ls -la "$OUTDIR/$BASENAME".{srt,txt,json} 2>/dev/null | awk '{print "  " $NF " (" $5 " bytes)"}'