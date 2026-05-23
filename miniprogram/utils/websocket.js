/**
 * WebSocket 连接管理
 * 负责与后端建立连接、发送/接收位置信息
 */

// 配置 - 部署时替换为实际服务器地址
const WS_URL = 'ws://localhost:3000';
const RECONNECT_INTERVAL = 3000; // 断线重连间隔
const HEARTBEAT_INTERVAL = 15000; // 心跳间隔

class WebSocketClient {
  constructor() {
    this.socketTask = null;
    this.roomId = null;
    this.userId = null;
    this.isConnected = false;
    this.messageHandlers = [];
    this.reconnectTimer = null;
    this.heartbeatTimer = null;
  }

  /**
   * 连接到 WebSocket 服务器
   * @param {string} roomId - 房间号
   * @param {string} userId - 用户ID
   */
  connect(roomId, userId) {
    this.roomId = roomId;
    this.userId = userId;

    if (this.socketTask) {
      this.close();
    }

    this.socketTask = wx.connectSocket({
      url: `${WS_URL}?roomId=${roomId}&userId=${userId}`,
      success: () => {
        console.log('WebSocket 连接请求已发送');
      },
      fail: (err) => {
        console.error('WebSocket 连接失败:', err);
        this._scheduleReconnect();
      }
    });

    this._initEvents();
  }

  /**
   * 初始化事件监听
   */
  _initEvents() {
    this.socketTask.onOpen(() => {
      console.log('WebSocket 已连接');
      this.isConnected = true;
      this._startHeartbeat();
      this._notifyHandlers({ type: 'connected' });
    });

    this.socketTask.onMessage((res) => {
      try {
        const data = JSON.parse(res.data);
        this._notifyHandlers(data);
      } catch (e) {
        console.error('消息解析失败:', e);
      }
    });

    this.socketTask.onClose(() => {
      console.log('WebSocket 已关闭');
      this.isConnected = false;
      this._stopHeartbeat();
      this._scheduleReconnect();
    });

    this.socketTask.onError((err) => {
      console.error('WebSocket 错误:', err);
      this._notifyHandlers({ type: 'error', data: err });
    });
  }

  /**
   * 发送位置信息
   * @param {number} latitude
   * @param {number} longitude
   * @param {number} accuracy
   */
  sendLocation(latitude, longitude, accuracy = 0) {
    if (!this.isConnected) return;

    const message = {
      type: 'location',
      data: {
        userId: this.userId,
        roomId: this.roomId,
        latitude,
        longitude,
        accuracy,
        timestamp: Date.now()
      }
    };

    this.socketTask.send({
      data: JSON.stringify(message),
      fail: (err) => {
        console.error('发送位置失败:', err);
      }
    });
  }

  /**
   * 注册消息处理器
   * @param {Function} handler
   */
  onMessage(handler) {
    this.messageHandlers.push(handler);
  }

  /**
   * 移除消息处理器
   * @param {Function} handler
   */
  offMessage(handler) {
    this.messageHandlers = this.messageHandlers.filter(h => h !== handler);
  }

  /**
   * 断开连接
   */
  close() {
    this._stopHeartbeat();
    this._clearReconnect();

    if (this.socketTask) {
      this.socketTask.close({});
      this.socketTask = null;
    }
    this.isConnected = false;
  }

  /**
   * 通知所有处理器
   */
  _notifyHandlers(data) {
    this.messageHandlers.forEach(handler => {
      try {
        handler(data);
      } catch (e) {
        console.error('消息处理器异常:', e);
      }
    });
  }

  /**
   * 开始心跳
   */
  _startHeartbeat() {
    this._stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      if (this.isConnected) {
        this.socketTask.send({
          data: JSON.stringify({ type: 'heartbeat' }),
          fail: () => {}
        });
      }
    }, HEARTBEAT_INTERVAL);
  }

  /**
   * 停止心跳
   */
  _stopHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  /**
   * 计划重连
   */
  _scheduleReconnect() {
    this._clearReconnect();
    this.reconnectTimer = setTimeout(() => {
      if (this.roomId && this.userId) {
        console.log('正在重新连接...');
        this.connect(this.roomId, this.userId);
      }
    }, RECONNECT_INTERVAL);
  }

  /**
   * 清除重连定时器
   */
  _clearReconnect() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }
}

module.exports = new WebSocketClient();
