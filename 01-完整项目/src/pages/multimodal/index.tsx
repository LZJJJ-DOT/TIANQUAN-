import { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard, AudioWaveform, Bot, Workflow, GitMerge, Layers, Library,
  Code2, FlaskConical, Cpu, Settings, X, Image as ImageIcon, Film, Music, FileText,
  Camera, ScanText, Mic, Video, Boxes, Play, Check,
} from 'lucide-react';
import type { PageKey } from '../../types';
import { useApp } from '../../store/AppContext';
import '../tianquan/tianquan.css';
import './multimodal.css';

/* ═══ 多模态中心（沉浸式 · theme-lab 双主题）═══
 * 素材卡片网格（图片/视频/音频/PDF 四类，类型 chips 过滤）+ 多选联合分析；
 * 能力矩阵（图片理解/OCR/ASR/视频理解/音视频联合）；详情抽屉展示单素材
 * 可提取信息与关联能力。选中素材 → 发起联合分析 → 天权助手 demo3 深链回放。 */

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

type FileType = 'image' | 'video' | 'audio' | 'pdf';

const TYPE_META: Record<FileType, { label: string; icon: typeof ImageIcon; tile: string }> = {
  image: { label: '图片', icon: ImageIcon, tile: 'linear-gradient(135deg,#0891B2,#22D3EE)' },
  video: { label: '视频', icon: Film, tile: 'linear-gradient(135deg,#3D5AFE,#7B9CFF)' },
  audio: { label: '音频', icon: Music, tile: 'linear-gradient(135deg,#7C3AED,#A78BFA)' },
  pdf: { label: 'PDF', icon: FileText, tile: 'linear-gradient(135deg,#D97706,#FBBF24)' },
};

const MOCK_FILES: { name: string; meta: string; type: FileType; case: string }[] = [
  { name: '现场照片-01.jpg', meta: '2.4 MB · 4032×3024', type: 'image', case: '海淀纠纷案' },
  { name: '现场照片-02.jpg', meta: '2.1 MB · 4032×3024', type: 'image', case: '海淀纠纷案' },
  { name: '现场照片-03.jpg', meta: '1.8 MB · 3024×4032', type: 'image', case: '海淀纠纷案' },
  { name: '车辆特征照片.jpg', meta: '960 KB · 1920×1080', type: 'image', case: '朝阳盗窃案' },
  { name: '环境全景.jpg', meta: '3.2 MB · 5472×3648', type: 'image', case: '海淀纠纷案' },
  { name: '监控视频-A段.mp4', meta: '412 MB · 00:12:36', type: 'video', case: '海淀纠纷案' },
  { name: '监控视频-B段.mp4', meta: '386 MB · 00:02:30', type: 'video', case: '海淀纠纷案' },
  { name: '监控视频-C段.mp4', meta: '298 MB · 00:08:12', type: 'video', case: '海淀纠纷案' },
  { name: '报警录音-0932.mp3', meta: '2.8 MB · 03:42', type: 'audio', case: '海淀纠纷案' },
  { name: '询问录音-01.mp3', meta: '5.6 MB · 08:15', type: 'audio', case: '海淀纠纷案' },
  { name: '询问笔录（一）.pdf', meta: '1.2 MB · 6 页', type: 'pdf', case: '海淀纠纷案' },
  { name: '情况说明-初稿.pdf', meta: '640 KB · 3 页', type: 'pdf', case: '海淀纠纷案' },
  { name: '鉴定意见书.pdf', meta: '2.2 MB · 9 页', type: 'pdf', case: '朝阳盗窃案' },
];

const CAPABILITIES: { icon: typeof Camera; name: string; desc: string; skills: string[] }[] = [
  { icon: Camera, name: '图片理解', desc: '现场照片内容识别与标签化', skills: ['图片理解', 'OCR'] },
  { icon: ScanText, name: 'OCR 文字识别', desc: '图片/扫描件文字与表格还原', skills: ['OCR 文档识别'] },
  { icon: Mic, name: 'ASR 语音转写', desc: '报警录音与询问录音转写', skills: ['ASR 语音识别'] },
  { icon: Video, name: '视频理解', desc: '抽帧、事件检测与跟踪', skills: ['视频抽帧', '视频理解'] },
  { icon: Boxes, name: '音视频联合分析', desc: '多模态时间轴对齐与印证', skills: ['音视频联合分析'] },
];

