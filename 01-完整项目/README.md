# 北京公安多智能体协同平台（演示 Demo）

> **可交互、可演示、视觉完整的高保真 Demo 系统** —— 用于方案汇报与产品演示。
>
> ⚠️ 全部数据（用户/警情/案件/数据库/文档/视频/智能体执行过程等）均为**本地 Mock 模拟数据**。
> 不连接真实公安系统、真实数据库或真实模型接口，不包含任何真实人员隐私信息与警务敏感数据。

---

## 一、快速启动

```bash
npm install
npm run dev
```

打开浏览器访问 <http://localhost:5173>（建议 1920×1080 分辨率演示）。

> **「天权」启动页**：首次打开先进入全屏品牌启动页（深蓝底色 #071A33，图片就绪后 800ms 淡入，带极弱呼吸光与鼠标视差）。
> 叠加**克制的金色动态光效**（与原图金色元素像素级对齐）：「天权」标题呼吸光与每 5.4s 一道金色扫光、北斗七星各自随机闪烁、天权星（第 4 星）3s 脉冲光环、星链流动光点（5.6s 走完）、水平光线 Lens Flare、底部地形金色粒子闪光；点击任意位置产生极淡金色波纹后进入系统。
> **点击页面任意区域 / 按 Enter / Space** 即可进入系统（波纹 640ms + 离场动画约 720ms：轻微放大提亮后淡出）。
> 汇报中途如需重新展示启动页：右上角 **设置菜单 → 返回启动页**，或直接访问 <http://localhost:5173/#/welcome>（不刷新数据、不重置配置）。

生产构建：

```bash
npm run build && npm run preview
```

---

## 二、核心产品理念

**一个主智能体 + N 个专业子智能体**：用户只需把任务告诉「公安总控智能体」，系统自动完成——

```
自动理解 → 自动找人 → 自动组队 → 自动分工 → 调用 Skill → 查询数据
→ Agent 协同 → 形成结果 → 人工确认 → 沉淀经验
```

四大支柱：

| 支柱 | 定位 |
| ---- | ---- |
| **Zcode** | 创建和迭代智能体 |
| **AutoClaw** | 组织和协同智能体 |
| **FDE** | 让智能体理解并使用公安数据 |
| **Skill** | 把公安业务经验沉淀为可复用能力 |

完整闭环：`数据 → Skill → Agent → 多Agent协同 → 业务结果 → 专家反馈 → 持续进化`

---

## 三、11 个功能模块

| 模块 | 说明 |
| ---- | ---- |
| 工作台 | 我的 AI 团队今天正在做什么（KPI / 团队状态 / 进行中任务 / 最近协同任务） |
| **指挥中心** | 最核心页面：任务群聊式多智能体协作（三列：任务列表 / 群聊 / 执行图） |
| **天权助手** | 语音指挥终端：说一句话 → ASR → 总控理解拆解 → AutoClaw 调度多智能体 → TTS 播报（详见下文） |
| 智能体广场 | 应用商店式管理 15 个智能体（含详情、模型绑定、Skill 配置） |
| Skill 中心 | 80+ Skill 卡片与可视化工作流 |
| 数据融合中心（FDE） | 「让模型理解数据库」：Schema 解析 → 字段语义 → 本体映射 → 统一数据空间 |
| 多模态中心 | 模拟上传图片/视频/音频/PDF，一键创建多模态联合分析任务 |
| Zcode 智能研发 | 代码生成 + 「创建智能体」演示（可发布新智能体到广场） |
| 知识库 | 知识资产管理 + Agentic Search 智能问答 |
| 评测与进化 | 进化闭环、版本演进（83%→96%）、质量雷达、评测记录 |
| 模型与工具 | GLM-5.3 / 多模态 / Embedding / Rerank 模型 + 15 个工具（全部已连接） |
| 系统管理 | 用户角色 / 权限矩阵 / 运行日志 / 系统状态 / 演示声明 |

---

## 四、5 个一键演示任务（指挥中心）

