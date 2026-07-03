#!/usr/bin/env bash
# video-learning: 调用硅基流动 SenseVoiceSmall 转录音频/视频
# 用法: transcribe.sh <input-file> [output-dir]
# 输出: <basename>_sensevoice.txt (与输入同目录，默认)
# API Key 从 E:/Desktop/me-os/.env 读取

set -e

if [ -z "$1" ]; then
    echo "用法: transcribe.sh <input-file> [output-dir]"
    echo "  input-file: 音频 (flac/mp3/ogg/wav/m4a) 或视频 (mp4/mkv/webm/mov/avi/flv/ts/m4v)"
    echo "  output-dir: 可选，默认与输入同目录"
    exit 1
fi

# 读 API Key（裸字符串，在 .env 注释行 "硅基流动" 下面）
ENV_FILE="E:/Desktop/me-os/.env"
if [ ! -f "$ENV_FILE" ]; then
    echo "[error] 找不到 $ENV_FILE"
    exit 1
fi
SF_KEY=$(awk '/硅基流动/{found=1; next} found && /^sk-/{print; exit}' "$ENV_FILE")
if [ -z "$SF_KEY" ]; then
    echo "[error] 在 .env 里没找到硅基流动 API Key"
    exit 1
fi
echo "[video-learning] API Key 长度: ${#SF_KEY} 字符"

INPUT="$1"
OUTDIR="${2:-$(dirname "$INPUT")}"
BASENAME="$(basename "$INPUT" | sed 's/\.[^.]*$//')"
OUTFILE="$OUTDIR/${BASENAME}_sensevoice.txt"

# Windows 路径转 cygpath
INPUT_WIN=$(cygpath -w "$INPUT" 2>/dev/null || echo "$INPUT")

# 如果是视频，先抽音频
TEMP_WAV=""
EXT="${INPUT##*.}"
EXT_LOWER=$(echo "$EXT" | tr '[:upper:]' '[:lower:]')
if [[ "$EXT_LOWER" =~ ^(mp4|mkv|webm|mov|avi|flv|ts|m4v)$ ]]; then
    TEMP_WAV="$OUTDIR/$BASENAME.wav"
    echo "[video-learning] 抽音频: $INPUT → $TEMP_WAV"
    ffmpeg -y -i "$INPUT" -vn -acodec pcm_s16le -ar 16000 -ac 1 "$TEMP_WAV" -loglevel warning
    INPUT_FOR_API="$TEMP_WAV"
else
    INPUT_FOR_API="$INPUT"
fi

echo "[video-learning] 调用硅基流动 SenseVoiceSmall..."
START=$(date +%s)
# Windows git bash 下 $TEMP=/tmp（cygwin 虚拟），python 找不到；强制用 Windows 临时
RESP_FILE="C:/Users/16008/AppData/Local/Temp/sf_resp_$$.json"
rm -f "$RESP_FILE" 2>/dev/null
curl -s "https://api.siliconflow.cn/v1/audio/transcriptions" \
    -H "Authorization: Bearer $SF_KEY" \
    -F "model=FunAudioLLM/SenseVoiceSmall" \
    -F "file=@$INPUT_FOR_API" \
    -F "response_format=json" > "$RESP_FILE"
END=$(date +%s)
echo "[video-learning] 耗时: $((END-START))s"

# 解析 {"text": "..."} → 纯文本（强制 UTF-8 避免 Windows GBK 编码 emoji 失败）
TEXT=$(PYTHONIOENCODING=utf-8 python -c "import json; print(json.load(open(r'$RESP_FILE', encoding='utf-8')).get('text',''))")
rm -f "$RESP_FILE"

# 清理临时 wav
if [ -n "$TEMP_WAV" ] && [ -f "$TEMP_WAV" ]; then
    rm -f "$TEMP_WAV"
    echo "[video-learning] 清理临时 wav"
fi

# 保存
printf '%s' "$TEXT" > "$OUTFILE"
echo "[video-learning] 输出: $OUTFILE"
echo "[video-learning] 字符数: ${#TEXT}"
