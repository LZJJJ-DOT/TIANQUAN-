/**
 * 接入向导 · 三步（C1-①：连接器节点 → 接入新数据源）
 * 口径：天权对源库 = 只读旁路观察者——测试连接走只读账号，元数据扫描仅拉
 * information_schema（表/字段/行数统计），不预览、不查询原库数据；
 * 接入方式对应平台四种通道（直连 / CDC / API / 数仓）。
 */
import { useEffect, useState } from 'react';
import { X, Plug, RefreshCw, CheckCircle2, Database, Radio, Globe, Boxes } from 'lucide-react';
import type { DbSource, DbTable } from '../../types';

const F = (name: string, type: string, semantic: string) => ({ name, type, semantic });

const MODES = [
  { key: 'direct', icon: Database, name: '关系库直连', desc: 'MySQL / Oracle / 达梦 / 人大金仓', badge: '直连 · 实时' },
  { key: 'cdc', icon: Radio, name: 'CDC 订阅', desc: 'binlog / WAL 变更捕获', badge: 'CDC · 秒级' },
  { key: 'api', icon: Globe, name: 'API 网关', desc: '共享交换平台 / 服务接口', badge: 'API · 实时' },
  { key: 'dw', icon: Boxes, name: '数仓同步', desc: '前置机 / 贴源表批量', badge: '数仓 · T+1' },
];

/* 元数据扫描结果（information_schema 只读巡检的 mock，字段为公安拼音风格） */
function scanTables(): DbTable[] {
  return [
    {
      id: 'scan-1', name: 't_zdryxx', cnName: '重点人员信息表', rows: 42300,
      fields: [F('zdrybh', 'VARCHAR(32)', '重点人员编号'), F('xm', 'VARCHAR(64)', '姓名'), F('xb', 'TINYINT', '性别'), F('gmsfhm', 'VARCHAR(24)', '证件号码（脱敏）'), F('bqlx', 'VARCHAR(16)', '标签类型')],
    },
    {
      id: 'scan-2', name: 't_zdry_bq', cnName: '重点人员标签表', rows: 68900,
      fields: [F('zdrybh', 'VARCHAR(32)', '重点人员编号'), F('bqh', 'VARCHAR(24)', '标签号'), F('bqly', 'VARCHAR(64)', '标签来源'), F('bqyxq', 'DATE', '标签有效期')],
    },
    {
      id: 'scan-3', name: 't_ldrydj', cnName: '流动人口登记表', rows: 215300,
      fields: [F('ldrybh', 'VARCHAR(32)', '流动人员编号'), F('xm', 'VARCHAR(64)', '姓名'), F('zzy', 'VARCHAR(256)', '暂住址'), F('djrq', 'DATE', '登记日期'), F('ldlx', 'TINYINT', '流动类型')],
    },
  ];
}

