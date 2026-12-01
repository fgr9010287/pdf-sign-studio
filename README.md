# 墨签 InkSign (`pdf-sign-studio`)

纯浏览器本地运行的 **PDF 与图片** 亲手签署工具（零后端、零打包构建、严格 `Content-Security-Policy` 断网级隐私隔离）。

## 核心特性

- **严格限定输入类型**：仅接收 `PDF (.pdf)` 与主流图片（`PNG` / `JPG` / `WebP` / `HEIC` / `BMP` / `GIF` / `TIFF`），若拖入 `.doc/.docx` 等办公文档会明确提示先另存为 PDF。
- **全字段真手写 + 横向平移续写**（`src/ink-engine.js` + `src/app.js`）：**签名、日期（含拆分式 `____年__月__日`）、文字与长串证件号码**均默认支持亲手手写（中性笔 / 钢笔 / 毛笔 / 马克笔 + 碳黑 / 签字蓝 / 印泥红）；写 18 位长串号码或长文字时，写满一屏点击 **「继续向右写 →」** 即可平移纸面顺畅接续书写，并在 PDF 上按自然行高自动等高对齐；任意日期或文字框也可随时一键切换为键盘打字。
- **纸面签名拍照抠图**（`src/photo-matting.js`）：使用二维积分图（Summed-Area Table）计算局部纸面自适应亮度，自动消除手机拍照阴影并提取透明笔迹遮罩。
- **双轨版面智能识别**：
  - **文字层识别**（`src/field-detector.js`）：自动定位签名栏、区分甲/乙方、拆分填充中文 `____年__月__日` 空位，并为 `身份证号码：` / `联系电话：` 等空白栏生成一键 `+ 填…` 快捷锚点。
  - **图片/扫描件贴线**（`src/line-snap.js`）：无文字层时点击签名横线即可自动识别 ±5° 内的细横线并居中贴合。
- **无损矢量 PDF 导出**（`src/pdf-stamper.js`）：手写曲线直接升阶为 PDF 原生三次贝塞尔指令写入，放大任意倍不失真；原文件为图片时可导出原尺寸签好图片或另存为 PDF。
- **本机常用签名库**（`src/sig-vault.js`）：主动点击「存入本机常用」后保存在当前浏览器 `localStorage`，可随时调用或清除。

## 本地运行

由于浏览器原生 ES Modules 与 `pdf.js` Worker 安全策略限制，请通过任意本地静态 HTTP 服务打开（不要直接双击 `file://`）：

```bash
cd /Users/jiangtch/pdf-sign-studio
npm run dev
# 浏览器访问 http://localhost:8788
```

如修改了前端文件并希望更新离线缓存清单：

```bash
npm run build:sw
```

## 静态部署

直接将整个目录推送至 **Cloudflare Pages**、**GitHub Pages**、**Vercel** 或 **Nginx** 静态目录即可，无需任何构建命令（Build Command 留空，Output Directory 填 `/`）。
