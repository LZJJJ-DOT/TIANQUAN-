import { useCallback, useEffect, useRef, useState } from 'react';
import SplashGoldFx from './SplashGoldFx';

const BG_URL = '/assets/tianquan-entry.png';

/**
 * 「天权」全屏启动页：
 * —— 仅负责 加载背景图 / 展示 / 监听点击与 Enter·Space / 播放离场动画 / 通知进入系统。
 * 不承载任何业务逻辑。图片承担全部品牌视觉，页面保持克制。
 * 金色动态光效（呼吸光/扫光/星闪/脉冲光环/星链流光/粒子）由 SplashGoldFx 叠加。
 */
export default function SplashScreen({ onEnter }: { onEnter: () => void }) {
  const [loaded, setLoaded] = useState(false);
  const [entering, setEntering] = useState(false);
  const [ripple, setRipple] = useState<{ x: number; y: number; id: number } | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const doneRef = useRef(false);
  const enterTimer = useRef<number | null>(null);

  /* 预加载背景图：底色 #071A33 先行，图片就绪后再淡入，避免白屏 */
  useEffect(() => {
    const img = new Image();
    img.onload = () => setLoaded(true);
    img.onerror = () => setLoaded(true); // 加载失败也放行，避免卡在纯色页
    img.src = BG_URL;
    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, []);

  const enter = useCallback(() => {
    if (doneRef.current) return; // 防连续点击 / 连续按键重复触发
    doneRef.current = true;
    setEntering(true);
    enterTimer.current = window.setTimeout(onEnter, 860); // 金色波纹(640ms) + 离场动画(720ms) 后进入
  }, [onEnter]);

  /* Enter / Space 进入（便于现场汇报） */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        enter();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (enterTimer.current !== null) window.clearTimeout(enterTimer.current);
    };
  }, [enter]);

  /* 点击：从点击位置产生一次极淡金色波纹，随后进入系统 */
  const onClick = (e: React.MouseEvent) => {
    if (!doneRef.current) setRipple({ x: e.clientX, y: e.clientY, id: Date.now() });
    enter();
  };

  /* 鼠标极轻微视差（≤2.5px），长过渡保证不晃动 */
  const onMouseMove = (e: React.MouseEvent) => {
    if (entering) return;
    const nx = (e.clientX / window.innerWidth) * 2 - 1;
    const ny = (e.clientY / window.innerHeight) * 2 - 1;
    setOffset({ x: nx * -2, y: ny * -1.5 });
  };

  return (
    <div
      className="splash-root"
      onClick={onClick}
      onMouseMove={onMouseMove}
      role="button"
      aria-label="点击任意区域进入系统"
    >
      <div className="splash-parallax" style={{ transform: `translate3d(${offset.x}px, ${offset.y}px, 0)` }}>
        <div
          className={`splash-bg${loaded ? ' splash-loaded' : ''}${entering ? ' splash-exiting' : ''}`}
          style={{ backgroundImage: `url(${BG_URL})` }}
        />
        {/* 金色动态光效层（与背景同一 cover 坐标空间，不遮挡、不拦截点击） */}
        {loaded && <SplashGoldFx exiting={entering} />}
      </div>
      {/* 「点击任意区域进入系统」附近的极弱光晕提示（不遮挡原图文字） */}
      <div className={`splash-hint-glow${entering ? ' splash-hint-fade' : ''}`} />
      {/* 点击金色波纹（两层，极淡） */}
      {ripple && (
        <div key={ripple.id} className="splash-ripple" onAnimationEnd={() => setRipple(null)}>
          <span className="splash-ripple-ring" style={{ left: ripple.x, top: ripple.y }} />
          <span className="splash-ripple-ring splash-ripple-ring-2" style={{ left: ripple.x, top: ripple.y }} />
          <span className="splash-ripple-flash" style={{ left: ripple.x, top: ripple.y }} />
        </div>
      )}
    </div>
  );
}
