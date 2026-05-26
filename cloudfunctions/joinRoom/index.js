/**
 * 加入共享房间
 * 输入: { roomId: string }
 * 输出: { code: 0, data: { success: true, roomId: string, openId: string } }
 */
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext()
  const { roomId } = event

  if (!OPENID) return { code: 1, msg: '获取用户身份失败' }
  if (!roomId) return { code: 1, msg: '房间号不能为空' }

  const res = await db.collection('rooms').where({ roomId }).get()
  if (res.data.length === 0) {
    return { code: 2, msg: '房间不存在，请检查房间号' }
  }

  const room = res.data[0]
  if (room.status === 'closed') return { code: 3, msg: '该房间已关闭' }

  const now = Date.now()

  // 创建者重复加入
  if (room.creatorOpenId === OPENID) {
    return { code: 0, data: { success: true, roomId, openId: OPENID } }
  }

  // 已有加入者
  if (room.joinerOpenId && room.joinerOpenId !== OPENID) {
    return { code: 4, msg: '房间已满' }
  }

  // 更新房间
  await db.collection('rooms').doc(room._id).update({
    data: {
      joinerOpenId: OPENID,
      status: 'active',
      updatedAt: now
    }
  })

  // 预留位置文档
  const locRes = await db.collection('locations')
    .where({ roomId, openId: OPENID })
    .get()

  if (locRes.data.length === 0) {
    await db.collection('locations').add({
      data: {
        roomId,
        openId: OPENID,
        latitude: 0,
        longitude: 0,
        accuracy: 0,
        online: false,
        timestamp: now
      }
    })
  }

  return { code: 0, data: { success: true, roomId, openId: OPENID } }
}
