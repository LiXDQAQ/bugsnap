# BugSnap — 从 0 到第一笔美元实操上线手册

这个项目是一套 **0 服务器成本、100% 本地运行** 的海外变现产品。按下面 5 步直接上线收钱。

---

## 第 1 步：5 分钟本地跑起来（现在就能试）
1. 打开 Chrome，地址栏输入 `chrome://extensions/`。
2. 右上角打开 **开发者模式（Developer mode）**。
3. 点击 **加载已解压的扩展程序（Load unpacked）**，选择本项目的 `extension/` 文件夹。
4. 随便打开一个网页（非 `chrome://` 页面），点右上角 BugSnap 图标：
   - 点击 **Start Live Error Recorder**（可在控制台里手动输入 `console.error("test bug")` 或触发一个 404 请求）。
   - 点击 **Capture Bug Snapshot**，会自动打开标注编辑器。
   - 点击顶部 `FREE` 徽章，输入测试激活码 `BUGSNAP-PRO-DEMO-2026` 体验全部 Pro 功能（Markdown 导出 + 单文件交互 HTML Bug 报告）。

---

## 第 2 步：配置海外收款（Lemon Squeezy，个人可用）
为什么选 **Lemon Squeezy**（或备选 **Creem** / **Gumroad**）：它是 MoR（Merchant of Record），自动代收全球增值税（VAT），自带 **License Key 自动生成与校验 API**，且支持国内个人通过 Payoneer / 银行卡提现。

1. 注册 [Lemon Squeezy](https://www.lemonsqueezy.com/) 并创建 Store。
2. 新建一个 Product：
   - 名称：`BugSnap Pro (Lifetime)`
   - 价格：一次性付费 `$19`（上线首周可先设 `$9` 早鸟价跑转化）
   - **关键**：勾选 **Generate license keys**（Activation limit 设为 `3` 或 `5` 台设备）。
3. 拿到商品的 Checkout Link（形如 `https://yourstore.lemonsqueezy.com/buy/xxxx`）和 `store_id`。
4. 修改以下两处配置：
   - `extension/src/config.js`：填入 `CHECKOUT_URL`、`EXPECTED_STORE_ID`，并将 `ALLOW_DEMO_KEY` 改为 `false`。
   - `landing/index.html`：把买断按钮里的链接替换为你的 Checkout Link。

---

## 第 3 步：免费部署落地页 + 隐私政策（Chrome 商店审核必需）
1. 把 `landing/` 文件夹直接拖到 **Cloudflare Pages** 或 **Vercel** 免费部署（0 成本，自带 HTTPS）。
2. 记下你的隐私政策地址：`https://你的域名/privacy.html`（上架 Chrome 商店时必须填写）。

---

## 第 4 步：打包并上架 Chrome Web Store（仅需一次性 $5 注册费）
1. 在项目根目录运行打包命令，生成上传用的 zip：
   ```bash
   cd extension && zip -r ../bugsnap-v1.0.0.zip . -x "*.DS_Store"
   ```
2. 注册 [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole)（一次性 $5）。
3. 上传 `bugsnap-v1.0.0.zip`，填好商店信息（已做 ASO 关键词优化）：
   - **Title**：`BugSnap — Visual QA Screenshot & Bug Report Tool`
   - **Summary**：`Capture annotated screenshots, console errors, failed network requests & browser info in 1 click. Export to GitHub, Linear, Jira or HTML.`
   - **Category**：Developer Tools
   - **权限说明（审核必填）**：
     - `activeTab` & `scripting`：Only used when the user explicitly clicks capture or starts live error recording on the current tab to collect visible screenshots and local console/network errors.
     - `storage`：Stores the latest captured snapshot locally for the editor and caches the optional Pro license activation state.
     - `host_permissions (api.lemonsqueezy.com)`：Only used to verify optional Pro license keys with Lemon Squeezy.
   - **截图素材**：截 3～5 张 `1280x800` 的编辑器标注图 + 导出的 HTML Bug 报告图上传（高转化关键！）。

---

## 第 5 步：冷启动拿第一批付费用户（直接复制发帖）
不要等自然流量，上线当天就去开发者聚集地发帖（重点打**“替代 $39/月 Marker.io、100% 本地隐私、买断制 $19”**）：

### 1. Reddit（`r/webdev`、`r/SideProject`、`r/SaaS`、`r/freelance`）
> **Title**: I got tired of paying $39/mo for bug reporting tools, so I built a 100% local Chrome extension that exports annotated screenshots + console/network logs to GitHub/Linear/HTML
>
> **Body**:
> Hey devs — as a solo dev/freelancer, tools like Marker.io ($39/mo) or Jam team plans felt way too heavy (and I didn't love uploading client staging screenshots to third-party clouds).
>
> So I built **BugSnap**:
> - 1-click screenshot + annotation (arrows, boxes, text, pixelate blur for sensitive info)
> - Lightweight live recorder for console errors & failed 4xx/5xx fetch/XHR calls
> - 1-click copy as formatted Markdown (GitHub Issues / Linear / Jira)
> - Export a single self-contained `.html` bug report you can drop in Slack or email
> - 100% local in Chrome, zero backend, no account needed.
>
> Core screenshot & annotation is free forever; Pro diagnostics/export is a one-time $19 lifetime license (no subscriptions). Would love feedback from anyone doing daily QA!

### 2. Hacker News (`Show HN`)
> **Title**: `Show HN: BugSnap – Local-first Chrome extension for annotated bug reports + logs`

### 3. Product Hunt
- 准备一张 30 秒 GIF 演示：**触发页面报错 → 点截图画箭头打码 → 一键复制 Markdown 贴进 GitHub Issue**。
- 首日放一个 `PH50` 优惠码（$9 早鸟买断），最容易冲出第一波真实成交。
