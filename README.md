# 🧊 冰箱使用指南 · Fridge Lab

一个卡通 3D 冰箱互动网页，用轻松的方式学习食材保鲜小技巧。你可以在 3D 冰箱里自由探索、查看食材图鉴、挑战找茬关卡，也可以把自己的保鲜心得写成“共享便签”发布出来。

---

## ✨ 功能特性

- **卡通 3D 冰箱**：交互式 3D 场景，可以开门、旋转视角、拖拽食材
- **食材图鉴**：浏览内置食材信息，了解不同食材的保鲜方式
- **找茬挑战**：基于冰箱场景的找茬关卡，附带分数与排名
- **保鲜便签（共享）**：发布自己的保鲜技巧，支持署名、点赞与删除
- **本地用户**：无需密码，适合家庭共用设备，可在同一浏览器内切换用户
- **声音与个性化**：音量调节、静音开关、个人偏好保存
- **数据分层**：本地存档（放置、找茬进度、收藏等）与服务器数据（公开便签、点赞）分离

---

## 🛠 技术栈

| 层 | 技术 |
| :--- | :--- |
| 前端 | React（TSX）+ TypeScript + 3D 渲染 |
| 后端 | Node.js（`server.mjs`，原生 HTTP 服务） |
| 构建 | npm / Vite（`npm run build` 产出 `dist/`） |
| 数据 | 文件持久化（`data/tips.json`），无需数据库 |
| 部署 | Node.js 进程 + Nginx 反向代理 + Cloudflare 代理 |

> 从仓库的 `src/` 目录可以看到 `Challenge.tsx`、`FoodCatalog.tsx`、`FoodViewer.tsx`、`Levels.tsx`、`Pantry.tsx` 等组件，前端以 React + TSX 组织。

---

## 🚀 快速开始

### 环境要求

- **Node.js 22 或 24**（部署包无需 `npm install` 即可启动）
- 源码开发需要 Node.js + npm

### 直接运行部署包

```bash
# 解压部署包后，进入包含 server.mjs 和 dist 的目录
node server.mjs
```

打开 `http://127.0.0.1:3000/` 即可访问。

### 源码开发

```bash
npm install
npm run dev
```

开发环境使用独立的 `dev-data` 目录，不会污染正式数据。

### 正式构建

```bash
npm run build
npm start
```

`npm run build` 生成 `dist/`，`npm start` 启动 `server.mjs` 提供静态文件与 `/api/` 接口。

---

## 🐳 部署指南（Docker / Nginx / Cloudflare）

### 1. Nginx 反向代理

生产环境建议用 Nginx 把整个站点（含 `/api/`）转发到 Node 服务，并**传递 `X-Forwarded-Proto`**、**禁止缓存 `/api/`**、**保留 `X-Fridge` 和 `X-Fridge-Profile` 请求头**（用于用户身份管理）。

以下配置适配 **Cloudflare Flexible 模式**（源站只监听 HTTP 80）：

```nginx
# /etc/nginx/sites-available/fridge-lab

server {
    listen 80;
    listen [::]:80;
    server_name lazydaily.de5.net 43.159.147.27;

    client_max_body_size 4k;

    access_log /var/log/nginx/fridge-lab-access.log;
    error_log /var/log/nginx/fridge-lab-error.log;

    # Cloudflare 真实 IP
    include /etc/nginx/cloudflare-ips.conf;
    real_ip_header CF-Connecting-IP;

    location / {
        proxy_pass http://127.0.0.1:9010;

        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # 保留用户身份头
        proxy_set_header X-Fridge $http_x_fridge;
        proxy_set_header X-Fridge-Profile $http_x_fridge_profile;

        # 禁止缓存 API
        proxy_no_cache 1;
        proxy_cache_bypass 1;

        proxy_connect_timeout 10s;
        proxy_read_timeout 30s;
    }
}
```

`/etc/nginx/cloudflare-ips.conf` 只放 `set_real_ip_from` 列表，**不要**再写 `real_ip_header`，避免和站点配置重复：

```nginx
# Cloudflare IPv4
set_real_ip_from 173.245.48.0/20;
set_real_ip_from 103.21.244.0/22;
# ... 其余 IP 段见 https://www.cloudflare.com/ips/

# Cloudflare IPv6
set_real_ip_from 2400:cb00::/32;
set_real_ip_from 2606:4700::/32;
# ...
```

启用站点并重载：

```bash
sudo ln -s /etc/nginx/sites-available/fridge-lab /etc/nginx/sites-enabled/fridge-lab
sudo nginx -t
sudo systemctl reload nginx
```

