import { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard, AudioWaveform, Bot, Workflow, GitMerge, Layers, Library,
  Code2, FlaskConical, Cpu, Settings, X, FolderOpen, ArrowLeft, Camera, ScanText,
  Mic, Video, Boxes, Play, Check, Link2, Plus,
} from 'lucide-react';
import type { PageKey } from '../../types';
import { useApp } from '../../store/AppContext';
import { TASKS_BASE } from '../../data/misc';
import { loadFolders, saveFolders, MM_TYPE_META, folderStat, type CaseFolder, type MmType } from './caseFolders';
import '../tianquan/tianquan.css';
import './multimodal.css';

/* ═══ 多模态中心（沉浸式 · theme-lab 双主题 · 卷宗两级视图）═══
 * 外层=案件卷宗文件夹网格（类型分布徽标+关联任务标签）；
 * 点击进入卷宗内素材网格（面包屑返回）：类型过滤、多选联合分析（深链关联任务）、
 * 素材详情抽屉。天权助手「发送卷宗」共用 caseFolders 数据。 */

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
      { key: 'zcode', name: 'Zcode 智能研发', icon: Code2 },
      { key: 'evaluation', name: '评测与进化', icon: FlaskConical },
      { key: 'models', name: '模型与工具', icon: Cpu },
      { key: 'admin', name: '系统管理', icon: Settings },
    ],
  },
];

const CAPABILITIES: { icon: typeof Camera; name: string; desc: string; skills: string[] }[] = [
  { icon: Camera, name: '图片理解', desc: '现场照片内容识别与标签化', skills: ['图片理解', 'OCR'] },
  { icon: ScanText, name: 'OCR 文字识别', desc: '图片/扫描件文字与表格还原', skills: ['OCR 文档识别'] },
  { icon: Mic, name: 'ASR 语音转写', desc: '报警录音与询问录音转写', skills: ['ASR 语音识别'] },
  { icon: Video, name: '视频理解', desc: '抽帧、事件检测与跟踪', skills: ['视频抽帧', '视频理解'] },
  { icon: Boxes, name: '音视频联合分析', desc: '多模态时间轴对齐与印证', skills: ['音视频联合分析'] },
];

/* 单素材可提取信息（按类型确定性 mock） */
const EXTRACT: Record<MmType, string[]> = {
  image: ['场景要素识别（人员/车辆/物品）', 'OCR 文字与车牌还原', '拍摄时间与地理位置元数据', '与其他素材的时空交叉印证'],
  video: ['关键帧抽取与质量评分', '人员/车辆目标检测与跟踪', '事件段落切分（进出/聚集/冲突）', '与录音的时间轴对齐'],
  audio: ['ASR 全文转写与说话人分离', '关键语句时间戳标记', '情绪与语速特征（辅助）', '与笔录文本一致性比对'],
  pdf: ['版面解析与段落还原', '要素结构化（人物/时间/地点）', '签章与格式校验', '沉淀入库供检索引用'],
};

