# 要不要离职 · 工作量化打分器

一个纯前端、可静态部署的工作去留评估工具。用户先在产品首页了解评分方式，再设置 9 个维度的重要性与顺序，按最近半年的真实情况填写输入项；系统根据集中配置的规则自动换算 0–10 分、生成中文理由、计算加权总分，并输出低分诊断、一票否决风险和只包含本人结果摘要的分享图片。

所有计算与图片生成都在浏览器本地完成，不上传、不追踪，也不需要后端。

线上地址：<https://beyonli.github.io/leave-or-stay-scorecard/>

同名微信小程序接入工程位于 [`miniprogram/`](miniprogram/README.md)。

## 技术栈

- Vite 7
- React 19
- TypeScript 5
- 原生 CSS
- Vitest（仅用于开发和测试）

项目不依赖图表库、拖拽库、外部字体或外部图片。

## 本地运行

要求 Node.js 20.19+ 或 22.12+。

```bash
npm install
npm run dev
```

浏览器打开终端中显示的本地地址即可。

常用命令：

```bash
npm run dev        # 启动开发服务器
npm run typecheck  # TypeScript 类型检查
npm run test       # 运行 Vitest 单元测试
npm run build      # 生成可部署的 dist/
npm run preview    # 本地预览生产构建
```

本仓库同时包含 `pnpm-lock.yaml` 与 `pnpm-workspace.yaml`，也可以使用 `pnpm install`、`pnpm run dev` 等命令。`pnpm-workspace.yaml` 仅用于批准 esbuild 的标准安装脚本。

## 项目结构

```text
.
├─ index.html
├─ package.json
├─ vite.config.ts
├─ tsconfig.json
├─ src
│  ├─ App.tsx
│  ├─ main.tsx
│  ├─ questions.ts
│  ├─ scoring.ts
│  ├─ share.ts
│  ├─ routing.ts
│  ├─ styles.css
│  ├─ scoring.test.ts
│  ├─ share.test.ts
│  ├─ routing.test.ts
│  └─ components
│     ├─ Brand.tsx
│     ├─ FlowHeader.tsx
│     ├─ HomePage.tsx
│     ├─ ImportanceStep.tsx
│     ├─ QuestionsStep.tsx
│     ├─ ResultStep.tsx
│     └─ ShareDialog.tsx
├─ miniprogram
│  ├─ project.config.json
│  ├─ app.json
│  ├─ config.ts
│  ├─ pages/home/*
│  ├─ pages/webview/*
│  └─ README.md
└─ README.md
```

## 评分与数据说明

- `src/questions.ts` 集中定义 9 个维度、全部输入项、选项、取值范围、默认权重与状态类型。
- `src/scoring.ts` 集中保存全部计分表、加减分、clamp、归一化、总分和诊断规则，组件内不写死计分逻辑。
- 总分公式为 `Σ(score_i / 10 × weight_i) / Σweight_i × 100`。总分保留 1 位小数后再判定档位。
- 归一化权重按 0.1% 精度使用最大余数法分配，保证页面显示合计为 100.0%。
- 低分诊断取“得分 ≤ 4 的维度”与“非零权重中加权贡献最低的 3 个维度”的并集，并按用户拖拽后的顺序排列。
- 一票否决只用于置顶风险提示，不修改加权总分与判定档位。

完整修改指南：

- 新增或调整输入项：编辑 `src/questions.ts` 的 `DIMENSION_METAS` 和对应 `Answer` 类型。
- 调整计分规则：编辑 `src/scoring.ts` 的 `SCORING_RULES` 与对应 `scoreXxx` 函数。
- 调整等级文案或默认权重：编辑 `IMPORTANCE_OPTIONS`、`INITIAL_WEIGHTS`。
- 调整四档结论或配色：编辑 `TIER_META`。

## 隐私与分享

- 当前填写状态保存在浏览器 `localStorage` 的 `leave-or-stay-scorecard:v1:state` 键中。
- 根地址始终先展示独立产品首页，流程使用无需服务端重写的 Hash 路由：`#/weights`、`#/questions`、`#/result`。
- 结果页只提供“生成分享图片”，不再生成或接受可还原答卷的结果链接；旧 `?d=...` 地址不会展示任何人的答卷。
- 分享卡片直接在 Canvas 2D 中绘制为 1080 × 1440 PNG，严格使用当前用户的权重、答案、总分、结论、低分诊断与一票否决，不请求远程图片。
- 图片包含官网地址与小程序入口二维码；二维码由 `qrcode` 在浏览器本地生成并绘制。配置微信官方 URL Link 后，微信扫码会直接打开“要不要离职”小程序；尚未配置时回退到官网首页。
- 图片弹窗打开后自动生成 PNG data URL 预览。
- 在微信内生成卡片后会显示“长按图片保存”；其他浏览器提供“下载 PNG”，支持 Web Share Level 2 的移动端还会显示“系统分享图片”。

### 配置二维码与官网地址

构建前可设置：

- `VITE_PUBLIC_SITE_URL`：分享卡片底部显示的官网地址。
- `VITE_MINIPROGRAM_URL_LINK`：微信官方 URL Link（通常为 `https://wxaurl.cn/...`）。配置后，二维码会编码该链接，微信扫码直接打开“要不要离职”小程序；未配置时二维码回退到官网。

例如：

```bash
# macOS / Linux
VITE_PUBLIC_SITE_URL="https://leave.example.com/" \
VITE_MINIPROGRAM_URL_LINK="https://wxaurl.cn/xxxxxxxx" \
npm run build

# Windows PowerShell
$env:VITE_PUBLIC_SITE_URL="https://leave.example.com/"
$env:VITE_MINIPROGRAM_URL_LINK="https://wxaurl.cn/xxxxxxxx"
npm run build
```