/* 单素材可提取信息（按类型确定性 mock） */
const EXTRACT: Record<FileType, string[]> = {
  image: ['场景要素识别（人员/车辆/物品）', 'OCR 文字与车牌还原', '拍摄时间与地理位置元数据', '与其他素材的时空交叉印证'],
  video: ['关键帧抽取与质量评分', '人员/车辆目标检测与跟踪', '事件段落切分（进出/聚集/冲突）', '与录音的时间轴对齐'],
  audio: ['ASR 全文转写与说话人分离', '关键语句时间戳标记', '情绪与语速特征（辅助）', '与笔录文本一致性比对'],
  pdf: ['版面解析与段落还原', '要素结构化（人物/时间/地点）', '签章与格式校验', '沉淀入库供检索引用'],
};

export default function MultimodalCenterPage() {
  const { page, setPage, toast } = useApp();
  const [theme, setTheme] = useState<'t1' | 't3'>(() => (localStorage.getItem('tqa.theme') === 't3' ? 't3' : 't1'));
  useEffect(() => { localStorage.setItem('tqa.theme', theme); }, [theme]);

  const [type, setType] = useState<FileType | 'all'>('all');
  const [sel, setSel] = useState<string | null>(null);
  const [checked, setChecked] = useState<string[]>(['监控视频-A段.mp4', '现场照片-01.jpg', '报警录音-0932.mp3']);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && sel) setSel(null); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [sel]);

  const list = useMemo(() => (type === 'all' ? MOCK_FILES : MOCK_FILES.filter((f) => f.type === type)), [type]);
  const selFile = sel ? MOCK_FILES.find((f) => f.name === sel) : null;

  const toggle = (name: string) => {
    setChecked((cs) => (cs.includes(name) ? cs.filter((c) => c !== name) : [...cs, name]));
  };
  const analyze = () => {
    if (checked.length < 2) { toast('联合分析至少选择 2 个素材（当前 ' + checked.length + '）', 'info'); return; }
    toast(`已创建联合分析任务（${checked.length} 个素材）→ 载入演示回放`, 'success');
    window.location.hash = '#/tianquan?task=task-demo3';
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
        <button className="mm-cta" onClick={analyze}><Play size={12} />联合分析（{checked.length}）</button>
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
          <span className="sub">MULTIMODAL · 图文音视频 PDF 联合分析</span>
          <span className="cnt">{MOCK_FILES.length} 素材 · 已选 {checked.length}</span>
        </div>

        <div className="mm-filters">
          <button className={`mm-chip${type === 'all' ? ' on' : ''}`} onClick={() => setType('all')}>全部</button>
          {(Object.keys(TYPE_META) as FileType[]).map((t) => (
            <button key={t} className={`mm-chip${type === t ? ' on' : ''}`} onClick={() => setType(t)}>
              {TYPE_META[t].label}
            </button>
          ))}
          <span className="sp" />
          <span className="mm-hint">点击卡片选中/取消 · 顶栏「联合分析」发起多模态任务</span>
        </div>

        <div className="mm-grid">
          {list.map((f) => {
            const on = checked.includes(f.name);
            const T = TYPE_META[f.type];
            return (
              <div key={f.name} className={`mm-card${on ? ' on' : ''}`}>
                <button className="mm-c-main" onClick={() => setSel(f.name)}>
                  <div className="mm-c-top">
                    <span className="mm-c-ic" style={{ background: T.tile }}><T.icon size={16} strokeWidth={1.9} /></span>
                    <span className="mm-c-name">
                      <b>{f.name}</b>
                      <i>{f.case}</i>
                    </span>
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
        </div>

        {/* 能力矩阵 */}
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
      </div>

      {/* ═══ 素材详情抽屉 ═══ */}
      <div className={`mm-mask${sel ? ' open' : ''}`} onClick={() => setSel(null)} />
      {selFile && (
        <aside className={`mm-drawer${sel ? ' open' : ''}`}>
          <header className="mm-d-hd">
            <span className="mm-c-ic lg" style={{ background: TYPE_META[selFile.type].tile }}>
              {(() => { const I = TYPE_META[selFile.type].icon; return <I size={22} strokeWidth={1.9} />; })()}
            </span>
            <div className="tt">
              <b>{selFile.name}</b>
              <i><span className="mt">{`${TYPE_META[selFile.type].label} · ${selFile.meta} · ${selFile.case}`}</span></i>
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
              {CAPABILITIES.filter((c) => (selFile.type === 'pdf' ? ['OCR 文字识别'].includes(c.name) : c.skills.some((s) => s.includes(TYPE_META[selFile.type].label)) || (selFile.type === 'video' && c.name === '音视频联合分析'))).map((c) => (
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
            <p className="mm-note">联合分析将由多模态子智能体在任务流中完成：抽取要素 → 时间轴对齐 → 交叉印证 → 输出结构化结论（演示环境为剧本回放）。</p>
          </div>
        </aside>
      )}
    </div>
  );
}