### 2. Cloudflare 配置

如果域名通过 Cloudflare 代理，且源站只有 HTTP 80：

| 设置项 | 值 | 说明 |
| :--- | :--- | :--- |
| DNS 记录 | **已代理（橙色云朵）** | 灰云（仅 DNS）不会提供 Universal SSL |
| SSL/TLS 模式 | **Flexible** | Cloudflare ↔ 源站走 HTTP 80 |
| Always Use HTTPS | **关闭** | 否则 HTTPS 不可用时会强制跳转导致打不开 |
| Universal SSL 证书 | 状态 **Active** | 新域名可能需要等待签发 |

> 如果希望全链路加密，可在源站配置证书（如 Cloudflare Origin Certificate），将 Nginx 改为监听 443，Cloudflare 模式切换为 **Full (Strict)**。

### 3. 进程管理

用 `systemd`、`pm2` 或 Docker 保持 `node server.mjs` 常驻。小型单实例站点即可满足需求，每个数据目录只运行一个进程。

### 4. Docker（可选）

```bash
docker run -d \
  --name fridge-lab \
  -p 127.0.0.1:9010:3000 \
  -e DATA_DIR=/srv/fridge-data \
  -v fridge-data:/srv/fridge-data \
  --restart unless-stopped \
  your-image:tag
```

挂载持久卷到 `DATA_DIR`，升级时保留数据目录。

---

## ⚙️ 环境变量

| 变量 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `HOST` | `127.0.0.1` | 监听地址，容器内可设为 `0.0.0.0` |
| `PORT` | `3000` | 监听端口 |
| `DATA_DIR` | `server.mjs` 同级 `data/` | 可写持久化目录，存放 `tips.json` 等 |

示例：

```bash
DATA_DIR=/srv/fridge-data PORT=3000 node server.mjs
```



---

## 💾 数据保存范围

| 位置 | 保存内容 |
| :--- | :--- |
| 浏览器本地 | 用户列表、最近选择的用户、放置/找茬存档、星级、收藏、音量、静音、旧版私人便签 |
| 服务器（`DATA_DIR`） | 公开技巧、公开署名、发布顺序、匿名发布者摘要、点赞记录 |
| 当前页面 | 镜头、开门状态、随机食材、筛选、未提交的表单、当轮分数 |

本地用户没有密码，适合家庭共用设备；清除浏览器数据可能丢失本地存档和管理已发布内容的能力，**已公开的内容会继续保留在服务器上**。

---

## 📝 保鲜便签发布限制

- 每个发布者最多保留 **10 条**公开技巧
- 全站合计最多 **1,000 条**
- 署名最多 **16 字**，正文最多 **100 字**
- 删除会释放名额，达到上限时不自动清理旧便签
- 公开内容立即生效，**未配置人工审核**；公网开放前请安排内容管理并在反向代理层限流

---

## 🔐 安全与运维提示

- **不要**将 `DATA_DIR` 对外提供静态下载
- 反向代理需保留 `X-Fridge` 和 `X-Fridge-Profile` 请求头，否则用户身份管理会失效
- 后端按直接连接地址限流；经过代理后多个用户可能共享限流额度，建议在 Nginx 层补充限流
- 升级时**同时更新 `server.mjs` 和 `dist/`**，重启 Node 服务，保留原数据目录

---

## 📁 目录结构

```text
fridge-lab/
├── src/                    # 前端源码（React + TSX）
│   ├── Challenge.tsx       # 找茬挑战
│   ├── FoodCatalog.tsx     # 食材图鉴
│   ├── FoodViewer.tsx      # 食材查看
│   ├── Levels.tsx          # 关卡选择
│   ├── Pantry.tsx          # 冰箱/储物
│   ├── Personality.tsx     # 个性化
│   ├── Prediction.tsx      # 预测
│   ├── ProfilePicker.tsx   # 用户切换
│   ├── SpotPanel.tsx       # 找茬面板
│   └── textures/           # 3D 纹理资源
├── tests/                  # 测试
├── server.mjs              # Node.js 后端（静态文件 + /api/）
├── index.html              # 入口 HTML
├── dist/                   # 构建产物
├── DEPLOY.md               # 部署说明
├── package.json
└── README.md
```

---

## 📄 许可

MIT

---

**一句话：一个用 React + 3D 做的“冰箱使用指南”，既可以本地 `node server.mjs` 直接跑，也可以通过 Nginx + Cloudflare 暴露到公网，数据落地到 `DATA_DIR`，适合小型单实例、家庭或小范围分享使用。**
