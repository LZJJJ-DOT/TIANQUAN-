import { useEffect, useRef, useState } from 'react';
import {
  LayoutDashboard, AudioWaveform, Bot, Workflow, GitMerge, Layers,
  Library, FlaskConical, Cpu, Settings,
} from 'lucide-react';
import type { PageKey, TaskRecord } from '../../types';
import { useApp } from '../../store/AppContext';
import { TASKS_BASE } from '../../data/misc';
import { loadFolders, folderSummary } from '../multimodal/caseFolders';
import OrbCanvas from './OrbCanvas';
import ChatMsg from './ChatMsg';
import type { ProjectArtifact } from './cards';
import ProcessPanel from './ProcessPanel';
import GraphDrawer from './GraphDrawer';
import { useAssistantShow } from './useAssistantShow';
import './tianquan.css';

/* ── 动态侧栏导航（56 ↔ 216，与全局 Sidebar 同一组页面） ── */
const NAV: { label: string; items: { key: PageKey; name: string; icon: typeof LayoutDashboard }[] }[] = [
  { label: '总览', items: [{ key: 'dashboard', name: '态势指挥大屏', icon: LayoutDashboard }] },
  {
    label: '智能协同',
    items: [
      { key: 'tianquan', name: '天权助手', icon: AudioWaveform },
      { key: 'agents', name: '智能体广场', icon: Bot },
      { key: 'skills', name: 'Skill 中心', icon: Workflow },
    ],
  },
  {
    label: '数据与多模态',
    items: [
      { key: 'datafusion', name: '数据融合中心', icon: GitMerge },
      { key: 'multimodal', name: '多模态中心', icon: Layers },
      { key: 'knowledge', name: '知识库', icon: Library },
    ],
  },
  {
    label: '运营管理',
    items: [
      { key: 'evaluation', name: '评测与进化', icon: FlaskConical },
      { key: 'models', name: '模型与工具', icon: Cpu },
      { key: 'admin', name: '系统管理', icon: Settings },
    ],
  },
];

const DEMO_TASKS = TASKS_BASE.filter((t) => t.demo);
const HIST_TASKS = TASKS_BASE.filter((t) => !t.demo);

