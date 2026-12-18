# 天权助手 · TS 落地交接书（2026-12-18）

> 给接手的 Zcode：本文件 + `demos/pages/assistant.html`（母本）= 全部施工图。母本交互已由用户逐轮验收打磨 5 轮（v1→v4 + 微调），本文件把它翻译成 React/TS 工程任务。用户要求：**忠实复刻母本交互，不要自由发挥视觉**。

## 0. 现状与目标
- 母本：`demos/pages/assistant.html`（自包含单文件，无外部依赖）——交互规格与视觉的唯一基准。参考质感：`demos/theme-lab.html`；剧场态原型：`demos/demo-orb-chat.html`；进程面板原型：`demos/demo-process.html`。
- 目标：改造 `01-完整项目` 中既有的天权助手页（约 705 行，路由/模型调用已通）达到母本交互质量。
- 剧本数据以 TS 侧为源头：`src/scripts/demoScripts.ts`（5 个演示任务，每 agent 含卡片序列）+ `src/data/misc.ts`（task-011..017 共 7 个历史任务，参与 agent 列表）。静态稿的「演示 / 历史任务」12 项下拉即由这两份文件导出。
- 静态稿曾出现"半成品任务"（子代理说完一句话就卡住、无最终输出、无人工确认）——这在 TS 侧数据模型中天生不存在，useTaskPlayback 会完整吐完 ScriptMsg 序列。落地时保证编排节奏对齐本文 §3 即可。
- 回放引擎现状：`useTaskPlayback` 用 setTimeout 按 delay 吐 ScriptMsg（自带状态快照），CardSpec 12 种 kind switch-case 渲染，卡片只追加不原地更新。

## 1. 布局规格（theme-lab 比例，已验收）
- 顶栏 54px：左=页面标题+双主题切换按钮（仅色点+名称，无描述文案）；右=「＋ 新建任务」「演示 / 历史任务」（下拉 12 项，无 emoji）「↺ 重放」，**右对齐到最右**。
- 动态侧栏：默认 56px 图标条，hover 展开 216px 实底（var(--sbSolid)，展开态不透明度要足，不能太透）；文字用 span 包裹做 opacity 切换。
- 主舞台 = 左对话区（flex:1）+ 右进程面板**固定 438px**，gap 18px，stage padding 14/20。比例基准 = theme-lab。
- 左对话区：背景点阵大光球（居中 top 42%，约 360px，透明度极低 var(--orbOp)：T1 .21 / T3 .15，无动态模糊，不抢眼）+ 任务头条（状态徽标/任务ID/名称/chips）+ 消息流 + dock。
- dock：迷你点阵光球语音入口（56px）+ ＋多模态上传（菜单**仅 图片/视频/音频文件** 三项）+ 输入框 + 发送。
- ＋号 hover 旋转 90°：＋字符放伪元素（::before）上转，避免 transform 连带弹出菜单一起转。
- 滚动条液态玻璃：默认完全隐没（透明），容器 hover 才浮现细圆角条——实现直接抄母本 CSS 的 scrollbar 段。
- 双主题 token：两套 CSS 变量块直接抄母本 `body[data-theme="t1"]` / `body[data-theme="t3"]`，作用域限定在本页根容器，**不动全站**。

## 2. 剧场态状态机（核心交互，时序勿改）
```
点迷你光球 → body 加 .theater
  （大光球 620px 上台 opacity 1；对话区淡出+下移；面板 opacity .26 + blur(1px)；
   侧栏 opacity .22；顶栏 opacity .3——只有光球在动）
→ ● LISTENING · 正在收音（球中等律动，持续 3.2s）
→ ● 识别完成 → 指令文字打字机出字幕（34ms/字）
→ 派发卡「✓ 任务已派发 · BJGA-T-xxxx」亮 1.5s
→ 回场（去 .theater）
→ +700ms 用户消息（🎤 徽标）入列 → +700ms 主控受理语
→ 剧本事件流开跑（§3）
```
- 说话振幅系数 .42、速度 ×1.2——**不能抖**（用户明确要求过收敛）。
- 光球点云参数（从母本 JS 原样移植）：背景球 1500+620 点 fibonacci 球、dotR 1.74；阅读态 amp .07+amb*.05、spd .7；noise 位移软限幅 `nc=n/(1+0.22*|n|)`；**透视按未形变 z（zu）计算**，形变严格限于圆框内零裁切；迷你球 340 点 dotR 2.3 boost 1.3。
- 渲染必须 rAF + setInterval(33) **双驱动**且用绝对时间幂等计算（IAB 隐藏页 rAF 冻结，见 §6）。

## 3. 对话流编排（buildEv 序列模板，12 任务通用）
每任务按此节奏（间隔为参考值，可微调；总控=「天权 · 主控」，子 agent 消息头像用各自主题色、who 行显示 agent 名）：
1. 主控：收到任务，我将首先对任务进行拆解，并组织相关专业智能体协同处理。
2. 主控：任务拆解完成，共分解为以下子任务 + **拆解卡**（子任务清单逐项 ✓）。
3. 主控：本次任务需要 X 能力，正在组建临时智能体工作组。
4. 每个子 agent 依次：
   - sysMsg「**XX** 已加入群聊」+ 右面板 spawn 进程卡（弹入动画）
   - 进程卡刷日志 `▸ …`（计数递增）
   - 子 agent 左对话发言：结论 + 卡片（Skill 卡=能力 chips / SQL 卡=语句+访问数据源 tags+结果行 / 时间轴卡 / YAML 卡 / 图表卡）+ 面板产出/计数增加 + pcall 明细（SKILL/TOOL/AGT/交接 徽标，点卡片展开明细）
   - 移交日志 + 卡片 flash
   - die：**塌缩成一行灰摘要**「✓ 名称 · 战绩」（保留可展开明细）