| # | 任务 | 看点 |
| - | ---- | ---- |
| Demo 1 | **海淀某警情综合分析** | 完整剧本：任务拆解 7 步 → 5 个 Agent 加入群聊并行执行（材料/视频/数据/法规）→ 报告汇总 → 人工确认 |
| Demo 2 | 近 30 天警情趋势分析 | 自然语言转 SQL → 跨库统计 → 趋势图表（含异常峰值解读）→ 分析报告 |
| Demo 3 | 视频事件分析 | 视频抽帧 → 事件时间轴（00:12/00:48/01:32/02:11）→ 多模态对齐 |
| Demo 4 | 跨数据库信息查询 | FDE 专场：先理解库表语义，再跨库关联查询，结果可溯源 |
| Demo 5 | 开发新的公安智能体 | Zcode 一键生成「重复警情分析助手」→ 自动评测 → **人工确认发布到智能体广场** |

**演示操作要点**

- 点击左侧「演示任务」即可回放；聊天顶部支持 **1x/2x/4x 倍速** 与「重新演示」
- 播放到「需要人工确认」时任务暂停，点击 **确认通过** 后继续并归档
- 右侧「任务执行图」实时展示 DAG 节点状态（灰等待/蓝执行/绿完成/橙待确认）
- 聊天输入框可自由输入，总控智能体会给出引导回复
- 支持「添加 Agent」拉群、「人工干预」下发指令、「导出结果」查看/打印完整情况报告

**深链直达**（便于汇报跳转）：`http://localhost:5173/#/command?task=task-demo1`

---

## 四·五、天权助手 · 语音指挥终端

**「人说话 → 天权理解 → AI 团队执行 → 天权汇报」**——语音不是聊天能力，而是控制整个多智能体系统的新入口。

- **六状态语音球**：READY 待机呼吸 / LISTENING 声波环随音量变化 / UNDERSTANDING 内部流体旋转 / THINKING 轨道光环 / EXECUTING 卫星智能体节点环绕 / SPEAKING 蓝+金色播报
- **交互**：点击语音球说话，或**按住 Space 说话**；播报中点击语音球**随时打断**并继续聆听（保留任务上下文，支持"和前天相比呢？"式追问）
- **中间群聊**：语音消息渐进识别显示 → 总控拆解 → 智能体加入 → Skill 卡片执行 → 结果汇总
- **右侧任务情报**：任务/阶段/进度条、参与智能体、当前 Skill、数据源、六状态实时列表、最近播报
- **语音识别/播报（双引擎）**：真实模式（演示开关关闭 + Key 已配置 + 角色启用）下由智谱引擎接管——**GLM-ASR**（麦克风录音→16kHz WAV→`/audio/asr`）与 **GLM-TTS**（`/audio/speech` 合成播放，voice tongtong）；否则回退浏览器 Speech API / 模拟播报。支持重新播报/暂停/停止，统一接口见 `src/voice/SpeechProvider.ts`（GLM-Realtime 预留）
- **Realtime 实时语音对话**：语音模式切到「Realtime」后经 `wss://…/api/paas/v4/realtime`（浏览器端 GLM JWT 签名鉴权）建立 WebSocket 连续会话——麦克风 PCM16 16kHz 流式上行、server_vad 自动断句、回复音频 24kHz 流式播放，支持随时插话打断（barge-in）；一条链路同时完成"听+说"，不依赖独立 ASR/TTS 接口（`src/llm/realtimeClient.ts`）
- **快捷指令**：今日重点警情 / 近期重复警情 / 案件材料分析 / 视频事件分析 / 生成综合报告 / 查询相关法规——一键模拟语音输入走完整流程
- **深链自动演示**：`http://localhost:5173/#/tianquan?demo=alerts`（自动播放完整语音任务，约 20 秒）

---

## 四·八、API 配置与真实调用（智谱 · BIGMODEL）

平台默认运行在**演示模式**（内置剧本 + Mock 数据）。可在「API 配置」中接入智谱开放平台，关闭演示开关后，天权助手 / 指挥中心对话 / 知识库问答将**真实调用 GLM 大模型**，呈现模型实际表现。

