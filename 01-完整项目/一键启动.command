#!/bin/bash
# 天权平台 · 一键启动（macOS）
cd "$(dirname "$0")"
echo "=============================="
echo " 北京公安多智能体协同平台 · 天权"
echo "=============================="
# 优先使用离线依赖包
if [ ! -d node_modules ] && [ -f ../node_modules_offline.tar.gz ]; then
  echo "[1/2] 解压离线依赖（首次启动，约 1-2 分钟）..."
  tar xzf ../node_modules_offline.tar.gz
fi
if [ ! -d node_modules ]; then
  echo "[1/2] 离线包缺失，改为联网安装依赖..."
  npm install --registry=https://registry.npmmirror.com || npm install
fi
echo "[2/2] 启动服务（含语音代理）..."
echo "启动后请用浏览器访问: http://localhost:5173"
npm run dev -- --host --port 5173
