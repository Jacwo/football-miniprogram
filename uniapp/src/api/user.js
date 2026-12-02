// api/user.js - 用户相关接口
import { get, post } from './index'

export function sendSms(phone) {
  return post('/api/sms/send', { phone }, { showLoading: false })
}

export function login(phone, code) {
  return post('/api/user/login', { phone, code })
}

export function logout() {
  return post('/api/user/logout', {}, { showLoading: false })
}

// 后端 /api/user/info 要求必传 id（POST，GET 会 405）
// id 不传时自动从本地缓存的用户信息中取
export function getUserInfo(id) {
  let uid = id
  if (uid == null) {
    try {
      const cached = uni.getStorageSync('userInfo')
      uid = cached && cached.id
    } catch (e) { /* 忽略 */ }
  }
  return post('/api/user/info', { id: uid != null ? uid : undefined, _t: Date.now() }, { showLoading: false })
}

export function getUserInfoById(id) {
  return post('/api/user/info', { id, _t: Date.now() }, { showLoading: false })
}

export function updateUserInfo(data) {
  return post('/api/user/update', data)
}

export function deductPoint(id, deductPoint, matchId) {
  const params = { id, deductPoint, _t: Date.now() }
  if (matchId) params.matchId = matchId
  return post('/api/user/point/deduct', params)
}

export function deductPointForInformation(id, deductPoint, matchId) {
  const params = { id, deductPoint }
  if (matchId) params.matchId = matchId
  return post('/api/user/point/information/deduct', params)
}

export function checkInformationUnlock(matchId, userId) {
  return post('/api/match/check/Information/unlock', { matchId, userId }, { showLoading: false })
}

export function batchCheckMatchUnlock(matchIds, userId) {
  return post('/api/match/batch/check/unlock', { matchIds, userId }, { showLoading: false })
}

export function userSign(userId) {
  return post(`/api/user/sign/${userId}`)
}

export function wxLogin(code, userInfo) {
  return post('/api/user/wx/login/v2', { code, ...userInfo })
}

export function updateUserInfoWithPhone(data) {
  return post('/api/user/info/update', { userId: data.userId, phone: data.phone, code: data.code })
}

export function getPointDetailList(userId, changeType, pageNum = 1, pageSize = 20, timestamp) {
  const params = { userId, pageNum, pageSize }
  if (changeType) params.changeType = changeType
  if (timestamp) params.timestamp = timestamp
  return post('/api/user/point/detail/list', params, { showLoading: false })
}

export function updateUserName(userId, userName) {
  return post('/api/user/info/update/name', { userId, userName })
}

export function getUserMedals(userId) {
  return get(`/api/user/medal/my/${userId}?_t=${Date.now()}`, {}, { showLoading: false })
}

export function buyVipPackage(userId, packageId, code) {
  return post('/api/user/vip/purchase', { userId, packageId, code })
}

export function renewVip(userId, packageId, code) {
  return post('/api/user/vip/renew', { userId, packageId, code })
}

export function checkVipStatus(userId) {
  return get(`/api/user/vip/status/${userId}`, {}, { showLoading: false })
}

export function checkVip(userId) {
  return get(`/api/vip/check/${userId}`, { _t: Date.now() }, { showLoading: false })
}

// 老友回归活动：查询参与状态（used=true 机会已用，false 还可参与一次）
export function getFriendRevivalStatus() {
  return get('/api/friend-revival/status', { _t: Date.now() }, { showLoading: false })
}

// 老友回归活动：输入与当前昵称不同的名字，领取7天VIP（每用户仅一次机会）
export function friendRevival(inputName) {
  return post('/api/friend-revival/revive', { inputName }, { showLoading: false })
}