5. 主控：各子任务已完成并通过一致性核验，正在汇总最终结果。
6. 主控：本次任务已完成 + **任务完成统计卡**（5 格网格：任务耗时 / 参与 Agent / 调用 Skill / 访问数据源 / 产出）。
7. **人工确认卡**：「确认通过，任务继续」「驳回并说明原因」双按钮；点击后按钮置灰 + 回执行（确认→执行轨迹沉淀知识库；驳回→等待修改意见）。

## 4. React 落地映射（建议拆分）
| 母本（静态稿） | TS 侧 |
|---|---|
| 点云 canvas 引擎 | `AssistantOrb`（背景球）/ `MiniOrb`（dock 球）组件：useRef+useEffect 纯 vanilla 移植，**勿用 React 状态驱动每帧** |
| sched/at/pump 绝对时间调度器 | 时钟 hook（见 §6 坑 1），或直接改造 useTaskPlayback 内部 |
| 剧场态 class 切换 | 页面级单一状态：theater/listening/speaking（Context 或项目现有状态方案） |
| 进程面板 spawn/plog/pcall/die | 由 useTaskPlayback 的 ScriptMsg 快照**投影**成列表渲染（勿直接操作 DOM；死卡=折叠态样式） |
| buildEv 12 剧本 | cfg 数据从 demoScripts.ts/misc.ts 导出并加类型，编排节奏套 §3 模板 |
| 双主题 | 页面根作用域 CSS 变量（抄母本 token 块）+ 顶栏切换 |
- **关键改造**：useTaskPlayback 的 setTimeout 链必须换成绝对时间 pump（事件数组 + 100ms interval + done 幂等标记 + 单事件 try-catch 隔离），否则内嵌浏览器后台标签乱序——这是已踩过的坑。
- 卡片 12 种 kind 的渲染保留 switch-case 结构，按母本 pcard 样式换肤即可。

## 5. 验收清单（每项双主题各核一遍）
- [ ] 12 任务全部完整走完 §3 全流程（无中途卡住、无半成品、有人工确认）
- [ ] 剧场态一镜到底：点球→收音→字幕→派发→回场→对话+面板开跑
- [ ] 进程卡点击展开调用明细；死卡塌缩灰一行、仍可展开
- [ ] 侧栏 hover 展开 216px 实底（不透明度足）；顶栏按钮右对齐、无 emoji、无主题描述文案
- [ ] 滚动条默认隐没 hover 浮现；＋菜单只有图片/视频/音频
- [ ] 浅色主题（T3）下所有卡片/面板/光球均校色
- [ ] 后台标签放完再回来看：时序不乱（绝对时间调度验证）

## 6. 踩坑记录（前人血泪，务必绕开）
1. **内嵌浏览器（IAB）**：隐藏标签 rAF 完全冻结 → 持续动画必须 rAF+setInterval(33) 双驱动 + 绝对时间幂等计算；后台 setTimeout 链乱序 → 主时间线走绝对时间调度器，setTimeout 只用于局部子流程；SMIL animateMotion 不执行；同 URL 缓存连 ?v= 参数都无效 → 换文件名验证；截图可能是合成器旧帧 → 先 evaluate 读逻辑态再判定，勿只看截图。
2. **编码**：Windows 下 python 处理含中文文件必须 `io.open(path, encoding='utf-8')`，否则 GBK 毁整个文件；长 heredoc 会被 shell 工具截断 → 用文件写入工具。
3. **CSS**：rgba 字面量 → var() 前缀替换必须用正则带尾括号（`rgba\(OLD,\s*([^)]*)\)` → `rgba(var(--X,$1))`），裸 replace 丢右括号会让解析器吞掉后半张样式表（诊断信号：styleSheets.cssRules.length 骤降）。
4. **JS**：删 HTML 元素必须同步清掉所有 JS 引用（曾发生：删了 #tdesc span 但代码仍赋值 → 顶层 TypeError，整个 script 静默瘫痪、timers/PROCS 全 undefined）；重写脚本时保留所有被引用的变量声明。
5. React 应用用 hash 直达路由（如 `#/assistant`，以路由表为准）比点侧栏稳；切换后 evaluate 读 h1/hash 确认真切了。
6. 验证动画必须在页面可见状态做，否则冻结旧帧造成误判。

## 7. 新机器环境
1. Node 18+；`npm config set registry https://registry.npmmirror.com`，然后在 `01-完整项目/` 下 `npm install`（离线包是 macOS 的，不能用）。
2. `npm run dev` → http://localhost:5173（含百炼语音代理）。第一版语音**保持模拟收音**（与母本一致），全链路跑通后再评估接真实 ASR。
3. 推 GitHub 超时的重试循环见 AGENTS.md。

## 8. 估时参考
最小可用（demo1 全链路）≈ 1 天；12 任务全量 + 双主题校色 + 内嵌浏览器验证 ≈ 2~3 个工作日。
