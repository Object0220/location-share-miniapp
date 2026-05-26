// pages/share/share.js
const app = getApp()

Page({
  data: {
    roomId: '',
    cloudConnected: false,
    peerConnected: false,
    locationUpdateCount: 0
  },

  onLoad() {
    this.setData({
      roomId: app.globalData.roomId || '',
      cloudConnected: true, // 云开发不需要手动连接
      peerConnected: app.globalData.peerConnected || false
    })
  },

  onShow() {
    this.setData({
      peerConnected: app.globalData.peerConnected || false
    })
  },

  onCopyRoomId() {
    wx.setClipboardData({
      data: this.data.roomId,
      success: () => {
        wx.showToast({ title: '已复制房间号', icon: 'success' })
      }
    })
  },

  onBackToMap() {
    wx.navigateBack()
  }
})
