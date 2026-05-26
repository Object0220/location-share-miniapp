/**
 * 离开共享房间
 * 输入: { roomId: string }
 * 输出: { code: 0, data: { success: true } }
 */
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext()
  const { roomId } = event

  if (!OPENID || !roomId) {
    return { code: 1, msg: '参数错误' }
  }

  const now = Date.now()

  // 标记自己离线
  const locRes = await db.collection('locations')
    .where({ roomId, openId: OPENID })
    .get()

  if (locRes.data.length > 0) {
    await db.collection('locations').doc(locRes.data[0]._id).update({
      data: { online: false, timestamp: now }
    })
  }

  // 检查房间是否还有人在线
  const activeUsers = await db.collection('locations')
    .where({ roomId, online: true })
    .count()

  // 如果双方都不在线，关闭房间
  if (activeUsers.total === 0) {
    const roomRes = await db.collection('rooms')
      .where({ roomId })
      .get()
    if (roomRes.data.length > 0) {
      await db.collection('rooms').doc(roomRes.data[0]._id).update({
        data: { status: 'closed', updatedAt: now }
      })
    }
  }

  return { code: 0, data: { success: true } }
}
