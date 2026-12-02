// api/groupbuy.js - 拼团接口（对齐后端接口文档）
import { get, post } from './index'

/**
 * 发起拼团
 * data: { groupSize, userId }
 * groupSize 为空或 <2 时服务端按 2 处理；有效期 12 小时
 */
export function createGroupBuy(data) {
  return post('/api/groupbuy/create', data)
}

/**
 * 加入拼团
 * 三天内已参与过其他拼团 / 已满员 / 已过期 会返回 code=50000 业务错误
 */
export function joinGroupBuy(groupId, userId) {
  return post('/api/groupbuy/join', { groupId, userId })
}

/**
 * 查询拼团详情
 */
export function getGroupBuyDetail(id) {
  return get(`/api/groupbuy/detail/${id}`, { _t: Date.now() }, { showLoading: false })
}

/**
 * 团长领取积分奖励（拼团成功后，仅团长可领，仅可领一次）
 */
export function claimReward(groupId, userId) {
  return post('/api/groupbuy/claim/reward', { groupId, userId })
}

/**
 * 我的拼团列表（分页 records 结构）
 * @param {string} userId 用户ID
 */
export function getMyGroupList(userId) {
  return post('/api/groupbuy/my/list', { userId })
}
