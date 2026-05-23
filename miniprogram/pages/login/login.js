// pages/login/login.js
const util = require('../../utils/util');
const app = getApp();

Page({
  data: {
    roomInput: ''
  },

  onLoad() {
    // 检查是否已有用户ID
    if (!app.globalData.userId) {
      app.globalData.userId = util.generateUserId();
    }
  },

  /**
   * 房间号输入
   */
  onRoomInput(e) {
    const val = e.detail.value.toUpperCase();
    this.setData({ roomInput: val });
  },

  /**
   * 创建房间
   */
  onCreateRoom() {
    wx.showLoading({ title: '创建中...' });

    // 获取地理位置授权
    this._checkLocationAuth().then(() => {
      const roomId = util.generateRoomId();
      app.globalData.roomId = roomId;
      app.globalData.isCreator = true;

      wx.hideLoading();

      // 跳转到地图页，并显示房间号供分享
      wx.navigateTo({
        url: `/pages/index/index?roomId=${roomId}&isCreator=true`
      });
    }).catch(() => {
      wx.hideLoading();
      wx.showModal({
        title: '需要位置权限',
        content: '位置共享需要获取您的位置信息，请在设置中开启位置权限',
        confirmText: '去设置',
        success: (res) => {
          if (res.confirm) {
            wx.openSetting();
          }
        }
      });
    });
  },

  /**
   * 加入房间
   */
  onJoinRoom() {
    const roomId = this.data.roomInput.trim().toUpperCase();
    if (!roomId || roomId.length < 4) {
      wx.showToast({ title: '请输入有效的房间号', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '加入中...' });

    this._checkLocationAuth().then(() => {
      app.globalData.roomId = roomId;
      app.globalData.isCreator = false;

      wx.hideLoading();

      wx.navigateTo({
        url: `/pages/index/index?roomId=${roomId}&isCreator=false`
      });
    }).catch(() => {
      wx.hideLoading();
      wx.showModal({
        title: '需要位置权限',
        content: '位置共享需要获取您的位置信息，请在设置中开启位置权限',
        confirmText: '去设置',
        success: (res) => {
          if (res.confirm) {
            wx.openSetting();
          }
        }
      });
    });
  },

  /**
   * 检查位置授权
   */
  _checkLocationAuth() {
    return new Promise((resolve, reject) => {
      wx.getSetting({
        success: (res) => {
          if (res.authSetting['scope.userLocation']) {
            resolve();
          } else {
            // 请求授权
            wx.authorize({
              scope: 'scope.userLocation',
              success: () => resolve(),
              fail: () => reject()
            });
          }
        },
        fail: () => reject()
      });
    });
  }
});
