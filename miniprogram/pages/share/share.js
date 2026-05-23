// pages/share/share.js
const app = getApp();

Page({
  data: {
    roomId: '',
    socketConnected: false,
    peerConnected: false,
    locationUpdateCount: 0
  },

  onLoad() {
    this.setData({
      roomId: app.globalData.roomId || ''
    });
  },

  onShow() {
    this._updateStatus();
  },

  _updateStatus() {
    this.setData({
      socketConnected: app.globalData.socketConnected || false,
      peerConnected: app.globalData.peerConnected || false
    });
  },

  onCopyRoomId() {
    wx.setClipboardData({
      data: this.data.roomId,
      success: () => {
        wx.showToast({ title: '已复制房间号', icon: 'success' });
      }
    });
  },

  onBackToMap() {
    wx.navigateBack();
  }
});
