@echo off
chcp 65001 >nul
title 北京公安多智能体协同平台 - 天权（生产构建演示）
cd /d %~dp0
echo ==============================
echo  生产构建演示（更流畅）
echo  注意：请先关闭正在运行的 npm run dev（Ctrl+C）
echo ==============================
if not exist node_modules (
  echo [!] 缺少依赖，请先运行 一键启动.bat 完成安装
  pause
  exit /b 1
)
echo [1/2] 构建生产版本（约 15 秒）...
call npm run build
if errorlevel 1 (
  echo [!] 构建失败，请把上方报错发给开发者
  pause
  exit /b 1
)
echo [2/2] 启动生产预览（端口 5173，与开发同源）...
call npm run preview
pause
