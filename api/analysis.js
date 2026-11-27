// api/analysis.js - 比赛分析相关接口
const { post, get } = require('./index')

/**
 * 获取历史交锋数据
 * @param {string|number} matchId 比赛ID
 */
function getHistoryData(matchId) {
  return post(`/api/match/history/data/${matchId}`, {}, { showLoading: false })
}

/**
 * 获取 xG 数据
 * @param {string|number} matchId 比赛ID
 */
function getXgData(matchId) {
  return post(`/api/match/xg/data/${matchId}`, {}, { showLoading: false })
}

/**
 * 获取相似比赛数据
 * @param {string|number} matchId 比赛ID
 */
function getSimilarData(matchId) {
  return post(`/api/match/similar/data/${matchId}`, {}, { showLoading: false })
}

/**
 * 获取赔率变化数据
 * @param {string|number} matchId 比赛ID
 */
function getOddsData(matchId) {
  return post(`/api/match/odds/data/${matchId}`, {}, { showLoading: false })
}

/**
 * 获取情报数据
 * @param {string|number} matchId 比赛ID
 */
function getInformationData(matchId) {
  return post(`/api/match/information/data/${matchId}`, {}, { showLoading: false })
}

/**
 * 删除分析数据
 * @param {string|number} matchId 比赛ID
 */
function deleteAnalysis(matchId) {
  return get(`/api/analysis/delete/${matchId}`)
}

/**
 * 获取最近比赛数据
 * @param {string|number} matchId 比赛ID
 */
function getRecentMatches(matchId) {
  return post(`/api/match/history/${matchId}`, {}, { showLoading: false })
}

/**
 * 获取必发交易汇总
 * @param {string|number} matchId 比赛ID
 */
function getBifaSummary(matchId) {
  return post(`/api/bifa/summary/latest/${matchId}`, {}, { showLoading: false })
}

/**
 * 获取必发大额明细
 * @param {string|number} matchId 比赛ID
 */
function getBifaDetail(matchId) {
  return post(`/api/bifa/detail/latest/${matchId}`, {}, { showLoading: false })
}

/**
 * 获取必发走势数据
 * @param {string|number} matchId 比赛ID
 */
function getBifaTrend(matchId) {
  return post(`/api/bifa/trend/latest/${matchId}`, {}, { showLoading: false })
}

/**
 * 获取球队历史比赛数据（按主队或客队查询）
 * @param {Object} params { homeTeam: 队名 } 或 { awayTeam: 队名 }
 */
function getTeamHistory(params = {}) {
  return get('/api/analysis/teams', params, { showLoading: false })
}

module.exports = {
  getHistoryData,
  getXgData,
  getSimilarData,
  getOddsData,
  getInformationData,
  deleteAnalysis,
  getRecentMatches,
  getBifaSummary,
  getBifaDetail,
  getBifaTrend,
  getTeamHistory
}
