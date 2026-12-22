import type { LucideIcon } from 'lucide-react';
import { Image as ImageIcon, Film, Music, FileText } from 'lucide-react';

/* ═══ 案件卷宗 mock（演示数据 · 禁接真实公安数据）═══
 * 多模态中心按卷宗组织素材；天权助手「发送卷宗」共用本数据。 */

export type MmType = 'image' | 'video' | 'audio' | 'pdf';

export interface MmFile {
  name: string;
  meta: string;
  type: MmType;
}

export interface CaseFolder {
  id: string;
  name: string;
  caseNo: string;
  desc: string;
  linkedTaskId: string;
  updated: string;
  files: MmFile[];
}

export const MM_TYPE_META: Record<MmType, { label: string; icon: typeof ImageIcon; tile: string }> = {
  image: { label: '图片', icon: ImageIcon, tile: 'linear-gradient(135deg,#0891B2,#22D3EE)' },
  video: { label: '视频', icon: Film, tile: 'linear-gradient(135deg,#3D5AFE,#7B9CFF)' },
  audio: { label: '音频', icon: Music, tile: 'linear-gradient(135deg,#7C3AED,#A78BFA)' },
  pdf: { label: 'PDF', icon: FileText, tile: 'linear-gradient(135deg,#D97706,#FBBF24)' },
};

export const CASE_FOLDERS: CaseFolder[] = [
  {
    id: 'case-hd-jf',
    name: '海淀纠纷案卷宗',
    caseNo: 'A110108-hd-2026-0912',
    desc: '海淀某商圈消费纠纷：现场照片、三段监控、报警与询问录音、笔录文书',
    linkedTaskId: 'task-demo3',
    updated: '2026-09-12',
    files: [
      { name: '现场照片-01.jpg', meta: '2.4 MB · 4032×3024', type: 'image' },
      { name: '现场照片-02.jpg', meta: '2.1 MB · 4032×3024', type: 'image' },
      { name: '现场照片-03.jpg', meta: '1.8 MB · 3024×4032', type: 'image' },
      { name: '环境全景.jpg', meta: '3.2 MB · 5472×3648', type: 'image' },
      { name: '监控视频-A段.mp4', meta: '412 MB · 00:12:36', type: 'video' },
      { name: '监控视频-B段.mp4', meta: '386 MB · 00:02:30', type: 'video' },
      { name: '监控视频-C段.mp4', meta: '298 MB · 00:08:12', type: 'video' },
      { name: '报警录音-0932.mp3', meta: '2.8 MB · 03:42', type: 'audio' },
      { name: '询问录音-01.mp3', meta: '5.6 MB · 08:15', type: 'audio' },
      { name: '询问笔录（一）.pdf', meta: '1.2 MB · 6 页', type: 'pdf' },
      { name: '情况说明-初稿.pdf', meta: '640 KB · 3 页', type: 'pdf' },
    ],
  },
  {
    id: 'case-cy-dq',
    name: '朝阳盗窃案卷宗',
    caseNo: 'A110105-cy-2026-0917',
    desc: '朝阳某小区系列盗窃：车辆特征照片、周边监控与鉴定文书',
    linkedTaskId: 'task-demo1',
    updated: '2026-09-17',
    files: [
      { name: '车辆特征照片.jpg', meta: '960 KB · 1920×1080', type: 'image' },
      { name: '监控视频-D段.mp4', meta: '356 MB · 00:06:47', type: 'video' },
      { name: '监控视频-E段.mp4', meta: '287 MB · 00:04:21', type: 'video' },
      { name: '鉴定意见书.pdf', meta: '2.2 MB · 9 页', type: 'pdf' },
      { name: '报案材料（登记）.pdf', meta: '880 KB · 4 页', type: 'pdf' },
      { name: '现场方位示意图.pdf', meta: '520 KB · 2 页', type: 'pdf' },
    ],
  },
  {
    id: 'case-fz-ea',
    name: '反诈研判材料卷宗',
    caseNo: 'A110000-fz-2026-0919',
    desc: '电诈预警专项：通话录音批次、涉案账户流水文档与话术截图',
    linkedTaskId: 'task-demo2',
    updated: '2026-09-19',
    files: [
      { name: '预警通话-0731.mp3', meta: '3.4 MB · 04:51', type: 'audio' },
      { name: '预警通话-0812.mp3', meta: '2.9 MB · 03:26', type: 'audio' },
      { name: '话术截图-01.jpg', meta: '1.1 MB · 1080×2340', type: 'image' },
      { name: '话术截图-02.jpg', meta: '0.9 MB · 1080×2340', type: 'image' },
      { name: '涉案账户流水.pdf', meta: '3.8 MB · 14 页', type: 'pdf' },
      { name: '涉案App界面录屏.mp4', meta: '156 MB · 00:03:05', type: 'video' },
    ],
  },
];

/** 卷宗类型分布统计 */
export function folderStat(f: CaseFolder): Record<MmType, number> {
  const st = { image: 0, video: 0, audio: 0, pdf: 0 } as Record<MmType, number>;
  f.files.forEach((x) => { st[x.type] += 1; });
  return st;
}

/** 天权助手「发送卷宗」消息用的概要行，如 "11 素材 · 图4 视3 音2 文2" */
export function folderSummary(f: CaseFolder): string {
  const s = folderStat(f);
  return `${f.files.length} 素材 · 图${s.image} 视${s.video} 音${s.audio} 文${s.pdf}`;
}

/* ── 卷宗本地编辑（多模态中心增删素材）→ localStorage，天权助手读同一份 ── */
const LS_KEY = 'mm.folders.v1';

export function loadFolders(): CaseFolder[] {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const v = JSON.parse(raw);
      if (Array.isArray(v) && v.length) return v;
    }
  } catch { /* 损坏则回退默认 */ }
  return CASE_FOLDERS;
}

export function saveFolders(fs: CaseFolder[]): void {
  try { localStorage.setItem(LS_KEY, JSON.stringify(fs)); } catch { /* 忽略 */ }
}
