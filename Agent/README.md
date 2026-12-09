# TextAgent · 情感文案助手

一个仿移动端 DeepSeek 的 AI 对话界面（Vue 3 + Vite），定位是**现代情感类短视频文案博主**：
每次先联网找情感语录，再给 20 条风格混搭的走心短句，换风格只需说一句。

输入框只有一个：**按住它说话，松开自动发送**；也可以直接打字，按回车发送。

> 已接入后端 **Py-Agent**（FastAPI + LangGraph，在桌面 `Py-Agent` 文件夹）。
> 前端通过 `.env.local` 的 `VITE_API_BASE` 指向后端；没配置时自动回退本地模拟引擎，
> 所以离线也能演示。

## 能做什么

- **20 条混搭情感语录**：不管你给什么主题，都输出 20 条，混合治愈、哲理、古风、励志、温柔清醒，不跟着你的话写
- **正向内容**：整体积极、温暖，允许一点惆怅/遗憾，但不会出现过激、绝望或过度负面的句子
- **联网检索**：生成前先搜情感语录找语感，界面上会显示「正在联网检索…」
- **风格切换**：说「换成治愈一点」「古风一点」「扎心一点」，整组气质变化，内容仍然不跟主题
- **逐行复制**：每条文案右侧一个复制图标，点一下只复制这一句
- **文字输入 / 语音输入**：两种方式都支持，语音说完自动发送

## 功能

- **按住说话**：按住输入框约 0.2 秒开始识别，松手自动发送；录音中整个框变蓝、带语音波形动效
- **移出取消**：按住时把手指移出输入框，框变红显示「松开取消」，松手即取消本次输入
- **文字输入**：轻点输入框即可打字，Enter 发送、Shift+Enter 换行
- **历史会话**：按「今天 / 昨天 / 7 天内 / 30 天内 / 更早」分组，支持切换、删除、清空
- **云端历史**：启动时从 PostgreSQL 拉取会话并与本地合并，换设备/清缓存后也能恢复
- **本地持久化**：会话和主题存在 `localStorage`，刷新不丢；离线时自动回退本地
- **消息操作**：复制（成功后图标变对勾）、重新生成、赞 / 踩
- **停止生成**：回答过程中输入框里显示「正在回答… 停止」，点停止可中断
- **Markdown 渲染**：标题、列表、引用、行内代码、代码块（带复制按钮）、链接；不依赖第三方库
- **逐字渐显**：流式回答时每个字淡入 + 轻微模糊，同一批字错开形成波浪感；结束后再切回 Markdown
- **逐行复制**：每个段落、列表项、换行行右侧都有单独的复制图标，点一下只复制这一行
- **主题**：浅色 / 深色，可跟随系统
- **响应式**：手机优先，桌面端居中成一条 760px 阅读列
- **快捷键**：`Ctrl / Cmd + K` 新建对话，`Esc` 收起侧边栏 / 取消录音

## 语音输入

- 输入框空的时候只显示居中的「按住说话」，没有麦克风图标、没有发送按钮。
- **按住输入框**（约 0.2 秒）开始录音，松手后音频上传到后端 `/api/asr`，由本地
  **faster-whisper** 转成文字并直接发送；轻点则是正常打字。
- 录音时输入框整体变蓝，左侧有跳动的语音波形；识别中显示「正在识别…」。
- 把手指移出输入框，整体变红并提示「松开取消」，松手即取消，不发送。
- 桌面端录音中可按 `Esc` 取消。
- 不再使用浏览器自带的 `SpeechRecognition`（Chrome 在国内常因 Google 语音服务不可用而失败），
  改成「浏览器录音 → 后端 SenseVoice 转写」，不依赖境外服务，中文准确率和标点都更好。
- 需要后端正在运行；首次识别会加载 SenseVoice 模型（约 230MB），之后 7 秒语音约 2 秒，
  手机上加上传通常 2～3 秒出字；首次调用要等模型加载。
- 麦克风权限被拒、没有麦克风、后端未启动、音频为空等情况都有中文提示。

## 运行

先启动后端（桌面 `Py-Agent`）：

