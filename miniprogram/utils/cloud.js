/**
 * 位置共享云工具模块
 * 封装所有云函数调用
 */

const cloud = {
  /**
   * 创建共享房间
   * @returns {Promise<{roomId: string, openId: string}>}
   */
  createRoom() {
    return wx.cloud.callFunction({ name: 'createRoom' })
      .then(res => {
        if (res.result.code !== 0) throw new Error(res.result.msg || '创建房间失败')
        return res.result.data
      })
  },

  /**
   * 加入共享房间
   * @param {string} roomId
   * @returns {Promise<{success: boolean, roomId: string, openId: string}>}
   */
  joinRoom(roomId) {
    return wx.cloud.callFunction({ name: 'joinRoom', data: { roomId } })
      .then(res => {
        if (res.result.code !== 0) throw new Error(res.result.msg || '加入房间失败')
        return res.result.data
      })
  },

  /**
   * 离开房间
   * @param {string} roomId
   */
  leaveRoom(roomId) {
    return wx.cloud.callFunction({ name: 'leaveRoom', data: { roomId } })
  },

  /**
   * 更新自己的位置
   * @param {string} roomId
   * @param {number} latitude
   * @param {number} longitude
   * @param {number} accuracy
   */
  updateLocation(roomId, latitude, longitude, accuracy = 0) {
    return wx.cloud.callFunction({
      name: 'upsertLocation',
      data: { roomId, latitude, longitude, accuracy }
    })
  }
}

module.exports = cloud
