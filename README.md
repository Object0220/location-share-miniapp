# 📍 位置共享 - 微信小程序（云开发版）

一个基于微信小程序的实时位置共享应用。用户通过创建/加入房间，与好友在地图上实时查看对方位置。

> ⚡ 基于微信云开发，**无需自备服务器**，WebSocket 由云数据库 Watch API 替代。

## 功能特性

- 🗺️ **实时位置共享** - 地图上实时显示双方位置
- 🏠 **房间机制** - 创建房间或输入房间号加入
- 📏 **距离计算** - 自动计算并显示与对方的距离
- 🔗 **房间连线** - 地图上绘制连线，直观展示相对位置
- 💚 **在线状态** - 实时显示对方在线/离线状态
- 📤 **分享功能** - 通过微信分享房间号
- ⚡ **高精度定位** - 支持微信高精度定位模式
- 🔄 **实时同步** - 基于云数据库 Watch API，无延迟同步

## 技术栈

- **前端**: 微信小程序（WXML + WXSS + JavaScript）
- **地图**: 微信小程序原生 Map 组件
- **云端**: 微信云开发（CloudBase）
  - 云数据库 - 存储房间和位置数据
  - 云函数 - 房间管理/位置更新
  - 数据库 Watch - 实时位置同步（替代 WebSocket）

## 快速开始

### 1. 创建云开发环境

1. 在微信开发者工具中打开本项目
2. 点击工具栏「云开发」按钮，开通云开发
3. 创建一个新的云开发环境（或使用已有环境）
4. 复制你的 **环境 ID**

### 2. 配置项目

1. 打开 `miniprogram/app.js`，将 `YOUR_CLOUD_ENV_ID` 替换为你的云开发环境 ID
2. 打开 `project.config.json`，将 `wxYOUR_APPID_HERE` 替换为你的小程序 AppID

### 3. 创建云数据库集合

在云开发控制台中创建以下两个集合：

| 集合名 | 说明 | 权限设置 |
|--------|------|----------|
| `rooms` | 房间信息（房间号、创建者、加入者、状态） | 仅创建者可读写 |
| `locations` | 用户位置数据 | 仅创建者可读写 |

> ⚠️ **安全规则建议**：
> - `rooms`: 设置索引 `{ roomId: 1 }`，用于按房间号查找
> - `locations`: 设置索引 `{ roomId: 1 }`，用于按房间号 Watch

### 4. 上传并部署云函数

在微信开发者工具中：

1. 右键点击 `cloudfunctions/createRoom` → 「上传并部署：云端安装依赖」
2. 依次对 `joinRoom`、`leaveRoom`、`upsertLocation` 执行同样操作
3. （或选中 `cloudfunctions` 目录右键 → 「上传所有云函数」）

### 5. 运行

1. 在微信开发者工具中点击编译
2. 点击「创建共享房间」获取房间号
3. 将房间号分享给好友
4. 好友输入房间号即可加入并开始共享位置

## 项目结构

```
location-share-miniapp/
├── cloudfunctions/          # 云函数
│   ├── createRoom/          # 创建房间
│   ├── joinRoom/            # 加入房间
│   ├── leaveRoom/           # 离开房间
│   └── upsertLocation/      # 更新位置
├── miniprogram/             # 微信小程序前端
│   ├── app.js               # 应用入口（初始化云开发）
│   ├── app.json             # 应用配置
│   ├── app.wxss             # 全局样式
│   ├── pages/
│   │   ├── login/           # 登录/创建/加入房间页面
│   │   ├── index/           # 地图主页面（核心功能）
│   │   └── share/           # 共享状态页面
│   └── utils/
│       ├── cloud.js         # 云函数调用封装
│       └── util.js          # 工具函数
└── project.config.json      # 小程序项目配置
```

## 云函数说明

| 云函数 | 功能 | 输入 | 输出 |
|--------|------|------|------|
| `createRoom` | 创建房间，生成6位房间号 | 无 | `{ roomId, openId }` |
| `joinRoom` | 根据房间号加入 | `{ roomId }` | `{ success, roomId, openId }` |
| `leaveRoom` | 标记离线，检查是否关闭房间 | `{ roomId }` | `{ success }` |
| `upsertLocation` | 更新自己的实时位置 | `{ roomId, lat, lng, accuracy }` | `{ code }` |

## 实时通信原理

本项目的实时位置同步不依赖 WebSocket，而是使用微信云数据库的 **Watch API**：

```
用户A更新位置 → upsertLocation云函数 → 云数据库locations集合更新
    ↓
用户B的Watch监听收到变更 → 自动更新地图
```

双方同时 Watch `locations` 集合中自己房间的数据，任一方的位置变更会实时推送到对端。

## 注意事项

- 需要用户在微信中授权位置权限
- 实时定位会消耗较多电量，建议在需要时使用
- 请在微信小程序后台配置位置接口权限
- 腾讯地图 Key 需自行申请并替换 `index.js` 中的 `YOUR_TENCENT_MAP_KEY`
- 云开发免费额度详见 [微信云开发官网](https://developers.weixin.qq.com/miniprogram/dev/wxcloud/billing/quota.html)
