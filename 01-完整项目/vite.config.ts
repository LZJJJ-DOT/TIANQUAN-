import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import type { ProxyOptions } from 'vite';
import { labApiPlugin } from './server/labApi';

/**
 * 百炼 WebSocket 最小本地代理（浏览器 WS 无法携带 Authorization Header 的标准解法）
 *  - 浏览器连接：ws(s)://{本站}/dashscope-ws{上游路径}?dst={上游host}&model=…&dskey={DashScope Key}
 *  - 代理行为：把 dskey（或 Authorization）转成上游 Authorization Header 并从转发 URL 剥除
 *  - Key 仅存在于浏览器 localStorage 与内存转发，不落盘、不进日志
 */
const dashscopeWsProxy: ProxyOptions = {
  target: 'https://dashscope.aliyuncs.com',
  ws: true,
  changeOrigin: true,
  router: (req) => {
    try {
      const dst = new URL(req.url, 'http://localhost').searchParams.get('dst');
      if (dst && /^[a-z0-9.-]+\.aliyuncs\.com$/i.test(dst)) return `https://${dst}`;
    } catch {
      /* 回退默认 target */
    }
    return undefined as unknown as string;
  },
  configure: (proxy) => {
    proxy.on('proxyReqWs', (proxyReq, req) => {
      try {
        const u = new URL(req.url, 'http://localhost');
        const dskey = u.searchParams.get('dskey');
        const auth = u.searchParams.get('Authorization');
        const dsws = u.searchParams.get('dsws');
        if (dskey) proxyReq.setHeader('Authorization', `Bearer ${dskey}`);
        else if (auth) proxyReq.setHeader('Authorization', auth);
        else proxyReq.setHeader('Authorization', 'Bearer missing');
        if (dsws) {
          proxyReq.setHeader('X-DashScope-WorkSpace', dsws); // realtime SDK 拼法
          proxyReq.setHeader('X-DashScope-Workspace', dsws); // http_tts SDK 拼法
        }
        proxyReq.setHeader('OpenAI-Beta', 'realtime=v1');
        u.searchParams.delete('dskey');
        u.searchParams.delete('Authorization');
        u.searchParams.delete('dsws');
        u.searchParams.delete('dst');
        proxyReq.path = u.pathname.replace(/^\/dashscope-ws/, '') + u.search;
      } catch {
        /* 保持原样 */
      }
    });
  },
};

/** 智谱开放平台本地反向代理：浏览器直连 open.bigmodel.cn 会被 CORS 拦截，dev 下同源转发（Authorization 由前端随请求携带） */
const zhipuProxy: ProxyOptions = {
  target: 'https://open.bigmodel.cn',
  changeOrigin: true,
  rewrite: (path) => path.replace(/^\/zhipu-proxy/, '/api/paas/v4'),
};

/** 百炼 HTTP 最小本地代理：解决浏览器直连 CORS，并注入 Authorization / Workspace Header */
const dashscopeHttpProxy: ProxyOptions = {
  target: 'https://dashscope.aliyuncs.com',
  changeOrigin: true,
  router: (req) => {
    try {
      const dst = new URL(req.url, 'http://localhost').searchParams.get('dst');
      if (dst && /^[a-z0-9.-]+\.aliyuncs\.com$/i.test(dst)) return `https://${dst}`;
    } catch {
      /* 回退默认 target */
    }
    return undefined as unknown as string;
  },
  configure: (proxy) => {
    proxy.on('proxyReq', (proxyReq, req) => {
      try {
        const u = new URL(req.url, 'http://localhost');
        const dskey = u.searchParams.get('dskey');
        const dsws = u.searchParams.get('dsws');
        if (dskey) proxyReq.setHeader('Authorization', `Bearer ${dskey}`);
        if (dsws) {
          proxyReq.setHeader('X-DashScope-WorkSpace', dsws);
          proxyReq.setHeader('X-DashScope-Workspace', dsws);
        }
        u.searchParams.delete('dskey');
        u.searchParams.delete('dsws');
        u.searchParams.delete('dst');
        proxyReq.path = u.pathname.replace(/^\/dashscope-http/, '') + u.search;
      } catch {
        /* 保持原样 */
      }
    });
  },
};

export default defineConfig({
  plugins: [react(), labApiPlugin()],
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/dashscope-ws': dashscopeWsProxy,
      '/dashscope-http': dashscopeHttpProxy,
      '/zhipu-proxy': zhipuProxy,
    },
  },
  /* 生产预览（npm run build && npm run preview）：同端口 5173（与 dev 不同时开）——
     同源共享 localStorage（API Key/主题/卷宗免重配）；preview.proxy 默认继承 server.proxy */
  preview: {
    host: true,
    port: 5173,
  },
});
