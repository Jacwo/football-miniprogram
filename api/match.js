// api/match.js - 比赛相关接口
const { get, post } = require('./index')

/**
 * 获取比赛列表
 * @param {Object} params 查询参数
 * @param {string} params.status 比赛状态
 * @param {string} params.leagueId 联赛ID
 * @param {string} params.date 日期 YYYY-MM-DD
 */
function getMatchList(params = {}) {
  return get('/api/match/list', params)
}

/**
 * 获取比赛详情
 * @param {string|number} matchId 比赛ID
 */
function getMatchDetail(matchId) {
  return get(`/api/match/${matchId}`)
}

/**
 * 获取今日比赛
 */
function getTodayMatches() {
  const today = formatDate(new Date())
  return getMatchList({ date: today })
}

/**
 * 按状态获取比赛
 * @param {string} status 比赛状态
 */
function getMatchesByStatus(status) {
  return getMatchList({ status })
}

/**
 * 按联赛获取比赛
 * @param {string} leagueId 联赛ID
 */
function getMatchesByLeague(leagueId) {
  return getMatchList({ leagueId })
}

/**
 * 获取计算器比赛数据
 * @param {Object} params 查询参数
 * @param {string|number} params.matchId 指定比赛ID（可选）
 */
function getCalculatorMatches(params = {}) {
  return get('/api/match/calculator', params)
}

/**
 * 保存计算器选择
 * @param {Object} data 选择数据
 */
function saveCalculatorSelection(data) {
  return post('/api/match/calculator/save', data)
}

/**
 * 获取用户的模拟选号记录
 * @param {string|number} userId 用户ID
 */
function getCalculatorRecords(userId) {
  // 直接在URL上拼接时间戳避免缓存
  return get(`/api/match/calculator/get/${userId}?_t=${Date.now()}`)
}

/**
 * 删除模拟选号记录
 * @param {string|number} id 记录ID
 */
function deleteCalculatorRecord(id) {
  return post(`/api/match/calculator/delete/${id}`)
}

/**
 * 获取比赛所有玩法赔率
 * @param {string|number} matchId 比赛ID
 */
function getMatchAllOdds(matchId) {
  return get(`/api/match/odds/${matchId}`)
}

/**
 * 推荐模拟选号方案
 * @param {string|number} id 记录ID
 */
function recommendCalculatorRecord(id) {
  return post(`/api/match/calculator/recommend/${id}`)
}

/**
 * 获取大厅推荐方案列表
 */
function getCalculatorRecommendList() {
  return post('/api/match/calculator/list')
}

/**
 * 获取比赛结果列表
 */
function getMatchResults() {
  return post('/api/match/result/list')
}

/**
 * 获取比分直播列表
 */
function getMatchLive() {
  return post(`/api/match/live?_t=${Date.now()}`)
}

/**
 * 获取单关斩龙计划分析数据
 * @param {number} sampleSize 样本数量 (10, 20, 30)
 */
function getDragonAnalysis(sampleSize = 10) {
  const timestamp = Date.now()
  return get(`/api/dragon/analysis/analyze?sampleSize=${sampleSize}&t=${timestamp}`)
}

// checkFeatures 的缓存
let _featuresCache = null;
let _featuresCacheTime = 0;
const FEATURES_CACHE_TTL = 5 * 60 * 1000; // 5分钟缓存

/**
 * 检查功能开关状态
 * @param {boolean} forceRefresh 是否强制刷新缓存
 * @returns {Promise} 返回功能开关配置
 */
function checkFeatures(forceRefresh = false) {
  const now = Date.now();
  // 有有效缓存且不强制刷新时，直接返回缓存
  if (!forceRefresh && _featuresCache !== null && (now - _featuresCacheTime) < FEATURES_CACHE_TTL) {
    return Promise.resolve(_featuresCache);
  }
  return post('/api/match/check/config').then(result => {
    _featuresCache = result;
    _featuresCacheTime = now;
    return result;
  });
}

/**
 * 获取球队排名信息
 * @param {string|number} matchId 比赛ID
 */
function getTableData(matchId) {
  return get(`/api/match/table/${matchId}`)
}

/**
 * 格式化日期
 * @param {Date} date 日期对象
 */
function formatDate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * 查询用户是否已解锁过该场比赛的 AI 推荐
 * @param {Object} data { userId, matchId }
 */
function checkAiUnlock(data) {
  return post('/api/match/check/ai/unlock', { ...data, _t: Date.now() }, { showLoading: false })
}

/**
 * 解锁 AI 推荐
 * @param {Object} data { userId, matchId, unlockType } unlockType: 1=积分 2=广告
 */
function aiUnlock(data) {
  return post('/api/match/ai/unlock', { ...data, _t: Date.now() }, { showLoading: false })
}

/**
 * 上报中奖统计数据
 * @param {Object} data 统计数据
 * @param {string|number} data.userId 用户ID
 * @param {Array} data.bonusList 中奖列表 [{amount, schemeNo}]
 * @param {number} data.totalBonus 中奖总金额
 */
function saveBonusStats(data) {
  return post('/api/user/bonus/stats', data)
}

module.exports = {
  getMatchList,
  getMatchDetail,
  getTodayMatches,
  getMatchesByStatus,
  getMatchesByLeague,
  getCalculatorMatches,
  saveCalculatorSelection,
  getCalculatorRecords,
  deleteCalculatorRecord,
  getMatchAllOdds,
  recommendCalculatorRecord,
  getCalculatorRecommendList,
  getMatchResults,
  getMatchLive,
  getDragonAnalysis,
  getTableData,
  checkFeatures,
  saveBonusStats,
  checkAiUnlock,
  aiUnlock
}
