---
name: whisper-transcribe
description: 本地音视频转文字（whisper-cpp + large-v3-turbo），输出 txt/srt 字幕。处理 B 站视频、本地 mp4/webm/mkv 或任意音频文件（mp3/wav/flac/ogg）。用户说"转录/提取字幕/生成 srt/语音转文字"时触发。默认走 C:\Users\16008\whisper-cpp\models\ggml-large-v3-turbo.bin，禁止下载 openai-whisper/faster-whisper。
---

# whisper-transcribe

## 触发条件
- 本地视频学习，需要把音频转成文字
- 用户说"转录这个视频 / 提取字幕 / 生成 srt / 语音转文字"
- B 站视频、本地 mp4/webm/mkv 等任何带音轨的视频
- 任何 flac/mp3/ogg/wav 音频文件

## 默认路径（强制使用，不要换其他模型）
- **可执行**：`C:\Users\16008\bin\whisper-cli.exe`
- **模型**：`C:\Users\16008\whisper-cpp\models\ggml-large-v3-turbo.bin`
- **格式**：whisper-cpp + large-v3-turbo
- **加速**：默认 GPU（NVIDIA RTX 4060 Laptop），CUDA 12.8

## 执行步骤
1. 如果输入是视频（mp4/mkv/webm）→ 先用 ffmpeg 抽 16kHz mono wav
2. 调用 whisper-cli（详见下方 helper script）
3. 同时输出 srt + txt + json-full（含词级时间戳）
4. 完成后清理中间 wav（可选）

## 一键调用
```bash
bash "E:/Desktop/me-os/skills/whisper-transcribe/transcribe.sh" <input>
```

## 注意事项
- **不要下载 openai-whisper / faster-whisper / 其他格式的模型** — 用户已下好 large-v3-turbo，禁止重复下载
- **不要用 whisper Python 包** — 它会触发自动下载 base/small/medium 等模型，浪费时间和带宽
- 如果用户明确说"换模型"或"升级模型"，才考虑其他路径
- large-v3-turbo 显存占用 ~3GB，RTX 4060 8GB 完全够用
- 中文识别率 large-v3-turbo > small > base，不用怀疑质量

## 已知坑
- whisper-cpp 默认输出文件名跟输入同名同目录，会覆盖已有文件
- 长视频（>1 小时）建议用 `--split-on-word` 改善对齐
- 中文音频需要在 prompt 里给一点上下文（如专业术语）能显著改善识别率