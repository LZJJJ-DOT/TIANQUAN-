@echo off
chcp 65001 >nul
title 北京公安多智能体协同平台 - 天权
cd /d %~dp0
echo ==============================
echo  北京公安多智能体协同平台 - 天权
echo ==============================
if not exist node_modules (
  if exist ..\node_modules_offline.tar.gz (
    echo [1/2] 解压离线依赖包（需已安装 tar，Win10+ 自带）...
    tar -xzf ..\node_modules_offline.tar.gz
  )
)
if not exist node_modules (
  echo [1/2] 联网安装依赖...
  call npm install --registry=https://registry.npmmirror.com
)
echo [2/2] 启动服务（含语音代理）。启动后访问 http://localhost:5173
call npm run dev -- --host --port 5173
pause