- **入口**：右上角设置菜单 →「API 配置（智谱 / BIGMODEL）」；或「模型与工具」页顶部「平台接入模式」卡片；或直接访问 `#/api`
- **可配置项**：API Key（仅存本地浏览器 localStorage）、Base URL（默认 `https://open.bigmodel.cn/api/paas/v4`，可指向自建代理规避跨域）、对话模型（**glm-5.3 / glm-5.3-flash** / 自定义）、**联网搜索工具 web_search**（BIGMODEL tools 能力）
- **测试连接**：一键验证 Key / 地址 / 模型可用性，失败时给出友好错误（含 CORS 提示）
- **演示开关**：开启=演示剧本；关闭=真实调用（顶栏与天权助手页显示「⚡ 真实调用」琥珀色指示）
- **真实调用范围**：天权助手语音任务（GLM-ASR 语音识别 · 主控 GLM 生成计划/汇总 · GLM-TTS 播报，全链路真实）、指挥中心群聊输入、知识库 Agentic Search（可带联网搜索并标注来源）
- **失败回退**：真实调用出错时在对话中以系统消息提示原因与排查方式，不中断页面；打开演示开关即回到内置剧本
- **隐私说明**：Key 仅保存在您本地浏览器并从本浏览器直连智谱接口，平台不经任何中间服务器；调用消耗计入您的智谱账户

**模型角色体系（Provider → 模型 → 角色绑定）**：模型与工具中心新增「智谱AI Provider · 天权助手模型组」——GLM-ASR-2512（语音识别 `glm-asr-2512`，`/audio/asr` 真实测试：点击录音→识别回显）、GLM-TTS（语音合成 `glm-tts`，voice tongtong，`/audio/speech` 真实合成试播；卡片可改 glm-tts-clone / cogtts）、GLM-Realtime（WebSocket 实时语音对话，天权助手 Realtime 模式）、天权主控大模型（orchestrator，默认 **GLM-5.3**，可换 **GLM-5.3-Flash**）、Agent 默认推理模型（继承主模型）、GLM 多模态模型（默认 **GLM-5.3V**）、GLM-Realtime（预留，默认禁用）。业务代码统一经 `getModelForRole(role)` 读取，禁止硬编码模型 ID；Provider Key 只配置一次、全部模型共享。**各智能体可在详情页与模型绑定网格中自由选择模型**（GLM-5.3 / GLM-5.3-Flash / GLM-5.3V）——高频轻量 Agent（接处警/数据研判/知识管理/评测/运营）默认绑定 Flash，推理密集型 Agent 默认 GLM-5.3，多模态/视频 Agent 默认 GLM-5.3V，切换后全平台卡片同步显示。天权助手页顶部展示**模型调用链**（ASR→主控→AutoClaw→专业 Agent→TTS）实时点亮；「模型调用日志」记录时间/模型/模块/请求ID/状态/耗时/Token（不含 Key 与鉴权）。

**真实模式完整流程（AgentPlan）**：语音输入 → ASR → 主控模型生成结构化 `AgentPlan`（任务名/所需 Agent/子任务依赖/是否需人工确认）→ AutoClaw 按计划组队 → 子任务卡片执行可视化 →（needHumanConfirmation 时弹出 确认继续/修改任务/终止任务）→ 综合汇总按 **Display/Speech 分离** 输出（屏幕完整版 + 语音 50-150 字精简播报，不朗读整表）。真实 AI + 模拟业务数据并行。

---

## 四·九、Tianquan Global Agent · 全局语音入口

**天权不再是系统中的一个功能，而是整个系统的人机交互入口。**

