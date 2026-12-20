import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const appId = process.env.WECHAT_APP_ID?.trim();
const appSecret = process.env.WECHAT_APP_SECRET?.trim();
const envVersion = process.env.WECHAT_ENV_VERSION?.trim() || "release";
const pagePath = process.env.WECHAT_MINIPROGRAM_PATH?.trim() || "pages/home/home";
const writeEnv = process.argv.includes("--write-env");

if (!appId || !appSecret) {
  console.error("缺少 WECHAT_APP_ID 或 WECHAT_APP_SECRET。请先在当前终端设置这两个环境变量；脚本不会保存 AppSecret。");
  process.exit(1);
}

async function postJson(url, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  if (!response.ok) throw new Error(`微信 API HTTP ${response.status}`);
  const data = await response.json();
  if (data.errcode && data.errcode !== 0) {
    throw new Error(`微信 API 错误 ${data.errcode}: ${data.errmsg || "unknown"}`);
  }
  return data;
}

try {
  const tokenResult = await postJson("https://api.weixin.qq.com/cgi-bin/stable_token", {
    grant_type: "client_credential",
    appid: appId,
    secret: appSecret,
    force_refresh: false
  });
  if (!tokenResult.access_token) throw new Error("微信接口未返回 access_token");

  const linkResult = await postJson(
    `https://api.weixin.qq.com/wxa/generate_urllink?access_token=${encodeURIComponent(tokenResult.access_token)}`,
    {
      path: pagePath,
      query: "from=share_qr",
      expire_type: 0,
      env_version: envVersion
    }
  );
  if (!linkResult.url_link) throw new Error("微信接口未返回 url_link");

  console.log(`VITE_MINIPROGRAM_URL_LINK=${linkResult.url_link}`);
  if (writeEnv) {
    const envPath = path.resolve(".env.production");
    let content = "";
    try {
      content = await readFile(envPath, "utf8");
    } catch {
      content = "";
    }
    const lines = content
      .split(/\r?\n/)
      .filter((line) => line.trim() && !line.startsWith("VITE_MINIPROGRAM_URL_LINK="));
    lines.push(`VITE_MINIPROGRAM_URL_LINK=${linkResult.url_link}`);
    await writeFile(envPath, `${lines.join("\n")}\n`, "utf8");
    console.log("已写入 .env.production；重新构建并部署后，分享图片二维码将直接打开小程序。");
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  console.error("请确认小程序已发布、AppID/AppSecret 正确，并已开通生成 URL Link 的权限。");
  process.exit(1);
}
