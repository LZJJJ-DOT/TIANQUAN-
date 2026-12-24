/**
 * 多模态入库台 · C2-⑥（入空间步骤的配置工作台）
 * - 三模态各配处理管线（开关 + 参数），入库对象选多模态中心的卷宗素材（两页咬合）
 * - 开始入库 → 模拟三段进度（解析中 → 切块中 → 向量化中）→ 结果「N 份 → M 块 · 可回链」
 * - 口径：只有非结构化进向量空间；切块优先于摘要（保引用粒度）
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { X, Image, Video, FileAudio, Play, RefreshCw, CheckCircle2, Layers } from 'lucide-react';

/* 管线配置（三模态各一套：开关 + 参数下拉） */
const PIPELINES = {
  image: {
    icon: Image, name: '图片 / 文书扫描',
    stages: [
      { id: 'ocr', label: 'OCR 文字识别', on: true },
      { id: 'vlm', label: 'VLM 场景描述', on: true },
      { id: 'whole', label: '整图向量（CLIP）', on: true },
    ],
    params: [{ key: 'dpi', label: '扫描精度', opts: ['200dpi', '300dpi', '600dpi'], v: '300dpi' }],
  },
  video: {
    icon: Video, name: '视频 / 监控',
    stages: [
      { id: 'frame', label: '抽帧', on: true },
      { id: 'shot', label: '镜头切分', on: true },
      { id: 'event', label: '事件检测（VLM）', on: true },
      { id: 'track', label: '目标轨迹', on: false },
    ],
    params: [
      { key: 'fps', label: '抽帧频率', opts: ['1fps', '2fps', '关键帧'], v: '2fps' },
      { key: 'keep', label: '片段保留', opts: ['15s', '30s', '全片段'], v: '15s' },
    ],
  },
  audio: {
    icon: FileAudio, name: '音频 / 录音',
    stages: [
      { id: 'asr', label: 'ASR 转写', on: true },
      { id: 'diar', label: '说话人分离', on: true },
      { id: 'emo', label: '语气/情绪标注', on: false },
    ],
    params: [{ key: 'win', label: '切块窗口', opts: ['30s', '60s', '按语义段'], v: '30s' }],
  },
} as const;
type ModKey = keyof typeof PIPELINES;

/* 入库对象：读多模态中心卷宗（localStorage 同源，两页咬合） */
function loadFolders(): { id: string; name: string; counts: { image: number; video: number; audio: number } }[] {
  try {
    const raw = localStorage.getItem('mm.folders.v1');
    if (raw) {
      const arr = JSON.parse(raw) as { id: string; name: string; materials: { kind: string }[] }[];
      return arr.map((f) => ({
        id: f.id, name: f.name,
        counts: {
          image: f.materials?.filter((m) => m.kind === 'image').length ?? 0,
          video: f.materials?.filter((m) => m.kind === 'video').length ?? 0,
          audio: f.materials?.filter((m) => m.kind === 'audio').length ?? 0,
        },
      }));
    }
  } catch { /* fallthrough */ }
  /* 兜底（多模态中心未写 localStorage 时）：与默认三卷宗同口径 */
  return [
    { id: 'f1', name: '朝阳望京入室盗窃案', counts: { image: 4, video: 3, audio: 2 } },
    { id: 'f2', name: '海淀中关村纠纷聚集案', counts: { image: 2, video: 2, audio: 3 } },
    { id: 'f3', name: '丰台诈骗资金流研判', counts: { image: 3, video: 1, audio: 1 } },
  ];
}

