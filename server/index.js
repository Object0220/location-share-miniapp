/**
 * 位置共享 - WebSocket 服务端
 *
 * 负责：
 *   1. 房间管理（创建/加入/离开）
 *   2. 实时转发位置信息
 *   3. 心跳检测与断线清理
 */

const { WebSocketServer } = require('ws');
const http = require('http');
const url = require('url');

const PORT = process.env.PORT || 3000;

// ============================================================
// 数据结构
// ============================================================

/** @type {Map<string, Set<{socket: WebSocket, userId: string, alive: boolean}>>} */
const rooms = new Map();

/** @type {Map<WebSocket, {roomId: string, userId: string, alive: boolean}>} */
const socketMap = new Map();

// ============================================================
// HTTP 健康检查
// ============================================================

const httpServer = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      status: 'ok',
      rooms: rooms.size,
      connections: socketMap.size,
      uptime: process.uptime()
    }));
    return;
  }

  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Location Share Server is running\n');
});

// ============================================================
// WebSocket 服务器
// ============================================================

const wss = new WebSocketServer({ server: httpServer });

wss.on('connection', (socket, req) => {
  // 从查询参数获取 roomId 和 userId
  const params = url.parse(req.url, true).query;
  const roomId = params.roomId;
  const userId = params.userId;

  if (!roomId || !userId) {
    socket.close(4000, '缺少 roomId 或 userId');
    return;
  }

  console.log(`[连接] ${userId} 加入房间 ${roomId}`);
  console.log(`[统计] 当前房间数: ${rooms.size}, 连接数: ${socketMap.size}`);

  // 加入房间
  joinRoom(socket, roomId, userId);

  // 处理消息
  socket.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      handleMessage(socket, roomId, userId, msg);
    } catch (e) {
      console.error(`[错误] 消息解析失败:`, e.message);
    }
  });

  // 断开连接
  socket.on('close', () => {
    console.log(`[断开] ${userId} 离开房间 ${roomId}`);
    leaveRoom(socket, roomId, userId);
  });

  // 错误处理
  socket.on('error', (err) => {
    console.error(`[错误] ${userId}:`, err.message);
    leaveRoom(socket, roomId, userId);
  });
});

// ============================================================
// 房间管理
// ============================================================

/**
 * 加入房间
 */
function joinRoom(socket, roomId, userId) {
  if (!rooms.has(roomId)) {
    rooms.set(roomId, new Map());
  }

  const room = rooms.get(roomId);
  const peerInfo = { socket, userId, alive: true };

  room.set(userId, peerInfo);
  socketMap.set(socket, { roomId, userId, alive: true });

  // 通知房间内其他用户（有人加入了）
  broadcastToRoom(roomId, userId, {
    type: 'peer_joined',
    data: { userId, roomId }
  });

  // 通知当前用户房间内已有其他用户
  if (room.size > 1) {
    socket.send(JSON.stringify({
      type: 'peer_connected',
      data: { roomId }
    }));
  }

  // 发送连接确认
  socket.send(JSON.stringify({
    type: 'connected',
    data: { roomId, userId }
  }));
}

/**
 * 离开房间
 */
function leaveRoom(socket, roomId, userId) {
  const room = rooms.get(roomId);
  if (room) {
    room.delete(userId);
    socketMap.delete(socket);

    // 通知房间内其他用户
    broadcastToRoom(roomId, userId, {
      type: 'peer_disconnected',
      data: { userId, roomId }
    });

    // 房间空了则清理
    if (room.size === 0) {
      rooms.delete(roomId);
      console.log(`[清理] 房间 ${roomId} 已空，删除`);
    }
  }
}

// ============================================================
// 消息处理
// ============================================================

function handleMessage(socket, roomId, userId, msg) {
  switch (msg.type) {
    case 'location':
      handleLocation(socket, roomId, userId, msg);
      break;

    case 'heartbeat':
      // 更新心跳状态
      const info = socketMap.get(socket);
      if (info) info.alive = true;
      socket.send(JSON.stringify({ type: 'heartbeat_ack' }));
      break;

    default:
      console.log(`[未知消息] ${userId}:`, msg.type);
  }
}

/**
 * 转发位置信息给房间内其他用户
 */
function handleLocation(socket, roomId, userId, msg) {
  const room = rooms.get(roomId);
  if (!room) return;

  const locationData = {
    type: 'location',
    data: {
      userId,
      roomId,
      latitude: msg.data.latitude,
      longitude: msg.data.longitude,
      accuracy: msg.data.accuracy || 0,
      timestamp: msg.data.timestamp || Date.now()
    }
  };

  // 转发给房间内除了自己以外的所有人
  for (const [peerId, peerInfo] of room) {
    if (peerId !== userId && peerInfo.socket.readyState === 1) {
      peerInfo.socket.send(JSON.stringify(locationData));
    }
  }
}

// ============================================================
// 辅助函数
// ============================================================

/**
 * 向房间内所有用户广播（排除指定的用户）
 */
function broadcastToRoom(roomId, excludeUserId, message) {
  const room = rooms.get(roomId);
  if (!room) return;

  const raw = JSON.stringify(message);
  for (const [userId, info] of room) {
    if (userId !== excludeUserId && info.socket.readyState === 1) {
      info.socket.send(raw);
    }
  }
}

// ============================================================
// 心跳检测 & 连接清理
// ============================================================

const HEARTBEAT_INTERVAL = 30000; // 30秒

const heartbeatTimer = setInterval(() => {
  for (const [socket, info] of socketMap) {
    if (info.alive === false) {
      // 上次心跳没有回复，关闭连接
      console.log(`[超时] ${info.userId} 心跳超时，断开连接`);
      socket.terminate();
      leaveRoom(socket, info.roomId, info.userId);
      continue;
    }

    // 标记为 false，等待客户端回应
    info.alive = false;
    socket.send(JSON.stringify({ type: 'ping' }));
  }
}, HEARTBEAT_INTERVAL);

wss.on('close', () => {
  clearInterval(heartbeatTimer);
});

// ============================================================
// 启动服务器
// ============================================================

httpServer.listen(PORT, () => {
  console.log('╔══════════════════════════════════╗');
  console.log('║    位置共享 WebSocket 服务器     ║');
  console.log('╠══════════════════════════════════╣');
  console.log(`║  HTTP:     http://localhost:${PORT}      ║`);
  console.log(`║  WebSocket: ws://localhost:${PORT}       ║`);
  console.log(`║  健康检查: http://localhost:${PORT}/health ║`);
  console.log('╚══════════════════════════════════╝');
});