- **全局悬浮球（Tianquan Orb）**：右下角蓝金色语音球，全系统常驻（挂在 App 根层级，页面切换不销毁会话）；**Option/Alt + Space** 唤醒，点击展开轻量语音面板（状态机 READY/LISTENING/UNDERSTANDING/THINKING/EXECUTING/SPEAKING/WAITING_CONFIRMATION、实时转写、页面感知、停止播报、打开完整天权助手）
- **System Action Bus**（`src/global/systemTools.ts`）：语音层只产生结构化 `SystemAction`，由 Bus 验证→执行→返回 `ActionResult`；**权限分级 L1/L2/L3**——L3 高影响操作（修改配置/删除/发布）必须人工确认卡片
- **System Tools**：navigate_to / open_agent / open_task / open_skill / open_data_source / switch_tab / show_task_detail / back / search_system / focus_entity
- **Business Tools**：create_agent_task / delegate_complex_task（复杂任务交给智谱主控模型 → AgentPlan → AutoClaw → 专业 Agent）等
- **CurrentPageContext**：面板实时显示当前页面/选中对象/进行中任务，支持"解释一下这个表"式上下文指代；跨页面保留会话上下文
- **6 个全局语音演示**：打开指挥中心 / 找案件材料Agent / 警情库+解释 / 分析重复警情（导航+建任务双动作）/ 做到哪了 / 停一下（打断）
- **语音架构（千问唯一语音 Provider）**：天权所有语音能力只走阿里云百炼，智谱仅保留 LLM/Agent/主控。模型与工具中心 →「阿里云百炼 Provider」配置 **API Key + Workspace ID + Region（默认华北2北京）**；千问语音模型组 **3 卡**（听/说/实时交互，一眼可懂）：**Qwen3-ASR-Flash-Realtime**（负责听 · 标准语音输入）、**Qwen3-TTS-Instruct-Flash-Realtime**（负责说 · 标准语音播报，response_format=pcm / 24000Hz，**无 encode_format**）、**Qwen3.8-Omni-Flash-Realtime**（负责实时交互 · 天权 Global Agent，VAD/打断/Function Calling/系统控制）。分工总览：ASR 听 · TTS 说 · Omni 实时交互 · GLM-5.3 思考 · AutoClaw 组织执行。每协议独立 Adapter（`src/llm/qwenRealtime.ts`）；调用前 `validateSpeechConfig` 前端校验；1211/1214 等错误码映射为可读提示；**Provider 状态与模型状态分离**（卡片各自显示 未测试/已测试/错误）；PCM 24kHz 经 PcmAudioPlayer（Int16→Float32）播放。未配置时 Mock 演示不受影响
- **Omni 实时交互（全局球真实模式）**：百炼配置齐全时，全局球麦克风一键进入 Qwen3.8-Omni 连续语音会话（VAD 断句/Barge-In 打断），**Function Calling 直接操控系统**（8 个 L1/L2 工具注册进 session：navigate_to/open_agent/open_task/open_data_source/back/search_system/query_task_status/delegate_complex_task）——工具结果经 function_call_output 回传后由 Omni 语音确认；L3 高影响操作不进语音通道。实测：语音"打开指挥中心"→ 真实页面切换 + toast + 语音反馈
- 实测链路：`"天权，打开指挥中心，帮我研究近一个月海淀区重复警情"` → navigate_to（页面切换）→ delegate_complex_task（指挥中心创建任务并进入 AutoClaw 流程）→ 语音反馈"已打开指挥中心…"
- **浏览器直连鉴权方案（实测验证）**：百炼 WS/HTTP 只认 Authorization Header，而浏览器 WebSocket 无法携带 → 本地开发经 Vite 最小代理（`/dashscope-ws`、`/dashscope-http`）把 query 中的 dskey/dsws 转为上游 Authorization / X-DashScope-WorkSpace(两种拼法) Header，Key 仅存浏览器不落盘；生产部署需自建同款反代
- **协议对齐记录**：ASR `input_audio_format:'pcm'+sample_rate:16000`（低延迟 VAD 400ms，session.finish 收尾）；TTS `input_text_buffer.append/commit`（event_id 必带，pcm 24kHz，无 encode_format）；端点 404 实测修正（compatible-mode 无音频端点 → 原生 `/api/v1/services/audio/tts/SpeechSynthesizer`）

## 五、技术栈

- React 18 + TypeScript + Vite
- Tailwind CSS（蓝白政务风格）
- Lucide Icons、Recharts（图表）、@xyflow/react（任务执行图）
- 全部数据为本地 TS 模块 Mock（种子随机数保证刷新一致），无后端、无真实 API

```
src/
├── data/          # Mock 数据（智能体/Skill/工具/模型/数据库/警情案件/评测记录）
├── scripts/       # 演示剧本（任务拆解→组队→并行执行→汇总→人工确认）
├── hooks/         # 群聊播放引擎（延时调度/暂停/倍速/确认阻塞）
├── components/    # 布局、通用组件、聊天卡片、执行图
├── pages/         # 11 个页面
└── store/         # 全局状态（智能体/任务/发布/通知/Toast）
```

---

## 六、演示边界声明

1. 本系统为**方案汇报演示 Demo**，所有用户、警情、案件、数据库、文档、视频、音频、智能体执行过程与查询结果均为本地模拟数据。
2. 未连接任何真实公安业务系统、真实数据库与真实模型接口；不采集、不存储、不处理任何真实警务数据或个人隐私信息。
3. 页面中的「演示数据」角标用于提醒演示边界；正式落地需按规范完成安全测评与数据接入。
