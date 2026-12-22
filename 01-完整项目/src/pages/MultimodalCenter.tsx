import { useState } from 'react';
import {
  Layers, Image as ImageIcon, Film, Music, FileText, Upload, CheckSquare, Square,
  Sparkles, Play, Clock, Camera, Mic, ScanText, Video, Boxes,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { StatusBadge, DemoBadge, AgentAvatar } from '../components/common';

type FileType = 'image' | 'video' | 'audio' | 'pdf';

const TYPE_TABS: { key: FileType; label: string; icon: typeof ImageIcon; color: string }[] = [
  { key: 'image', label: '图片', icon: ImageIcon, color: 'text-cyan-600 bg-cyan-50' },
  { key: 'video', label: '视频', icon: Film, color: 'text-primary-600 bg-primary-50' },
  { key: 'audio', label: '音频', icon: Music, color: 'text-violet-600 bg-violet-50' },
  { key: 'pdf', label: 'PDF', icon: FileText, color: 'text-amber-600 bg-amber-50' },
];

const MOCK_FILES: Record<FileType, { name: string; meta: string }[]> = {
  image: [
    { name: '现场照片-01.jpg', meta: '2.4 MB · 4032×3024' },
    { name: '现场照片-02.jpg', meta: '2.1 MB · 4032×3024' },
    { name: '现场照片-03.jpg', meta: '1.8 MB · 3024×4032' },
    { name: '车辆特征照片.jpg', meta: '960 KB · 1920×1080' },
    { name: '环境全景.jpg', meta: '3.2 MB · 5472×3648' },
  ],
  video: [
    { name: '监控视频-A段.mp4', meta: '412 MB · 00:12:36' },
    { name: '监控视频-B段.mp4', meta: '386 MB · 00:02:30' },
    { name: '监控视频-C段.mp4', meta: '298 MB · 00:08:12' },
  ],
  audio: [
    { name: '报警录音-0932.mp3', meta: '2.8 MB · 03:42' },
    { name: '询问录音-01.mp3', meta: '5.6 MB · 08:15' },
  ],
  pdf: [
    { name: '询问笔录（一）.pdf', meta: '1.2 MB · 6 页' },
    { name: '情况说明-初稿.pdf', meta: '640 KB · 3 页' },
    { name: '鉴定意见书.pdf', meta: '2.2 MB · 9 页' },
  ],
};

const CAPABILITIES = [
  { icon: Camera, name: '图片理解', desc: '现场照片内容识别与标签化', skills: ['图片理解', 'OCR'] },
  { icon: ScanText, name: 'OCR 文字识别', desc: '图片/扫描件文字与表格还原', skills: ['OCR 文档识别'] },
  { icon: Mic, name: 'ASR 语音转写', desc: '报警录音与询问录音转写', skills: ['ASR 语音识别'] },
  { icon: Video, name: '视频理解', desc: '抽帧、事件检测与跟踪', skills: ['视频抽帧', '视频理解'] },
  { icon: Boxes, name: '音视频联合分析', desc: '多模态时间轴对齐与印证', skills: ['音视频联合分析'] },
];

export default function MultimodalCenter() {
  const { addTask, playTask, agents, tasks } = useApp();
  const [tab, setTab] = useState<FileType>('image');
  const [selected, setSelected] = useState<string[]>(['监控视频-A段.mp4', '现场照片-01.jpg', '报警录音-0932.mp3']);

  const toggle = (name: string) =>
    setSelected((ss) => (ss.includes(name) ? ss.filter((x) => x !== name) : [...ss, name]));

  const allFiles = (Object.keys(MOCK_FILES) as FileType[]).flatMap((k) => MOCK_FILES[k].map((f) => f.name));
  const selectedValid = selected.filter((s) => allFiles.includes(s));

  const createTask = () => {
    if (selectedValid.length === 0) return;
    const id = addTask({
      title: `多模态材料联合分析（${selectedValid.length} 份材料）`,
      desc: `对 ${selectedValid.join('、')} 等材料进行多模态联合分析：图片理解、ASR 转写、视频事件检测与时间轴对齐，形成联合分析结论。`,
      creator: '张警官', master: 'master', agents: ['multimodal', 'video', 'case-material', 'report'],
      status: 'running', createdAt: '2026-09-18 09:52', duration: '进行中', result: '多模态对齐分析中',
      progress: 0, phase: '任务创建', favorite: false, tag: '多模态',
    });
    playTask(id);
  };

  const mmAgent = agents.find((a) => a.id === 'multimodal');
  const mmTasks = tasks.filter((t) => t.tag === '多模态' || t.agents.includes('multimodal')).slice(0, 4);

  return (
    <div className="scrollbar-thin h-full overflow-y-auto">
      <div className="mx-auto max-w-[1440px] space-y-4 p-5">
        <div className="grid grid-cols-12 gap-4">
          {/* ============ 左：材料上传 ============ */}
          <div className="card col-span-7 p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="flex items-center gap-1.5 text-[15px] font-bold text-slate-800">
                  <Layers size={16} className="text-purple-600" /> 多模态材料上传（模拟）
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">支持图片 / 视频 / 音频 / PDF，上传后可一键创建多智能体联合分析任务</p>
              </div>
              <DemoBadge />
            </div>

            <div className="mb-3 flex gap-1.5">
              {TYPE_TABS.map((t) => (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition ${
                    tab === t.key ? 'bg-primary-600 text-white shadow-sm' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                  }`}
                >
                  <t.icon size={13} /> {t.label}
                </button>
              ))}
            </div>

            {/* 模拟上传区 */}
            <div
              onClick={() => MOCK_FILES[tab].forEach((f) => !selected.includes(f.name) && setSelected((ss) => [...ss, f.name]))}
              className="mb-3 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-primary-200 bg-primary-50/30 py-6 transition hover:border-primary-400 hover:bg-primary-50/60"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-600 text-white shadow-md shadow-primary-200">
                <Upload size={19} />
              </span>
              <div className="mt-2 text-[13px] font-semibold text-primary-700">点击模拟上传「{TYPE_TABS.find((t) => t.key === tab)!.label}」材料</div>
              <div className="mt-0.5 text-[11px] text-slate-400">演示环境：点击后自动加入 {MOCK_FILES[tab].length} 份模拟文件</div>
            </div>

            {/* 文件列表 */}
            <div className="space-y-1.5">
              {(Object.keys(MOCK_FILES) as FileType[]).flatMap((k) =>
                MOCK_FILES[k].map((f) => {
                  const on = selected.includes(f.name);
                  const T = TYPE_TABS.find((t) => t.key === k)!;
                  return (
                    <button
                      key={f.name}
                      onClick={() => toggle(f.name)}
                      className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition ${
                        on ? 'border-primary-300 bg-primary-50/60' : 'border-slate-100 hover:border-primary-200'
                      }`}
                    >
                      {on ? <CheckSquare size={15} className="shrink-0 text-primary-600" /> : <Square size={15} className="shrink-0 text-slate-300" />}
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${T.color}`}>
                        <T.icon size={15} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[12.5px] font-medium text-slate-700">{f.name}</div>
                        <div className="text-[10.5px] text-slate-400">{f.meta}</div>
                      </div>
                      {on && <StatusBadge tone="blue">已选择</StatusBadge>}
                    </button>
                  );
                }),
              )}
            </div>
          </div>

          {/* ============ 右：创建任务 + 能力矩阵 ============ */}
          <div className="col-span-5 space-y-4">
            <div className="card bg-gradient-to-br from-purple-50 via-white to-primary-50/50 p-5">
              {mmAgent && (
                <div className="mb-3 flex items-center gap-3">
                  <AgentAvatar agent={mmAgent} size={44} showStatus />
                  <div>
                    <div className="text-[14px] font-bold text-slate-800">{mmAgent.name} 待命</div>
                    <div className="text-[11.5px] text-slate-400">将自动邀请：多模态 Agent · 视频 Agent · 案件 Agent · 报告 Agent</div>
                  </div>
                </div>
              )}
              <div className="mb-3 rounded-xl bg-white/80 px-3.5 py-2.5 text-[12px] leading-5 text-slate-500">
                已选择 <b className="text-primary-700">{selectedValid.length}</b> 份材料：
                <span className="ml-1 line-clamp-2">{selectedValid.join('、') || '（请选择材料）'}</span>
              </div>
              <button
                onClick={createTask}
                disabled={selectedValid.length === 0}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-primary-600 py-2.5 text-[13.5px] font-semibold text-white shadow-md transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Sparkles size={15} /> 创建多模态分析任务
              </button>
              <p className="mt-2 text-center text-[10.5px] text-slate-400">创建后将进入天权助手，自动组建临时智能体工作组</p>
            </div>

            <div className="card p-5">
              <h3 className="mb-3 text-[14px] font-bold text-slate-800">多模态能力矩阵</h3>
              <div className="space-y-2">
                {CAPABILITIES.map((c) => (
                  <div key={c.name} className="flex items-center gap-3 rounded-xl border border-slate-100 px-3 py-2">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-purple-100 to-primary-50 text-purple-600">
                      <c.icon size={16} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[12.5px] font-semibold text-slate-700">{c.name}</div>
                      <div className="truncate text-[11px] text-slate-400">{c.desc}</div>
                    </div>
                    <div className="flex shrink-0 flex-wrap justify-end gap-1">
                      {c.skills.map((s) => (
                        <span key={s} className="rounded border border-purple-100 bg-purple-50 px-1.5 py-px text-[10px] font-medium text-purple-600">{s}</span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card p-5">
              <h3 className="mb-3 flex items-center gap-1.5 text-[14px] font-bold text-slate-800">
                <Clock size={14} className="text-slate-400" /> 最近多模态任务
              </h3>
              <div className="space-y-1.5">
                {mmTasks.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => playTask(t.id)}
                    className="flex w-full items-center gap-2 rounded-lg border border-slate-100 px-3 py-2 text-left hover:border-primary-200 hover:bg-primary-50/30"
                  >
                    <Play size={11} className="shrink-0 text-primary-500" />
                    <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-slate-700">{t.title}</span>
                    <StatusBadge tone={t.status === 'done' ? 'green' : 'blue'}>{t.status === 'done' ? '已完成' : '执行中'}</StatusBadge>
                  </button>
                ))}
                {mmTasks.length === 0 && <div className="py-4 text-center text-[11.5px] text-slate-300">暂无多模态任务</div>}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
