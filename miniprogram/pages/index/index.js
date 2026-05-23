// pages/index/index.js
const app = getApp();
const wsClient = require('../../utils/websocket');
const util = require('../../utils/util');

Page({
  data: {
    roomId: '',
    isCreator: false,
    peerConnected: false,

    // 位置
    myLocation: {
      latitude: 39.9042,
      longitude: 116.4074
    },
    peerLocation: {},
    myAddress: '',
    peerAddress: '',
    distance: '',
    lastUpdateTime: '',

    // 地图
    mapScale: 14,
    markers: [],
    polylines: [],

    // 状态
    locationReady: false,
    peerName: 'TA',

    // 定位监听
    locationWatcherId: null
  },

  onLoad(options) {
    const roomId = options.roomId || app.globalData.roomId;
    const isCreator = options.isCreator === 'true';

    this.setData({
      roomId,
      isCreator
    });

    app.globalData.roomId = roomId;
    app.globalData.isCreator = isCreator;

    // 注册 WebSocket 消息
    wsClient.onMessage(this._handleMessage);

    // 连接 WebSocket
    wsClient.connect(roomId, app.globalData.userId);

    // 开始获取位置
    this._startLocationUpdate();
  },

  onUnload() {
    // 停止位置监听
    this._stopLocationUpdate();
    // 断开 WebSocket
    wsClient.offMessage(this._handleMessage);
    wsClient.close();
  },

  onShow() {
    // 页面显示时重新获取位置
    if (this.data.locationReady) {
      this._getCurrentLocation();
    }
  },

  /**
   * 处理 WebSocket 消息
   */
  _handleMessage(data) {
    if (data.type === 'connected') {
      console.log('WebSocket 已连接');
      // 通知对方我上线了
      this._sendMyLocation();
    } else if (data.type === 'peer_connected') {
      this.setData({ peerConnected: true });
      wx.showToast({ title: '对方已加入', icon: 'success' });
    } else if (data.type === 'peer_disconnected') {
      this.setData({ peerConnected: false });
      wx.showToast({ title: '对方已离开', icon: 'none' });
    } else if (data.type === 'location') {
      this._updatePeerLocation(data.data);
    } else if (data.type === 'peer_joined') {
      this.setData({ peerConnected: true, peerName: data.data.userId });
      wx.showToast({ title: '对方已加入房间', icon: 'success' });
    }
  },

  /**
   * 开始获取位置更新
   */
  _startLocationUpdate() {
    wx.getLocation({
      type: 'gcj02',
      isHighAccuracy: true,
      highAccuracyExpireTime: 3000,
      success: (res) => {
        const location = {
          latitude: res.latitude,
          longitude: res.longitude,
          accuracy: res.accuracy || 0
        };

        this.setData({
          'myLocation': location,
          locationReady: true
        });

        // 逆地址解析
        this._reverseGeocode(location.latitude, location.longitude, 'my');

        // 发送位置
        this._sendMyLocation();

        // 更新地图标注
        this._updateMarkers();

        // 开始定时更新位置（每5秒）
        this.data.locationWatcherId = setInterval(() => {
          this._getCurrentLocation();
        }, 5000);
      },
      fail: (err) => {
        console.error('获取位置失败:', err);
        wx.showToast({ title: '获取位置失败', icon: 'error' });
      }
    });
  },

  /**
   * 获取当前位置
   */
  _getCurrentLocation() {
    wx.getLocation({
      type: 'gcj02',
      isHighAccuracy: true,
      highAccuracyExpireTime: 3000,
      success: (res) => {
        const location = {
          latitude: res.latitude,
          longitude: res.longitude,
          accuracy: res.accuracy || 0
        };

        this.setData({
          'myLocation': location,
          lastUpdateTime: util.formatTime(Date.now())
        });

        // 发送给服务器
        this._sendMyLocation();

        // 更新标注
        this._updateMarkers();
      }
    });
  },

  /**
   * 发送自己的位置
   */
  _sendMyLocation() {
    const loc = this.data.myLocation;
    if (loc.latitude && loc.longitude) {
      wsClient.sendLocation(loc.latitude, loc.longitude, loc.accuracy);
    }
  },

  /**
   * 停止位置更新
   */
  _stopLocationUpdate() {
    if (this.data.locationWatcherId) {
      clearInterval(this.data.locationWatcherId);
    }
  },

  /**
   * 更新对方位置
   */
  _updatePeerLocation(data) {
    if (!data) return;

    const location = {
      latitude: data.latitude,
      longitude: data.longitude,
      accuracy: data.accuracy || 0
    };

    this.setData({
      peerLocation: location,
      lastUpdateTime: util.formatTime(data.timestamp || Date.now()),
      peerConnected: true
    });

    // 逆地址解析
    this._reverseGeocode(location.latitude, location.longitude, 'peer');

    // 计算距离
    this._calcDistance();

    // 更新地图标注
    this._updateMarkers();

    // 更新地图视野以包含双方
    this._fitToBothLocations();
  },

  /**
   * 更新地图标记
   */
  _updateMarkers() {
    const markers = [];
    const myLoc = this.data.myLocation;
    const peerLoc = this.data.peerLocation;

    // 我的标记
    if (myLoc.latitude && myLoc.longitude) {
      markers.push({
        id: 1,
        latitude: myLoc.latitude,
        longitude: myLoc.longitude,
        title: '我',
        iconPath: '/images/marker_me.png',
        width: 40,
        height: 50,
        label: {
          content: '📍 我',
          color: '#07c160',
          fontSize: 14,
          borderRadius: 8,
          bgColor: '#ffffff',
          padding: 4,
          textAlign: 'center'
        }
      });
    }

    // 对方标记
    if (peerLoc.latitude && peerLoc.longitude) {
      markers.push({
        id: 2,
        latitude: peerLoc.latitude,
        longitude: peerLoc.longitude,
        title: '对方',
        iconPath: '/images/marker_peer.png',
        width: 40,
        height: 50,
        label: {
          content: '🎯 对方',
          color: '#1aad19',
          fontSize: 14,
          borderRadius: 8,
          bgColor: '#ffffff',
          padding: 4,
          textAlign: 'center'
        }
      });
    }

    this.setData({ markers });

    // 绘制连线
    if (myLoc.latitude && peerLoc.latitude) {
      this.setData({
        polylines: [{
          points: [
            { latitude: myLoc.latitude, longitude: myLoc.longitude },
            { latitude: peerLoc.latitude, longitude: peerLoc.longitude }
          ],
          color: '#07c160',
          width: 3,
          dottedLine: true,
          arrowLine: true
        }]
      });
    }
  },

  /**
   * 计算距离
   */
  _calcDistance() {
    const myLoc = this.data.myLocation;
    const peerLoc = this.data.peerLocation;

    if (myLoc.latitude && peerLoc.latitude) {
      const d = util.calcDistance(
        myLoc.latitude, myLoc.longitude,
        peerLoc.latitude, peerLoc.longitude
      );
      this.setData({ distance: util.formatDistance(d) });
    }
  },

  /**
   * 逆地址解析
   */
  _reverseGeocode(latitude, longitude, type) {
    wx.request({
      url: `https://apis.map.qq.com/ws/geocoder/v1/?location=${latitude},${longitude}&key=YOUR_TENCENT_MAP_KEY`,
      success: (res) => {
        if (res.data && res.data.result) {
          const address = res.data.result.address;
          const key = type === 'my' ? 'myAddress' : 'peerAddress';
          this.setData({ [key]: address });
        }
      },
      fail: () => {
        // 忽略逆地址解析失败，不影响核心功能
      }
    });
  },

  /**
   * 调整地图视野以包含双方
   */
  _fitToBothLocations() {
    const myLoc = this.data.myLocation;
    const peerLoc = this.data.peerLocation;
    if (!myLoc.latitude || !peerLoc.latitude) return;

    const mapCtx = wx.createMapContext('locationMap');
    mapCtx.includePoints({
      points: [
        { latitude: myLoc.latitude, longitude: myLoc.longitude },
        { latitude: peerLoc.latitude, longitude: peerLoc.longitude }
      ],
      padding: [60, 60, 60, 60]
    });
  },

  /**
   * 标记点击
   */
  onMarkerTap(e) {
    const markerId = e.markerId;
    if (markerId === 1) {
      this._onFocusMe();
    } else if (markerId === 2) {
      this._onFocusPeer();
    }
  },

  /**
   * 聚焦到我的位置
   */
  onFocusMe() {
    const loc = this.data.myLocation;
    if (!loc.latitude) return;

    const mapCtx = wx.createMapContext('locationMap');
    mapCtx.moveToLocation({
      latitude: loc.latitude,
      longitude: loc.longitude
    });
  },

  _onFocusMe() {
    this.onFocusMe();
  },

  /**
   * 聚焦到对方位置
   */
  onFocusPeer() {
    const loc = this.data.peerLocation;
    if (!loc.latitude) return;

    const mapCtx = wx.createMapContext('locationMap');
    mapCtx.includePoints({
      points: [{ latitude: loc.latitude, longitude: loc.longitude }],
      padding: [60, 60, 60, 60]
    });
  },

  _onFocusPeer() {
    this.onFocusPeer();
  },

  /**
   * 分享房间
   */
  onShareRoom() {
    wx.setClipboardData({
      data: this.data.roomId,
      success: () => {
        wx.showModal({
          title: '房间号已复制',
          content: `房间号: ${this.data.roomId}\n将房间号发送给好友即可共享位置`,
          confirmText: '分享给好友',
          success: (res) => {
            if (res.confirm) {
              // 分享房间号给微信好友
              wx.shareAppMessage({
                title: '来和我共享位置吧！',
                query: `roomId=${this.data.roomId}`
              });
            }
          }
        });
      }
    });
  },

  /**
   * 结束共享
   */
  onEndShare() {
    wx.showModal({
      title: '结束共享',
      content: '确定要结束位置共享吗？',
      confirmColor: '#e64340',
      success: (res) => {
        if (res.confirm) {
          this._stopLocationUpdate();
          wsClient.close();
          app.globalData.roomId = null;
          app.globalData.isCreator = null;
          wx.navigateBack();
        }
      }
    });
  },

  /**
   * 分享给好友
   */
  onShareAppMessage() {
    return {
      title: '来和我共享位置吧！',
      path: `pages/login/login`,
      query: `roomId=${this.data.roomId}`
    };
  }
});
