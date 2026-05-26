/**
 * 更新自己的位置（创建或更新）
 * 输入: { roomId, latitude, longitude, accuracy }
 * 输出: { code: 0 }
 */
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext()
  const { roomId, latitude, longitude, accuracy } = event

  if (!OPENID || !roomId || latitude === undefined || longitude === undefined) {
    return { code: 1, msg: '参数错误' }
  }

  const now = Date.now()

  // 查找已有的位置记录
  const res = await db.collection('locations')
    .where({ roomId, openId: OPENID })
    .get()

  const data = {
    latitude,
    longitude,
    accuracy: accuracy || 0,
    online: true,
    timestamp: now
  }

  if (res.data.length > 0) {
    await db.collection('locations').doc(res.data[0]._id).update({ data })
  } else {
    await db.collection('locations').add({
      data: {
        roomId,
        openId: OPENID,
        ...data
      }
    })
  }

  return { code: 0 }
}
