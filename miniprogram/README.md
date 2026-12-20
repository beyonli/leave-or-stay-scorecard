# 要不要离职 · 微信小程序接入工程

本目录是名为“要不要离职”的原生微信小程序壳工程：首页为原生 WXML/WXSS 产品介绍，点击“开始评估”后通过 `web-view` 打开已部署的 HTTPS 网站，直接进入 `#/weights`。评分、结果和只含用户自身结果的分享图片都在网站中于本机完成；小程序不采集、不上传用户填写数据。

## 当前状态

- 工程可直接导入微信开发者工具预览。
- `project.config.json` 中默认使用 `touristappid`，仅用于游客模式预览，不能上传发布。
- 正式发布必须使用你自己的微信小程序 AppID，并在微信公众平台完成名称、类目、备案、业务域名和代码审核。
- “要不要离职”这个名称能否通过，取决于微信公众平台的名称可用性与审核规则，代码无法代替平台占名。

## 接入与发布步骤

1. 在微信公众平台注册小程序，主体和名称按实际资料填写，申请名称“要不要离职”。
2. 在“开发管理 → 开发设置”复制 AppID，替换 `miniprogram/project.config.json` 里的 `touristappid`。
3. 在“开发管理 → 开发设置 → 业务域名”添加：

   ```text
   https://beyonli.github.io
   ```

4. 微信会提供一个业务域名校验文件。把该文件原样放到网站仓库的 `public/` 目录，重新构建并推送到 `main`，确认可通过 `https://beyonli.github.io/leave-or-stay-scorecard/<校验文件名>` 访问。
5. 用微信开发者工具导入 `miniprogram/` 目录，检查首页与“开始评估”跳转。
6. 在开发者工具上传代码，到微信公众平台提交审核，审核通过后发布。

## 让分享图片二维码直接打开小程序

小程序发布后，在网站仓库根目录运行：

```powershell
$env:WECHAT_APP_ID="你的小程序 AppID"
$env:WECHAT_APP_SECRET="你的小程序 AppSecret"
pnpm run miniprogram:link
```

脚本会调用微信官方 `stable_token` 与 `generate_urllink` 接口，生成 `https://wxaurl.cn/...` 形式的 URL Link，并只把 `VITE_MINIPROGRAM_URL_LINK` 写入 `.env.production`，不会保存 AppSecret。重新运行 `pnpm run build` 并部署后，结果图片中的二维码被微信扫描时会直接打开“要不要离职”小程序；未配置该变量时二维码暂时回退到官网。

在 GitHub Actions 部署时，也可以把 URL Link 保存为仓库 Actions Variable：`VITE_MINIPROGRAM_URL_LINK`。

> 说明：`web-view` 组件能否使用以及是否适合当前主体/类目，以微信公众平台当期规则和审核结果为准。若账号不支持 `web-view`，需要把评分页面改写为原生小程序页面，而不能仅靠前端代码绕过平台限制。

## 可选：修改网站地址

如果以后更换域名，同时修改：

- `miniprogram/config.ts` 中的 `SITE_URL`
- 微信公众平台“业务域名”
- 网站构建环境变量 `VITE_PUBLIC_SITE_URL`
- 网站分享卡片二维码与底部官网文本
