// pages/login/login.js
const cloud = require('../../utils/cloud')
const app = getApp()

Page({
  data: {
    roomInput: ''
  },

  onRoomInput(e) {
    this.setData({ roomInput: e.detail.value.toUpperCase() })
  },

  onCreateRoom() {
    wx.showLoading({ title: '创建中...' })
    this._checkLocationAuth().then(() => {
      cloud.createRoom().then(({ roomId, openId }) => {
        wx.hideLoading()
        app.globalData.roomId = roomId
        app.globalData.openId = openId
        app.globalData.isCreator = true
        wx.navigateTo({ url: `/pages/index/index?roomId=${roomId}&isCreator=true` })
      }).catch(err => {
        wx.hideLoading()
        wx.showToast({ title: err.message || '创建失败', icon: 'none' })
      })
    }).catch(() => {
      wx.hideLoading()
      this._showAuthModal()
    })
  },

  onJoinRoom() {
    const roomId = this.data.roomInput.trim().toUpperCase()
    if (!roomId || roomId.length < 4) {
      wx.showToast({ title: '请输入有效的房间号', icon: 'none' })
      return
    }
    wx.showLoading({ title: '加入中...' })
    this._checkLocationAuth().then(() => {
      cloud.joinRoom(roomId).then(({ roomId: rid, openId }) => {
        wx.hideLoading()
        app.globalData.roomId = rid
        app.globalData.openId = openId
        app.globalData.isCreator = false
        wx.navigateTo({ url: `/pages/index/index?roomId=${rid}&isCreator=false` })
      }).catch(err => {
        wx.hideLoading()
        wx.showToast({ title: err.message || '加入失败', icon: 'none' })
      })
    }).catch(() => {
      wx.hideLoading()
      this._showAuthModal()
    })
  },

  _showAuthModal() {
    wx.showModal({
      title: '需要位置权限',
      content: '位置共享需要获取您的位置信息，请在设置中开启位置权限',
      confirmText: '去设置',
      success: (r) => { if (r.confirm) wx.openSetting() }
    })
  },

  _checkLocationAuth() {
    return new Promise((resolve, reject) => {
      wx.getSetting({
        success: (res) => {
          if (res.authSetting['scope.userLocation']) {
            resolve()
          } else {
            wx.authorize({
              scope: 'scope.userLocation',
              success: () => resolve(),
              fail: () => reject()
            })
          }
        },
        fail: () => reject()
      })
    })
  }
})