```powershell
cd C:\Users\huager\Desktop\Py-Agent
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

再启动前端：

```bash
cd C:\Users\huager\Desktop\Agent
npm install
npm run dev      # http://localhost:5173
npm run build    # 生产构建到 dist/
npm run preview  # 预览构建结果
```

后端地址在 `.env.local` 里：

```bash
VITE_API_BASE=http://127.0.0.1:8000
```

删掉这一行会回退到本地模拟引擎，离线也能演示；数据库同步也会自动停用。

## 数据库

配置了后端时：

- **启动恢复**：页面启动先读 localStorage 立即渲染，再请求 `/api/history`，按 `client_id` 与云端会话合并；云端独有、本地独有、两边都有（取消息更全/更新的一方）都会处理。
- **写入镜像**：回答完成 / 点赞 / 删除时异步同步到 PostgreSQL（Aiven），涉及 `conversations`、`messages`、`generations`。
- 读取或同步失败只会在控制台告警，自动回退本地，不影响使用。

实现见 [history.js](src/services/history.js) 和 [sync.js](src/services/sync.js)。

## 手机访问 / 内网穿透

cpolar 隧道指向本机 **5173**（Vite），前端和后端共用同一个域名：

```
https://36042afe.r79.cpolar.top/      -> Vite 前端
https://36042afe.r79.cpolar.top/api/* -> FastAPI（Vite 代理到 127.0.0.1:8000）
```

配置都在前端：

- [vite.config.js](vite.config.js)：`server.host`、`allowedHosts`（含 `.cpolar.top`）、`/api` 代理、`hmr: false`
- [.env.local](.env.local)：`VITE_API_BASE=.`（同源，手机和本机都走 `/api`）
- [index.html](index.html)：加了首屏加载占位，弱网下不会白屏

手机直接打开隧道地址即可；因为隧道是 **HTTPS**，麦克风权限和语音输入也能正常用。

注意：

- 后端必须同时运行在 `127.0.0.1:8000`，否则页面能开但聊天/语音会报错。
- 首次加载要拉很多 Vite 模块，可能 10 秒以上；刷新后通常 1～2 秒。
- 隧道访问下 HMR 已关闭（WebSocket 会反复重连），改代码后手动刷新。
- cpolar 换了子域名也不用改配置，`.cpolar.top` 已放行；如果它换了**端口**，需要把 `allowedHosts` 改成对应的新域名。

## 目录结构

```
src/
├── App.vue                  # 页面骨架：会话流、滚动、发送/停止/重生成
├── config.js                # 应用名、欢迎语、存储 key
├── style.css                # 设计令牌（浅/深色）、Markdown 正文样式
├── components/
│   ├── AppLogo.vue          # 品牌图标
│   ├── AppIcon.vue          # 统一的 SVG 图标集
│   ├── ChatHeader.vue       # 顶栏
│   ├── ChatSidebar.vue      # 历史会话抽屉
│   ├── WelcomeView.vue      # 默认界面：文本助手介绍
│   ├── TextAssistantArt.vue # 欢迎页配图（纸笔 + 星光）
│   ├── MessageItem.vue      # 单条消息（气泡 / 正文 / 操作）
│   └── VoiceComposer.vue    # 输入框（按住说话 / 打字）+ 蓝色/红色录音态
├── stores/chat.js           # 会话状态 + localStorage 持久化
├── services/
│   ├── agent.js             # 入口：按 VITE_API_BASE 选择后端或本地
│   ├── agent.remote.js      # 后端 SSE 流式对话
│   ├── agent.mock.js        # 本地模拟引擎（离线演示）
│   └── sync.js              # 会话镜像到 PostgreSQL
└── utils/
    ├── markdown.js          # 极简 Markdown 渲染（先转义，防 XSS）
    └── format.js            # 时间分组
```

## 对接后端

前端只认 `streamChat({ messages, signal })` 这个接口，事件格式：

```js
{ type: 'status', text }       // 例如「正在联网检索…」
{ type: 'content', text }      // 正文分片
{ type: 'error', message }     // 错误
{ type: 'end', cancelled }     // 结束
```

后端实现见 `Py-Agent/app/api/routes.py` 与 `Py-Agent/docs/FRONTEND_INTEGRATION.md`。

> ⚠️ 不要在前端写 API Key；Key 放在后端 `.env` 里。

## 说明

- 配置了后端时，回复来自 Py-Agent 的 LangGraph 智能体；未配置时来自 `agent.mock.js` 的本地素材。
- 语音识别由后端 SenseVoice 完成（浏览器只负责录音），识别质量与麦克风、环境有关。
- 启动时会请求 `/api/history` 合并 PostgreSQL 历史；`localStorage` 是本地缓存，后端不可用时自动回退。
