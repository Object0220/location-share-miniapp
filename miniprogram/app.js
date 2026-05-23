// app.js
App({
  globalData: {
    userInfo: null,
    roomId: null,
    userId: null,
    peerUserId: null,
    socketConnected: false
  },

  onLaunch() {
    // 获取系统信息
    const sysInfo = wx.getSystemInfoSync();
    this.globalData.systemInfo = sysInfo;
  }
});