export default function MultimodalCenterPage() {
  const { page, setPage, toast } = useApp();
  const [theme, setTheme] = useState<'t1' | 't3'>(() => (localStorage.getItem('tqa.theme') === 't3' ? 't3' : 't1'));
  useEffect(() => { localStorage.setItem('tqa.theme', theme); }, [theme]);

  const [folders, setFolders] = useState<CaseFolder[]>(() => loadFolders());
  const patchFolders = (fs: CaseFolder[]) => { setFolders(fs); saveFolders(fs); };
  const [folder, setFolder] = useState<CaseFolder | null>(null); // null=卷宗层
  const [type, setType] = useState<MmType | 'all'>('all');
  const [sel, setSel] = useState<string | null>(null);
  const [checked, setChecked] = useState<string[]>([]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (sel) setSel(null);
      else if (folder) { setFolder(null); setType('all'); setChecked([]); }
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [sel, folder]);

  const folderLive = folder ? folders.find((f) => f.id === folder.id) ?? folder : null;
  const list = useMemo(() => {
    if (!folderLive) return [];
    return type === 'all' ? folderLive.files : folderLive.files.filter((f) => f.type === type);
  }, [folderLive, type]);
  const selFile = sel && folderLive ? folderLive.files.find((f) => f.name === sel) : null;
  const linkedTask = folderLive ? TASKS_BASE.find((t) => t.id === folderLive.linkedTaskId) : null;

  const toggle = (name: string) => {
    setChecked((cs) => (cs.includes(name) ? cs.filter((c) => c !== name) : [...cs, name]));
  };
  const openFolder = (f: CaseFolder) => {
    setFolder(f);
    setType('all');
    setChecked([]);
    setSel(null);
  };
  /* 素材增删：写回 folders + localStorage（天权助手「发送卷宗」读同一份） */
  const removeFile = (name: string) => {
    if (!folderLive) return;
    const fs = folders.map((f) => (f.id === folderLive.id ? { ...f, files: f.files.filter((x) => x.name !== name) } : f));
    patchFolders(fs);
    setChecked((cs) => cs.filter((c) => c !== name));
    if (sel === name) setSel(null);
    toast(`已移除素材「${name}」（演示环境，本地模拟）`, 'info');
  };
  const addFile = () => {
    if (!folderLive) return;
    const t: MmType = type === 'all' ? 'image' : type;
    const T = MM_TYPE_META[t];
    const n = folderLive.files.filter((x) => x.type === t).length + 1;
    const ext = t === 'image' ? 'jpg' : t === 'video' ? 'mp4' : t === 'audio' ? 'mp3' : 'pdf';
    const name = `补充${T.label}-${String(n).padStart(2, '0')}.${ext}`;
    const fs = folders.map((f) => (f.id === folderLive.id
      ? { ...f, files: [...f.files, { name, meta: '演示模拟 · 刚接入', type: t }] } : f));
    patchFolders(fs);
    toast(`已添加素材「${name}」到 ${folderLive.name}`, 'success');
  };
  const analyze = () => {
    if (!folderLive) return;
    if (checked.length < 2) { toast(`联合分析至少选择 2 个素材（当前 ${checked.length}）`, 'info'); return; }
    toast(`已创建「${folderLive.name}」联合分析（${checked.length} 个素材）→ 载入关联任务回放`, 'success');
    window.location.hash = `#/tianquan?task=${folderLive.linkedTaskId}&auto=1`;
    setPage('tianquan');
  };
  const gotoTask = (id: string) => {
    window.location.hash = `#/tianquan?task=${id}&auto=1`;
    setPage('tianquan');
  };

  return (
    <div className="tqa-root mm-root" data-theme={theme}>
      {/* ═══ 顶栏 ═══ */}
      <div className="tqa-bar">
        <span className="tqa-tt">多模态中心</span>
        <button className={`tqa-tb${theme === 't1' ? ' active' : ''}`} data-t="t1" onClick={() => setTheme('t1')}>
          <i style={{ background: '#4D6BFE' }} />曜石·蓝焰
        </button>
        <button className={`tqa-tb${theme === 't3' ? ' active' : ''}`} data-t="t3" onClick={() => setTheme('t3')}>
          <i style={{ background: '#DCE9FA' }} />晨雾·琉白
        </button>
        <span style={{ flex: 1 }} />
        <span className="tqa-tb" style={{ cursor: 'default' }}>演示环境 · 数据均为本地模拟</span>
        {folderLive && (
          <button className="mm-cta" onClick={analyze}><Play size={12} />联合分析（{checked.length}）</button>
        )}
      </div>

      {/* ═══ 动态侧栏 ═══ */}
      <nav className="tqa-sbar">
        <div className="tqa-sb-logo">权</div>
        {NAV.map((g) => (
          <div key={g.label}>
            <div className="tqa-sb-g">{g.label}</div>
            {g.items.map((it) => (
              <button key={it.key} className={`tqa-sb-i${page === it.key ? ' on' : ''}`} onClick={() => setPage(it.key)}>
                <span className="ic"><it.icon size={16} strokeWidth={1.8} /></span>
                <span className="st">{it.name}</span>
              </button>
            ))}
          </div>
        ))}
        <div className="tqa-sb-ft">DEMO · 演示环境<br />数据均为本地模拟</div>
      </nav>

      {/* ═══ 内容 ═══ */}
      <div className="mm-body">
        <div className="mm-pgh">
          <h1>多模态中心</h1>
          <span className="sub">MULTIMODAL · 按案件卷宗组织的图文音视频分析</span>
          <span className="cnt">
            {folder ? `${folder.name} · ${folder.files.length} 素材` : `${folders.length} 卷宗 · ${folders.reduce((a, f) => a + f.files.length, 0)} 素材`}
          </span>
        </div>

        {/* 面包屑（卷宗内） */}
        {folderLive && (
          <div className="mm-crumb">
            <button onClick={() => { setFolder(null); setType('all'); setChecked([]); }}><ArrowLeft size={12} />返回卷宗列表</button>
            <span className="sep">/</span>
            <span className="cur"><FolderOpen size={12} />{folderLive.name}</span>
            <span className="no">{folderLive.caseNo}</span>
            {linkedTask && (
              <button className="mm-link-task" onClick={() => gotoTask(folderLive.linkedTaskId)}>
                <Link2 size={11} />{linkedTask.title}
              </button>
            )}
          </div>
        )}

        {folderLive ? (
          <>
            <p className="mm-folder-desc">{folderLive.desc}</p>
            <div className="mm-filters">
              <button className={`mm-chip${type === 'all' ? ' on' : ''}`} onClick={() => setType('all')}>全部</button>
              {(Object.keys(MM_TYPE_META) as MmType[]).map((t) => (
                <button key={t} className={`mm-chip${type === t ? ' on' : ''}`} onClick={() => setType(t)}>
                  {MM_TYPE_META[t].label}
                </button>
              ))}
              <span className="sp" />
              <span className="mm-hint">点击卡片选中/取消 · 顶栏「联合分析」发起多模态任务</span>
            </div>

            <div className="mm-grid">
              {list.map((f) => {
                const on = checked.includes(f.name);
                const T = MM_TYPE_META[f.type];
                return (
                  <div key={f.name} className={`mm-card${on ? ' on' : ''}`}>
                    <button className="mm-c-main" onClick={() => setSel(f.name)}>
                      <div className="mm-c-top">
                        <span className="mm-c-ic" style={{ background: T.tile }}><T.icon size={16} strokeWidth={1.9} /></span>
                        <span className="mm-c-name">
                          <b>{f.name}</b>
                          <i>{folderLive.name}</i>
                        </span>
                        <span
                          className="mm-del"
                          title="移除素材"
                          onClick={(e) => { e.stopPropagation(); removeFile(f.name); }}
                        >×</span>
                      </div>
                      <p className="mm-c-role">{f.meta}</p>
                    </button>
                    <div className="mm-c-foot">
                      <span className="mm-bdg">{T.label}</span>
                      <button className={`mm-check${on ? ' on' : ''}`} onClick={() => toggle(f.name)} title="选中参与联合分析">
                        {on && <Check size={11} />}
                      </button>
                    </div>
                  </div>
                );
              })}
              {list.length === 0 && <div className="mm-empty">本卷宗没有该类型的素材</div>}
              <button className="mm-card add" onClick={addFile} title={`添加${type === 'all' ? '' : MM_TYPE_META[type as MmType].label}素材`}>
                <Plus size={24} strokeWidth={1.6} />
              </button>
            </div>
          </>
        ) : (
          <div className="mm-grid">
            {folders.map((f) => {
              const st = folderStat(f);
              const task = TASKS_BASE.find((t) => t.id === f.linkedTaskId);
              return (
                <button key={f.id} className="mm-folder" onClick={() => openFolder(f)}>
                  <div className="mm-f-top">
                    <span className="mm-f-ic"><FolderOpen size={19} strokeWidth={1.8} /></span>
                    <span className="mm-c-name">
                      <b>{f.name}</b>
                      <i>{f.caseNo} · 更新 {f.updated}</i>
                    </span>
                  </div>
                  <p className="mm-f-desc">{f.desc}</p>
                  <div className="mm-f-types">
                    {(Object.keys(MM_TYPE_META) as MmType[]).map((t) => (
                      <span key={t} className={st[t] ? '' : 'zero'}>
                        <span className="mm-f-dot" style={{ background: MM_TYPE_META[t].tile.split(')')[0] + ')' }} />
                        {MM_TYPE_META[t].label} {st[t]}
                      </span>
                    ))}
                  </div>
                  <div className="mm-f-foot">
                    <span className="mm-bdg">{f.files.length} 素材</span>
                    {task && <span className="mm-f-task"><Link2 size={10} />{task.title}</span>}
                  </div>
                </button>
              );
            })}
            {/* 骨架占位：全部为「创建」卡（虚线空卡，仅一个加号） */}
            {Array.from({ length: 5 }, (_, k) => (
              <button
                key={`up-${k}`}
                className="mm-folder up"
                title="创建新卷宗"
                onClick={() => toast('卷宗上传将在正式版提供（演示环境，可发送已有卷宗到天权助手分析）', 'info')}
              >
                <Plus size={28} strokeWidth={1.6} />
              </button>
            ))}
          </div>
        )}

        {/* 能力矩阵（仅卷宗层显示） */}
        {!folder && (
          <div className="mm-caps">
            <div className="mm-caps-cap">分析能力矩阵 · 由多模态子智能体按素材类型自动装配</div>
            <div className="mm-caps-flow">
              {CAPABILITIES.map((c) => (
                <div key={c.name} className="mm-cap">
                  <span className="mm-cap-ic"><c.icon size={15} /></span>
                  <b>{c.name}</b>
                  <p>{c.desc}</p>
                  <div className="mm-cap-sk">{c.skills.map((s) => <span key={s}>{s}</span>)}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ═══ 素材详情抽屉 ═══ */}
      <div className={`mm-mask${sel ? ' open' : ''}`} onClick={() => setSel(null)} />
      {selFile && folderLive && (
        <aside className={`mm-drawer${sel ? ' open' : ''}`}>
          <header className="mm-d-hd">
            <span className="mm-c-ic lg" style={{ background: MM_TYPE_META[selFile.type].tile }}>
              {(() => { const I = MM_TYPE_META[selFile.type].icon; return <I size={22} strokeWidth={1.9} />; })()}
            </span>
            <div className="tt">
              <b>{selFile.name}</b>
              <i><span className="mt">{`${MM_TYPE_META[selFile.type].label} · ${selFile.meta} · ${folderLive.name}`}</span></i>
            </div>
            <button className="mm-x" onClick={() => setSel(null)}><X size={15} /></button>
          </header>
          <div className="mm-d-bd">
            <h6>可提取信息</h6>
            <div className="mm-extract">
              {EXTRACT[selFile.type].map((e, i) => (
                <div key={e}><i>{i + 1}</i>{e}</div>
              ))}
            </div>
            <h6>关联能力</h6>
            <div className="mm-chiplist">
              {CAPABILITIES.filter((c) => (selFile.type === 'pdf' ? ['OCR 文字识别'].includes(c.name) : c.skills.some((s) => s.includes(MM_TYPE_META[selFile.type].label)) || (selFile.type === 'video' && c.name === '音视频联合分析'))).map((c) => (
                <span key={c.name}>{c.name}</span>
              ))}
            </div>
            <h6>参与联合分析</h6>
            <div className="mm-d-actions">
              <button className="mm-cta ghost" onClick={() => { toggle(selFile.name); }}>
                {checked.includes(selFile.name) ? '移出联合分析' : '加入联合分析'}
              </button>
              <button className="mm-cta" onClick={() => { if (!checked.includes(selFile.name)) toggle(selFile.name); analyze(); }}>
                <Play size={12} />发起联合分析
              </button>
            </div>
            <p className="mm-note">联合分析将由多模态子智能体在任务流中完成：抽取要素 → 时间轴对齐 → 交叉印证 → 输出结构化结论（演示环境为剧本回放，回放任务：{folderLive.linkedTaskId}）。</p>
          </div>
        </aside>
      )}
    </div>
  );
}