小程序发布后，可运行脚本直接生成 URL Link 并写入 `.env.production`：

```powershell
$env:WECHAT_APP_ID="你的小程序 AppID"
$env:WECHAT_APP_SECRET="你的小程序 AppSecret"
npm run miniprogram:link
```

脚本只把 `VITE_MINIPROGRAM_URL_LINK` 写入 `.env.production`，不会保存 AppSecret。随后重新构建并部署即可。

```dotenv
VITE_PUBLIC_SITE_URL=https://leave.example.com/
VITE_MINIPROGRAM_URL_LINK=https://wxaurl.cn/xxxxxxxx
```

`VITE_PUBLIC_SITE_URL` 未配置时，HTTP(S) 部署会自动使用当前域名与部署路径；纯静态离线构建默认回退到 `https://beyonli.github.io/leave-or-stay-scorecard/`。

微信 URL Link 只能通过已发布的小程序与官方接口生成；个人主体、未发布小程序或未开通对应能力时可能无法生成，以微信公众平台规则为准。

## 部署

`vite.config.ts` 已设置 `base: "./"`，构建产物使用相对路径，可部署到域名根目录或子路径。本项目没有前端路由，不需要额外的 URL 重写规则。

### Vercel

1. 把项目推送到 GitHub / GitLab。
2. 在 Vercel 选择 **Add New → Project** 并导入仓库。
3. Framework Preset 选择 **Vite**。
4. Build Command 使用 `npm run build`，Output Directory 使用 `dist`。
5. 如需自定义二维码与卡片官网地址，在 Project Settings → Environment Variables 添加 `VITE_PUBLIC_SITE_URL`。
6. 点击 Deploy。之后每次推送都会自动重新构建。

也可以使用 Vercel CLI：在项目目录执行 `npx vercel`，首次部署按提示选择默认 Vite 配置即可。

### Netlify

**Git 集成：**

1. 推送仓库并在 Netlify 选择 **Add new site → Import an existing project**。
2. Build command 填 `npm run build`。
3. Publish directory 填 `dist`。
4. 可选：在 Site configuration → Environment variables 添加 `VITE_PUBLIC_SITE_URL`。
5. 点击 Deploy。

**手动拖拽：**

```bash
npm install
npm run build
```

将生成的整个 `dist` 文件夹拖到 Netlify Drop 即可。

### GitHub Pages

1. 在 GitHub 新建仓库并推送本项目。
2. 在仓库 **Settings → Pages → Build and deployment** 中，把 Source 设为 **GitHub Actions**。
3. 新建 `.github/workflows/deploy.yml`：

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with:
          version: 11.25.0
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm run typecheck
      - run: pnpm run test
      - run: pnpm run build
        env:
          VITE_PUBLIC_SITE_URL: ${{ vars.VITE_PUBLIC_SITE_URL }}
          VITE_MINIPROGRAM_URL_LINK: ${{ vars.VITE_MINIPROGRAM_URL_LINK }}
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist
      - uses: actions/configure-pages@v5

  deploy:
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    needs: build
    steps:
      - name: Deploy
        id: deployment
        uses: actions/deploy-pages@v4
```

4. 在仓库 **Settings → Secrets and variables → Actions → Variables** 可添加 `VITE_PUBLIC_SITE_URL` 与 `VITE_MINIPROGRAM_URL_LINK`。
5. 推送到 `main` 后等待 Actions 完成，站点会发布在 `https://<用户名>.github.io/<仓库名>/`。相对 `base` 已适配项目子路径。

如果不使用 Actions，也可以本地运行 `npm run build`，再借助 `gh-pages` 等工具把 `dist` 发布到 `gh-pages` 分支；此时不要把 `node_modules` 或源码目录当作发布目录。

## 测试与验收

`npm run test` 当前覆盖 29 个单元测试：

- 四类城市的薪资档位边界与全部薪资加减分
- 通勤、工时、成长、情绪、领导、稳定性、地点自由度与家庭经济规则
- clamp、成长与情绪归一化、理由中的具体输入与短板
- 最大余数权重、加权总分、改变权重导致总分变化、零权重状态
- 39.9 / 40.0、59.9 / 60.0、79.9 / 80.0 等阈值
- 低分诊断并集、拖拽顺序、零权重维度与一票否决优先级
- 本地存储载荷往返与非法数据拒绝
- Hash 路由、未知路由回退、续评位置判断、PNG data URL 转换与默认官网地址

提交或部署前建议依次运行：

```bash
npm run typecheck
npm run test
npm run build
```

浏览器侧验收清单：

- 鼠标与触摸拖动排序、键盘上下键和上下移动按钮均可用
- 根地址先展示 8 个区块的独立产品首页，Hash 路由支持刷新与浏览器返回
- 修改重要性后归一化百分比与总分同步变化
- 修改任一维度输入后，该维度得分、中文理由和总结果实时变化
- 勾选一票否决后结果顶部立即显示红色警告，总分不变
- 刷新页面后本地数据恢复；旧 `?d=...` 地址不会还原或展示任何人的答卷
- 生成卡片尺寸为 1080 × 1440，自动预览并使用 PNG data URL，可下载 PNG
- 图片使用当前用户的权重、答案、总分和诊断，并包含官网地址与入口二维码；不同答案生成不同图片
- 配置 `VITE_MINIPROGRAM_URL_LINK` 后二维码指向微信小程序 URL Link，未配置时回退官网
- 390px 与 320px 手机宽度无横向溢出，手机结果页首屏可见分享入口，微信内显示长按保存提示
