/**
 * 创建共享房间
 * 输入: {}
 * 输出: { code: 0, data: { roomId: string, openId: string } }
 */
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

function generateRoomId() {
  const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'
  let result = ''
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return result
}

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext()
  if (!OPENID) {
    return { code: 1, msg: '获取用户身份失败' }
  }

  let roomId, existing
  for (let attempt = 0; attempt < 10; attempt++) {
    roomId = generateRoomId()
    const res = await db.collection('rooms').where({ roomId }).count()
    if (res.total === 0) break
    if (attempt === 9) return { code: 2, msg: '房间号生成失败，请重试' }
  }

  const now = Date.now()

  await db.collection('rooms').add({
    data: {
      roomId,
      creatorOpenId: OPENID,
      joinerOpenId: '',
      status: 'waiting',
      createdAt: now,
      updatedAt: now
    }
  })

  // 预留位置文档（offline，等前端首次定位时改为 online）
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

  return { code: 0, data: { roomId, openId: OPENID } }
}
