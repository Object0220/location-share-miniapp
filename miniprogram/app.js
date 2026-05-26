/**
 * 位置共享 - 微信小程序
 * 基于微信云开发
 */
App({
  globalData: {
    roomId: null,
    openId: null,
    isCreator: false,
    peerConnected: false,
    locationUpdateCount: 0
  },

  onLaunch() {
    // 初始化云开发环境
    wx.cloud.init({
      env: 'YOUR_CLOUD_ENV_ID', // ← 替换为你的云开发环境ID
      traceUser: true
    })

    // 获取系统信息
    this.globalData.systemInfo = wx.getSystemInfoSync()
  }
})