export default function TianquanAssistantPage() {
  const { page, setPage, toast } = useApp();
  const show = useAssistantShow();
  const [theme, setTheme] = useState<'t1' | 't3'>(() => (localStorage.getItem('tqa.theme') === 't3' ? 't3' : 't1'));
  const themeRef = useRef(theme);
  const [histOpen, setHistOpen] = useState(false);
  const [upOpen, setUpOpen] = useState(false);
  const [dosOpen, setDosOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  /* 产物查看器：工程卡「查看产物」打开（文件树 × 代码预览） */
  const [art, setArt] = useState<(ProjectArtifact & { sel?: string }) | null>(null);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [inp, setInp] = useState('');
  const msgsRef = useRef<HTMLDivElement | null>(null);
  const bootedRef = useRef(false);
  const [spdOpen, setSpdOpen] = useState(false);
  const spdClose = useRef<number | null>(null);

  useEffect(() => { themeRef.current = theme; localStorage.setItem('tqa.theme', theme); }, [theme]);

  /* 常驻挂载防主题陈旧：每次切入本页（hashchange）重读全局主题 key
     ——其他沉浸页（大屏等）改主题写的是同一个 tqa.theme，本页不再重挂载须主动同步 */
  useEffect(() => {
    const sync = () => {
      if (!/^#\/tianquan\b/.test(window.location.hash)) return;
      const cur = localStorage.getItem('tqa.theme') === 't3' ? 't3' : 't1';
      setTheme((t) => (t === cur ? t : cur));
    };
    window.addEventListener('hashchange', sync);
    sync();
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  /* 轮询兜底：可见期间每 800ms 重读主题 key——覆盖 hash 未变 / 路由事件丢失的一切边角路径 */
  useEffect(() => {
    if (page !== 'tianquan') return;
    const iv = window.setInterval(() => {
      const cur = localStorage.getItem('tqa.theme') === 't3' ? 't3' : 't1';
      setTheme((t) => (t === cur ? t : cur));
    }, 800);
    return () => window.clearInterval(iv);
  }, [page]);

  /* taskMeta 惰性读（hashchange 闭包防陈旧） */
  const metaRef = useRef(show.taskMeta);
  useEffect(() => { metaRef.current = show.taskMeta; }, [show.taskMeta]);

  /* 初始载入到待命态（不自动收音——点光球/键入指令才开始；支持 ?task= 深链指定任务；
     StrictMode 双跑防护） */
  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;
    const q = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
    const want = q.get('task');
    const task = TASKS_BASE.find((t) => t.id === want) ?? DEMO_TASKS[0];
    /* auto=1：深链直达即开演（联合分析/关联任务/联查演示等入口），材料门控自动放行 */
    const auto = q.get('auto') === '1';
    window.setTimeout(() => (auto ? (show.arm(task), show.run('direct', false, { autoMaterial: true })) : show.arm(task)), 700);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* 常驻挂载后深链响应：他页跳 #/tianquan?task=xx 时切换/重放；
     无 task 参数（普通切回）保留会话不清空——仅新建/切任务才重置 */
  useEffect(() => {
    const idStrOf = (id: string) => `BJGA-T-${id.replace('task-', '').toUpperCase()}`;
    const onHash = () => {
      if (!/^#\/tianquan\b/.test(window.location.hash)) return;
      const q = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
      const want = q.get('task');
      const task = want ? TASKS_BASE.find((t) => t.id === want) : undefined;
      const auto = q.get('auto') === '1';
      if (!task) return; /* 纯返回本页：会话原样保留 */
      if (metaRef.current.idStr === idStrOf(task.id)) {
        if (auto) window.setTimeout(() => show.run('direct', true, { autoMaterial: true }), 300); /* 同任务+auto=明确要求重放 */
        return;
      }
      window.setTimeout(() => (auto ? (show.arm(task), show.run('direct', false, { autoMaterial: true })) : show.arm(task)), 300);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* 消息流自动滚底 */
  useEffect(() => {
    const el = msgsRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [show.msgs]);

  /* 菜单外点关闭 */
  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.tqa-histwrap')) setHistOpen(false);
      if (!(e.target as HTMLElement).closest('.tqa-plus')) { setUpOpen(false); setDosOpen(false); }
    };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, []);

  const playTask = (t: TaskRecord) => { setHistOpen(false); show.arm(t); };

  return (
    <div className={`tqa-root${show.theater ? ' theater' : ''}`} data-theme={theme}>
      <div className="tqa-stars" />
      <div className="tqa-veil" />

      {/* ═══ 顶栏（按钮右对齐） ═══ */}
      <div className="tqa-bar">
        <span className="tqa-tt">天权助手</span>
        <button className={`tqa-tb${theme === 't1' ? ' active' : ''}`} data-t="t1" onClick={() => setTheme('t1')}>
          <i style={{ background: '#4D6BFE' }} />深色主题
        </button>
        <button className={`tqa-tb${theme === 't3' ? ' active' : ''}`} data-t="t3" onClick={() => setTheme('t3')}>
          <i style={{ background: '#DCE9FA' }} />浅色主题
        </button>
        <span style={{ flex: 1 }} />
        <button className="tqa-tb act" onClick={show.replay}>↺ 重放</button>
        <button className="tqa-tb act" onClick={() => setNewOpen(true)}>＋ 新建任务</button>
        <button className="tqa-tb act tqa-histwrap" onClick={(e) => { e.stopPropagation(); setHistOpen((v) => !v); }}>
          演示 / 历史任务
          <div className={`tqa-histmenu${histOpen ? ' show' : ''}`}>
            <div className="hl">演示任务 · 点击载入完整回放</div>
            {DEMO_TASKS.map((t) => (
              <div key={t.id} onClick={() => playTask(t)}><b>{t.title}</b> · {t.tag}</div>
            ))}
            <div className="hl">历史任务 · 通用回放</div>
            {HIST_TASKS.map((t) => (
              <div key={t.id} onClick={() => playTask(t)}><b>{t.title}</b> · {t.creator}</div>
            ))}
          </div>
        </button>
      </div>

      {/* ═══ 动态侧栏 ═══ */}
      <nav className="tqa-sbar">
        <div className="tqa-sb-logo">权</div>
        {NAV.map((g) => (
          <div key={g.label}>
            <div className="tqa-sb-g">{g.label}</div>
            {g.items.map((it) => {
              const on = page === it.key;
              return (
                <button key={it.key} className={`tqa-sb-i${on ? ' on' : ''}`} onClick={() => setPage(it.key)}>
                  <span className="ic"><it.icon size={16} strokeWidth={1.8} /></span>
                  <span className="st">{it.name}</span>
                </button>
              );
            })}
          </div>
        ))}
        <div className="tqa-sb-ft">DEMO · 演示环境<br />数据均为本地模拟</div>
      </nav>

      {/* ═══ 主舞台 ═══ */}
      <div className="tqa-stage">
        <div className="tqa-chatzone">
          <div className="tqa-orb"><OrbCanvas variant="bg" sigRef={show.sigRef} themeRef={themeRef} /></div>
          <div className="tqa-ring" />

          <div className="tqa-chatwrap">
            <div className="tqa-taskhead">
              <span className="bdgr"><i />{show.chip}</span>
              <b>任务 <span style={{ fontFamily: 'var(--mono)' }}>{show.taskMeta.idStr}</span> · {show.taskMeta.name}</b>
              <div
                className="tqa-spdwrap"
                onMouseEnter={() => { if (spdClose.current) window.clearTimeout(spdClose.current); setSpdOpen(true); }}
                onMouseLeave={() => { if (spdClose.current) window.clearTimeout(spdClose.current); spdClose.current = window.setTimeout(() => setSpdOpen(false), 400); }}
              >
                <button className={`chip${show.speed !== 1 ? ' hi' : ''}`} title="回放倍速" onClick={() => setSpdOpen((v) => !v)}>{show.speed}×</button>
                {spdOpen && (
                  <div className="tqa-spdpop">
                    {[1, 1.5, 2].map((v) => (
                      <button key={v} className={show.speed === v ? 'on' : ''} onClick={() => { show.setSpeed(v); setSpdOpen(false); }}>
                        {v}×
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <span className="chip" onClick={() => toast('任务执行图将在正式版提供', 'info')}>任务图</span>
              <span className="sp" />
              <span className="chip" onClick={() => toast(`报告导出为 PDF：《${show.taskMeta.name}》（演示环境，仅模拟）`, 'success')}>导出报告</span>
            </div>

            <div className="tqa-msgs" ref={msgsRef}>
              {show.msgs.length === 0 && (
                <div className="tqa-chat-empty">等待任务派发…<br />点击左下角光球说出指令，或在下方输入框键入指令（剧本预设 · 键入即开演）</div>
              )}
              {show.msgs.map((m) => (
                <ChatMsg
                  key={m.key}
                  msg={m}
                  onConfirm={show.confirmChoice}
                  onAction={(label, artf) => {
                    if (artf) setArt({ ...artf, sel: artf.files[0].path });
                    else toast(`${label}（演示环境，仅模拟）`, 'info');
                  }}
                  onDemoMaterial={show.useDemoMaterial}
                />
              ))}
            </div>

            <div className="tqa-dock">
              <div className="tqa-micwrap" title="语音输入 · 点击进入剧场态" onClick={show.micClick}>
                <div className="tqa-micorb"><OrbCanvas variant="mic" sigRef={show.sigRef} themeRef={themeRef} /></div>
              </div>
              <div className={`tqa-plus${show.needMaterial ? ' need' : ''}`} title="添加多模态材料" onClick={(e) => { e.stopPropagation(); setUpOpen((v) => !v); }}>
                <div className={`tqa-upmenu${upOpen ? ' show' : ''}`}>
                  <span onClick={() => { setUpOpen(false); show.upload('文件'); }}>📎 上传文件</span>
                  <span onClick={() => { setUpOpen(false); setDosOpen((v) => !v); }}>🗂 发送卷宗</span>
                </div>
                <div className={`tqa-dosmenu${dosOpen ? ' show' : ''}`}>
                  <div className="hl">选择案件卷宗 · 发送到对话</div>
                  {loadFolders().map((f) => (
                    <div key={f.id} onClick={() => { setDosOpen(false); show.sendDossier(f.id); }}>
                      <b>{f.name}</b>
                      <i>{f.caseNo}</i>
                      <em>{folderSummary(f)}</em>
                    </div>
                  ))}
                </div>
              </div>
              <input
                placeholder="输入文字指令，回车发送"
                value={inp}
                onChange={(e) => setInp(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { show.sendText(inp.trim()); setInp(''); } }}
              />
              <button className="tqa-send" onClick={() => { show.sendText(inp.trim()); setInp(''); }}>发送</button>
            </div>
          </div>

          {/* 剧场字幕层 */}
          <div className={`tqa-sub${show.subtitle.show ? ' show' : ''}`}>
            {show.subtitle.text}
            {show.subtitle.show && show.subtitle.text.length < 64 && <span className="caret">▍</span>}
          </div>
          <div className={`tqa-subh${show.subHead.show ? ' show' : ''}`}>{show.subHead.text}</div>
          <div className={`tqa-disp${show.disp ? ' show' : ''}`}>✓ 任务已派发 · {show.taskMeta.idStr}</div>
        </div>

        <ProcessPanel
          panels={show.panels}
          chip={show.chip}
          bid={show.taskMeta.idStr}
          req={show.taskMeta.req}
          produce={show.produce}
        />
      </div>

      {/* 智能体编排图抽屉（右缘热区/把手触发，与回放时间线同源） */}
      <GraphDrawer
        script={show.script}
        msgs={show.msgs}
        panels={show.panels}
        chip={show.chip}
        title={show.taskMeta.name}
      />

      {/* ═══ 新建任务弹窗 ═══ */}
      {newOpen && (
        <div className="tqa-modal" onClick={() => setNewOpen(false)}>
          <div className="tqa-mbox" onClick={(e) => e.stopPropagation()}>
            <h3>新建任务</h3>
            <div className="ms">总控智能体将按描述自动组队并派发执行</div>
            <label>任务名称</label>
            <input type="text" value={newName} placeholder="例：周末商圈安保态势研判" onChange={(e) => setNewName(e.target.value)} />
            <label>任务描述</label>
            <textarea value={newDesc} placeholder="描述目标与数据范围…" onChange={(e) => setNewDesc(e.target.value)} />
            <label>自动组队预览</label>
            <div className="tqa-skl"><span className="on">案件材料</span><span className="on">数据研判</span><span className="on">报告生成</span></div>
            <div className="tqa-mrow">
              <button className="tqa-mcancel" onClick={() => setNewOpen(false)}>取消</button>
              <button className="tqa-mok" onClick={() => { setNewOpen(false); show.playCustom(newName.trim() || '未命名任务', newDesc.trim()); }}>创建并运行</button>
            </div>
          </div>
        </div>
      )}
      {/* ═══ 产物查看器抽屉（工程卡「查看产物」） ═══ */}
      <div className={`tqa-art-mask${art ? ' open' : ''}`} onClick={() => setArt(null)} />
      {art && (() => {
        const cur = art.files.find((f) => f.path === art.sel) ?? art.files[0];
        return (
          <aside className="tqa-art open">
            <header className="tqa-art-hd">
              <div className="tt">
                <b>{art.title} · 产物查看器</b>
                <i>{art.files.length} 个文件 · 文件树 × 预览 · 演示环境</i>
              </div>
              <button className="tqa-art-x" onClick={() => setArt(null)}>✕</button>
            </header>
            <div className="tqa-art-bd">
              <div className="tqa-art-tree">
                {art.files.map((f) => (
                  <button key={f.path} className={cur.path === f.path ? 'on' : ''} onClick={() => setArt({ ...art, sel: f.path })}>
                    <i className="lng">{f.lang}</i>
                    {f.path.split('/').map((seg, i, arr) => (i === arr.length - 1 ? <span key={i}>{seg}</span> : <em key={i}>{seg}/</em>))}
                  </button>
                ))}
              </div>
              <pre className="tqa-art-pre">{cur.code}</pre>
            </div>
          </aside>
        );
      })()}
    </div>
  );
}