export default function ConnectWizard({ open, onClose, onDone }: {
  open: boolean;
  onClose: () => void;
  onDone: (src: DbSource, mode: string) => void;
}) {
  const [step, setStep] = useState(1);
  const [mode, setMode] = useState('direct');
  const [name, setName] = useState('');
  const [host, setHost] = useState('');
  const [port, setPort] = useState('3306');
  const [dbn, setDbn] = useState('');
  const [account, setAccount] = useState('');
  const [testing, setTesting] = useState<'idle' | 'conn' | 'scan' | 'done'>('idle');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (open) { setStep(1); setMode('direct'); setName(''); setHost(''); setPort('3306'); setDbn(''); setAccount(''); setTesting('idle'); setErr(''); }
  }, [open]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && open) onClose(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open, onClose]);

  if (!open) return null;
  const tables = scanTables();
  const fieldCount = tables.reduce((a, t) => a + t.fields.length, 0);

  /* 步 3：测试连接 → 元数据扫描（只读旁路） */
  const runTest = () => {
    if (testing !== 'idle') return;
    setErr('');
    setTesting('conn');
    window.setTimeout(() => {
      setTesting('scan');
      window.setTimeout(() => setTesting('done'), 1100);
    }, 1300);
  };

  const finish = () => {
    const modeName = MODES.find((m) => m.key === mode)?.name ?? '直连';
    onDone({
      id: `db-local-${Date.now() % 100000}`,
      name: name || '新接入源',
      desc: `${modeName}接入 · 演示向导登记`,
      kind: 'structured',
      rowsLabel: `${(tables.reduce((a, t) => a + t.rows, 0) / 10000).toFixed(1)} 万条`,
      status: 'connected',
      tables,
    }, MODES.find((m) => m.key === mode)?.badge ?? '直连');
    onClose();
  };

  const inputRow = (label: string, val: string, set: (v: string) => void, ph: string, w?: string) => (
    <label className="dfe-wiz-field" style={w ? { width: w } : undefined}>
      <span>{label}</span>
      <input value={val} placeholder={ph} onChange={(e) => set(e.target.value)} />
    </label>
  );

  return (
    <div className="dfe-wiz-mask" onClick={onClose}>
      <div className="dfe-wiz" onClick={(e) => e.stopPropagation()}>
        <header className="dfe-wiz-hd">
          <span className="ic"><Plug size={16} strokeWidth={2} /></span>
          <div className="tt"><b>接入新数据源</b><i>三步向导 · 只读旁路（元数据巡检，不碰源库数据）</i></div>
          <button className="dfe-x" onClick={onClose}><X size={15} /></button>
        </header>

        {/* 步骤条 */}
        <div className="dfe-wiz-steps">
          {[1, 2, 3].map((n) => (
            <span key={n} className={step === n ? 'on' : step > n ? 'done' : ''}>
              <i>{step > n ? <CheckCircle2 size={11} /> : n}</i>{n === 1 ? '选择接入方式' : n === 2 ? '连接信息' : '测试与元数据扫描'}
              {n < 3 && <em />}
            </span>
          ))}
        </div>

        {step === 1 && (
          <div className="dfe-wiz-bd">
            <div className="dfe-wiz-modes">
              {MODES.map((m) => (
                <button key={m.key} className={mode === m.key ? 'on' : ''} onClick={() => setMode(m.key)}>
                  <span className="mi"><m.icon size={17} strokeWidth={1.9} /></span>
                  <b>{m.name}</b>
                  <span className="d">{m.desc}</span>
                  <i className="bg">{m.badge}</i>
                </button>
              ))}
            </div>
            <p className="dfe-wiz-note">四种通道均为<b>只读接入</b>：直连/API 实时查源库授权视图，CDC 订阅变更流，数仓 T+1 批量贴源——平台对源库永远不写一行、不打一个分析查询。</p>
          </div>
        )}

        {step === 2 && (
          <div className="dfe-wiz-bd">
            <div className="dfe-wiz-form">
              {inputRow('数据源名称 *', name, setName, '如：警综平台·人员域')}
              {inputRow('主机 / 地址 *', host, setHost, '10.34.12.8 或 域名')}
              {inputRow('端口', port, setPort, '3306', '110px')}
              {inputRow('库名 / 服务标识 *', dbn, setDbn, 'zhijing_person')}
              {inputRow('账号（建议只读账号）', account, setAccount, 'tq_readonly')}
            </div>
            <p className="dfe-wiz-note">凭据仅用于建立只读通道；生产形态走密钥托管（KMS），演示环境不落盘。</p>
          </div>
        )}

        {step === 3 && (
          <div className="dfe-wiz-bd">
            <div className="dfe-wiz-test">
              <button className="go" disabled={testing !== 'idle'} onClick={runTest}>
                {testing === 'idle' && <><Plug size={12} />测试连接（只读）</>}
                {testing === 'conn' && <><RefreshCw size={12} className="spin" />正在建立连接…</>}
                {testing === 'scan' && <><RefreshCw size={12} className="spin" />正在扫描元数据（information_schema）…</>}
                {testing === 'done' && <><CheckCircle2 size={12} />扫描完成</>}
              </button>
              {testing === 'done' && (
                <div className="dfe-wiz-scan">
                  <div className="ok"><CheckCircle2 size={11} />连接成功 · 延迟 38ms · 只读账号权限校验通过</div>
                  <div className="cap">元数据扫描 · 发现 {tables.length} 表 / {fieldCount} 字段（仅结构，未读取数据行）</div>
                  {tables.map((t) => (
                    <div key={t.id} className="trow">
                      <b>{t.name}</b><i>{t.cnName}</i><em>{(t.rows / 10000).toFixed(1)} 万行 · {t.fields.length} 字段</em>
                    </div>
                  ))}
                  <div className="next">下一步：进入<b>映射工作台</b>配置字段映射与语义标注，产出该源的语义视图（C1-②③）</div>
                </div>
              )}
              {err && <div className="dfe-wiz-err">{err}</div>}
            </div>
          </div>
        )}

        <footer className="dfe-wiz-ft">
          <button className="ghost" onClick={() => (step > 1 ? setStep(step - 1) : onClose())}>{step > 1 ? '上一步' : '取消'}</button>
          {step < 3
            ? <button className="main" disabled={step === 2 && (!name.trim() || !host.trim() || !dbn.trim())} onClick={() => setStep(step + 1)}>下一步</button>
            : <button className="main ok" disabled={testing !== 'done'} onClick={finish}>完成接入 · 生成源卡片</button>}
        </footer>
      </div>
    </div>
  );
}
