# 📍 位置共享 - 微信小程序

一个基于微信小程序的实时位置共享应用。用户可以通过创建房间或加入房间，与好友在地图上实时查看对方位置。

## 功能特性

- 🗺️ **实时位置共享** - 在地图上实时显示双方位置
- 🏠 **房间机制** - 创建房间或输入房间号加入
- 📏 **距离计算** - 自动计算并显示与对方的距离
- 🔗 **房间连线** - 地图上绘制连线直观展示相对位置
- 💚 **在线状态** - 实时显示对方在线/离线状态
- 📤 **分享功能** - 通过微信分享房间号
- 🔄 **断线重连** - 网络波动时自动重新连接
- ⚡ **高精度定位** - 支持微信高精度定位模式

## 项目结构

```
wechat-location-share/
├── miniprogram/           # 微信小程序前端
│   ├── app.js             # 应用入口
│   ├── app.json           # 应用配置
│   ├── app.wxss           # 全局样式
│   ├── sitemap.json
│   ├── pages/
│   │   ├── login/         # 登录/创建/加入房间页面
│   │   ├── index/         # 地图主页面（核心功能）
│   │   └── share/         # 共享状态页面
│   └── utils/
│       ├── websocket.js   # WebSocket 连接管理
│       └── util.js        # 工具函数
├── server/                # Node.js 后端
│   ├── index.js           # WebSocket 服务器
│   └── package.json
├── project.config.json    # 小程序项目配置
└── README.md
```

## 快速开始

### 1. 启动后端服务器

```bash
cd server
npm install
npm start
```

服务器默认运行在 `http://localhost:3000`，WebSocket 地址为 `ws://localhost:3000`。

### 2. 配置小程序

1. 打开 **微信开发者工具**
2. 导入项目，选择 `miniprogram` 目录
3. 在 `project.config.json` 中填入你的小程序 AppID
4. 修改 `miniprogram/utils/websocket.js` 中的 `WS_URL` 为你的服务器地址
   - 本地开发：`ws://localhost:3000`
   - 部署到服务器：`ws://你的服务器IP或域名:3000`
5. （可选）在腾讯地图开放平台申请 Key，替换 `index.js` 中的 `YOUR_TENCENT_MAP_KEY`

### 3. 运行

1. 在微信开发者工具中点击编译
2. 点击"创建共享房间"获取房间号
3. 将房间号分享给好友
4. 好友输入房间号即可加入并开始共享位置

## 技术栈

- **前端**: 微信小程序 (WXML + WXSS + JavaScript)
- **地图**: 微信小程序原生 Map 组件
- **实时通信**: WebSocket
- **后端**: Node.js + ws 库

## 部署说明

### 生产环境部署

1. **服务器部署**:
   ```bash
   cd server
   npm install --production
   nohup node index.js &
   ```

2. **配置域名/SSL**: WebSocket 需要 wss:// 协议，建议配置 Nginx 反向代理 + SSL 证书

3. **小程序端设置**:
   - 微信小程序后台配置服务器域名（`socket 合法域名`）
   - 开启 `位置接口` 权限
   - 更新 `WS_URL` 为 wss:// 地址

## 注意事项

- 需要用户在微信中授权位置权限
- 实时定位会消耗较多电量，建议在需要时使用
- 小程序后台运行时位置更新可能受限
- 高德/腾讯地图数据仅供 gcj02 坐标系使用