export default function IngestStudio({ open, onClose, onDone }: {
  open: boolean;
  onClose: () => void;
  onDone: (msg: string) => void;
}) {
  const [mod, setMod] = useState<ModKey>('video');
  const [stages, setStages] = useState<Record<string, Record<string, boolean>>>({
    image: Object.fromEntries(PIPELINES.image.stages.map((s) => [s.id, s.on])),
    video: Object.fromEntries(PIPELINES.video.stages.map((s) => [s.id, s.on])),
    audio: Object.fromEntries(PIPELINES.audio.stages.map((s) => [s.id, s.on])),
  });
  const [params, setParams] = useState<Record<string, Record<string, string>>>({
    image: { dpi: '300dpi' }, video: { fps: '2fps', keep: '15s' }, audio: { win: '30s' },
  });
  const [folders, setFolders] = useState<ReturnType<typeof loadFolders>>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [phase, setPhase] = useState<'config' | 'run' | 'done'>('config');
  const [step, setStep] = useState(0); // 0 解析 1 切块 2 向量化
  const timersRef = useRef<number[]>([]);

  useEffect(() => { if (open) { setFolders(loadFolders()); setPicked([]); setPhase('config'); setStep(0); } }, [open]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && open) onClose(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open, onClose]);

  const P = PIPELINES[mod];
  const selCounts = useMemo(() => {
    const sum = { image: 0, video: 0, audio: 0 };
    for (const f of folders) if (picked.includes(f.id)) { sum.image += f.counts.image; sum.video += f.counts.video; sum.audio += f.counts.audio; }
    return sum;
  }, [folders, picked]);
  const nMat = selCounts[mod];
  const onStages = Object.values(stages[mod]).filter(Boolean).length;

  const start = () => {
    setPhase('run'); setStep(0);
    timersRef.current = [
      window.setTimeout(() => setStep(1), 1400),
      window.setTimeout(() => setStep(2), 2800),
      window.setTimeout(() => setPhase('done'), 4200),
    ];
  };
  useEffect(() => () => { timersRef.current.forEach(clearTimeout); }, []);

  if (!open) return null;
  const chunks = Math.round(nMat * (mod === 'video' ? 18 : mod === 'audio' ? 6 : 3));

  return (
    <div className="dfe-wiz-mask" onClick={onClose}>
      <div className="dfe-wiz dfe-igs" onClick={(e) => e.stopPropagation()}>
        <header className="dfe-wiz-hd">
          <span className="ic"><Layers size={16} strokeWidth={2} /></span>
          <div className="tt"><b>多模态入库台</b><i>入空间 · 非结构化 → 向量空间（切块优先于摘要 · 保引用粒度）</i></div>
          <button className="dfe-x" onClick={onClose}><X size={15} /></button>
        </header>

        {phase === 'config' && (
          <div className="dfe-igs-bd">
            {/* 模态页签 */}
            <div className="dfe-igs-tabs">
              {(Object.keys(PIPELINES) as ModKey[]).map((k) => (
                <button key={k} className={mod === k ? 'on' : ''} onClick={() => setMod(k)}>
                  {(() => { const I = PIPELINES[k].icon; return <I size={13} />; })()}
                  {PIPELINES[k].name}
                </button>
              ))}
            </div>

            <div className="dfe-igs-grid">
              {/* 管线配置 */}
              <div className="dfe-igs-pipe">
                <div className="cap">处理管线（{onStages}/{P.stages.length} 开启）</div>
                {P.stages.map((s) => (
                  <label key={s.id} className="dfe-igs-sw">
                    <span
                      className={`sw ${stages[mod][s.id] ? 'on' : ''}`}
                      onClick={(e) => { e.preventDefault(); setStages((st) => ({ ...st, [mod]: { ...st[mod], [s.id]: !st[mod][s.id] } })); }}
                    ><i /></span>
                    {s.label}
                  </label>
                ))}
                <div className="cap" style={{ marginTop: 10 }}>参数</div>
                {P.params.map((p) => (
                  <label key={p.key} className="dfe-igs-param">
                    <span>{p.label}</span>
                    <select value={params[mod][p.key]} onChange={(e) => setParams((ps) => ({ ...ps, [mod]: { ...ps[mod], [p.key]: e.target.value } }))}>
                      {p.opts.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </label>
                ))}
              </div>

              {/* 入库对象：卷宗素材（多模态中心同源） */}
              <div className="dfe-igs-srcs">
                <div className="cap">入库对象 · 卷宗素材（来自多模态中心）</div>
                {folders.map((f) => (
                  <label key={f.id} className={`dfe-igs-folder${picked.includes(f.id) ? ' on' : ''}`}>
                    <input
                      type="checkbox"
                      checked={picked.includes(f.id)}
                      onChange={(e) => setPicked((p) => e.target.checked ? [...p, f.id] : p.filter((x) => x !== f.id))}
                    />
                    <b>{f.name}</b>
                    <i>图{f.counts.image} 视{f.counts.video} 音{f.counts.audio}</i>
                  </label>
                ))}
                <div className="dfe-igs-sum">
                  当前模态（{P.name}）待入库 <b>{nMat}</b> 份{picked.length > 0 && <> · 已选 {picked.length} 个卷宗（图{selCounts.image} 视{selCounts.video} 音{selCounts.audio}）</>}
                </div>
              </div>
            </div>
          </div>
        )}

        {phase === 'run' && (
          <div className="dfe-igs-run">
            {['解析中（OCR / 抽帧 / ASR）', '切块中（保引用粒度）', '向量化（embedding + 入库）'].map((s, i) => (
              <div key={s} className={`dfe-igs-step${step === i ? ' run' : step > i ? ' done' : ''}`}>
                {step > i ? <CheckCircle2 size={13} /> : step === i ? <RefreshCw size={13} className="spin" /> : <i className="dot" />}
                <span>{s}</span>
                {step > i && <em>完成</em>}
              </div>
            ))}
            <p className="note">演示环境模拟执行 · 生产形态为异步任务（失败重试 + 断点续传）</p>
          </div>
        )}

        {phase === 'done' && (
          <div className="dfe-igs-done">
            <CheckCircle2 size={22} />
            <b>{nMat} 份 → {chunks} 块 · 已入向量空间</b>
            <span>每块保留回链锚点（源文件 + 时间码 / 页码），检索命中可回看原始素材</span>
            <div className="ops">
              <button className="ghost" onClick={() => setPhase('config')}>再入库一批</button>
              <button className="main ok" onClick={() => { onDone(`入库完成：${nMat} 份 ${PIPELINES[mod].name} → ${chunks} 块（可回链），融合产物统计将在下一期更新`); onClose(); }}>完成</button>
            </div>
          </div>
        )}

        {phase === 'config' && (
          <footer className="dfe-wiz-ft">
            <button className="ghost" onClick={onClose}>取消</button>
            <button className="main" disabled={nMat === 0 || onStages === 0} onClick={start}>
              <Play size={11} />开始入库（{nMat} 份）
            </button>
          </footer>
        )}
      </div>
    </div>
  );
}
