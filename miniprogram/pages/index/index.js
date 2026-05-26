// pages/index/index.js
const app = getApp()
const cloud = require('../../utils/cloud')
const util = require('../../utils/util')

Page({
  data: {
    roomId: '',
    isCreator: false,
    peerConnected: false,

    // 位置
    myLocation: { latitude: 39.9042, longitude: 116.4074 },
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
    peerName: '对方',
    locationTimerId: null
  },

  // 实例缓存
  _db: null,
  _watcher: null,
  _myOpenId: '',
  _initialPeerFetched: false,

  onLoad(options) {
    const roomId = options.roomId || app.globalData.roomId
    const isCreator = options.isCreator === 'true'

    this.data.roomId = roomId
    this._myOpenId = app.globalData.openId || ''

    wx.setNavigationBarTitle({ title: `房间 ${roomId}` })

    this.setData({
      roomId,
      isCreator
    })

    app.globalData.roomId = roomId
    app.globalData.isCreator = isCreator

    // 初始化云数据库
    this._db = wx.cloud.database()

    // 开始监听房间位置变化（替代 WebSocket）
    this._startWatching()

    // 开始定位
    this._startLocationUpdate()
  },

  onUnload() {
    this._cleanup()
  },

  onShareAppMessage() {
    return {
      title: '来和我共享位置吧！',
      path: 'pages/login/login',
      query: `roomId=${this.data.roomId}`
    }
  },

  /* ========== 云数据库 Watch（实时通信，替代 WebSocket） ========== */

  _startWatching() {
    if (this._watcher) return

    this._watcher = this._db.collection('locations')
      .where({
        roomId: this.data.roomId,
        online: true,
        // 不能直接排除自己的 openId，所以在回调里过滤
      })
      .watch({
        onChange: (snapshot) => {
          this._onLocationsChange(snapshot)
        },
        onError: (err) => {
          console.error('实时监听失败:', err)
        }
      })
  },

  /**
   * 位置数据变化时的处理
   */
  _onLocationsChange(snapshot) {
    const docs = snapshot.docs || []

    // 找出对方的位置
    const peerDoc = docs.find(d => d.openId !== this._myOpenId)

    if (peerDoc) {
      // 有有效坐标才更新
      if (peerDoc.latitude && peerDoc.longitude) {
        this._updatePeerLocation({
          latitude: peerDoc.latitude,
          longitude: peerDoc.longitude,
          accuracy: peerDoc.accuracy || 0,
          timestamp: peerDoc.timestamp
        })
      }

      // 首次发现对方
      if (!this._initialPeerFetched) {
        this._initialPeerFetched = true
        wx.showToast({ title: '对方已加入房间', icon: 'success' })
      }
    } else {
      // 没有对方的位置数据
      if (this._initialPeerFetched) {
        // 对方离开
        this.setData({
          peerConnected: false,
          peerLocation: {},
          distance: ''
        })
        this._updateMarkers()
      }
    }

    // 检查对方是否在线（可能有 offline 的文档）
    const onlinePeer = docs.find(d => d.openId !== this._myOpenId && d.online)
    if (onlinePeer) {
      this.setData({ peerConnected: true })
    }
  },

  /* ========== 位置获取与上传 ========== */

  _startLocationUpdate() {
    wx.getLocation({
      type: 'gcj02',
      isHighAccuracy: true,
      highAccuracyExpireTime: 3000,
      success: (res) => {
        const loc = {
          latitude: res.latitude,
          longitude: res.longitude,
          accuracy: res.accuracy || 0
        }

        this.setData({
          'myLocation': loc,
          locationReady: true
        })

        this._reverseGeocode(loc.latitude, loc.longitude, 'my')
        this._uploadMyLocation()
        this._updateMarkers()

        // 每 5 秒更新位置
        this.data.locationTimerId = setInterval(() => {
          this._refreshLocation()
        }, 5000)
      },
      fail: () => {
        wx.showToast({ title: '获取位置失败', icon: 'error' })
      }
    })
  },

  _refreshLocation() {
    wx.getLocation({
      type: 'gcj02',
      isHighAccuracy: true,
      highAccuracyExpireTime: 3000,
      success: (res) => {
        const loc = {
          latitude: res.latitude,
          longitude: res.longitude,
          accuracy: res.accuracy || 0
        }
        this.setData({
          'myLocation': loc,
          lastUpdateTime: util.formatTime(Date.now())
        })
        this._uploadMyLocation()
        this._updateMarkers()
      },
      fail: () => {}
    })
  },

  _uploadMyLocation() {
    const loc = this.data.myLocation
    if (!loc.latitude || !loc.longitude) return

    cloud.updateLocation(
      this.data.roomId,
      loc.latitude,
      loc.longitude,
      loc.accuracy
    ).catch(() => {})
  },

  /* ========== 地图更新 ========== */

  _updatePeerLocation(loc) {
    this.setData({
      peerLocation: loc,
      lastUpdateTime: util.formatTime(loc.timestamp || Date.now()),
      peerConnected: true
    })

    this._reverseGeocode(loc.latitude, loc.longitude, 'peer')
    this._calcDistance()
    this._updateMarkers()
    this._fitToBothLocations()
  },

  _updateMarkers() {
    const markers = []
    const { myLocation, peerLocation } = this.data

    if (myLocation.latitude && myLocation.longitude) {
      markers.push({
        id: 1,
        latitude: myLocation.latitude,
        longitude: myLocation.longitude,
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
      })
    }

    if (peerLocation.latitude && peerLocation.longitude) {
      markers.push({
        id: 2,
        latitude: peerLocation.latitude,
        longitude: peerLocation.longitude,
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
      })
    }

    this.setData({ markers })

    // 连线
    if (myLocation.latitude && peerLocation.latitude) {
      this.setData({
        polylines: [{
          points: [
            { latitude: myLocation.latitude, longitude: myLocation.longitude },
            { latitude: peerLocation.latitude, longitude: peerLocation.longitude }
          ],
          color: '#07c160',
          width: 3,
          dottedLine: true,
          arrowLine: true
        }]
      })
    }
  },

  _calcDistance() {
    const { myLocation, peerLocation } = this.data
    if (myLocation.latitude && peerLocation.latitude) {
      const d = util.calcDistance(
        myLocation.latitude, myLocation.longitude,
        peerLocation.latitude, peerLocation.longitude
      )
      this.setData({ distance: util.formatDistance(d) })
    }
  },

  _reverseGeocode(lat, lng, type) {
    wx.request({
      url: `https://apis.map.qq.com/ws/geocoder/v1/?location=${lat},${lng}&key=YOUR_TENCENT_MAP_KEY`,
      success: (res) => {
        if (res.data && res.data.result) {
          const key = type === 'my' ? 'myAddress' : 'peerAddress'
          this.setData({ [key]: res.data.result.address })
        }
      },
      fail: () => {}
    })
  },

  _fitToBothLocations() {
    const { myLocation, peerLocation } = this.data
    if (!myLocation.latitude || !peerLocation.latitude) return

    wx.createMapContext('locationMap').includePoints({
      points: [
        { latitude: myLocation.latitude, longitude: myLocation.longitude },
        { latitude: peerLocation.latitude, longitude: peerLocation.longitude }
      ],
      padding: [60, 60, 60, 60]
    })
  },

  /* ========== 按钮事件 ========== */

  onMarkerTap(e) {
    if (e.markerId === 1) this.onFocusMe()
    else if (e.markerId === 2) this.onFocusPeer()
  },

  onFocusMe() {
    const { latitude, longitude } = this.data.myLocation
    if (!latitude) return
    wx.createMapContext('locationMap').moveToLocation({ latitude, longitude })
  },

  onFocusPeer() {
    const { latitude, longitude } = this.data.peerLocation
    if (!latitude) return
    wx.createMapContext('locationMap').includePoints({
      points: [{ latitude, longitude }],
      padding: [60, 60, 60, 60]
    })
  },

  onShareRoom() {
    wx.setClipboardData({
      data: this.data.roomId,
      success: () => {
        wx.showModal({
          title: '房间号已复制',
          content: `房间号: ${this.data.roomId}\n将房间号发送给好友即可共享位置`,
          confirmText: '分享给好友',
          success: (r) => {
            if (r.confirm) {
              wx.shareAppMessage({
                title: '来和我共享位置吧！',
                query: `roomId=${this.data.roomId}`
              })
            }
          }
        })
      }
    })
  },

  onEndShare() {
    wx.showModal({
      title: '结束共享',
      content: '确定要结束位置共享吗？',
      confirmColor: '#e64340',
      success: (r) => {
        if (r.confirm) {
          this._cleanup()
          app.globalData.roomId = null
          app.globalData.isCreator = null
          wx.navigateBack()
        }
      }
    })
  },

  /* ========== 清理 ========== */

  _cleanup() {
    // 通知云端离线
    if (this.data.roomId) {
      cloud.leaveRoom(this.data.roomId).catch(() => {})
    }

    // 关闭 watcher
    if (this._watcher) {
      this._watcher.close()
      this._watcher = null
    }

    // 清理定时器
    if (this.data.locationTimerId) {
      clearInterval(this.data.locationTimerId)
      this.data.locationTimerId = null
    }
  }
})
