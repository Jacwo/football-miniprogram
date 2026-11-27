// pages/analysis/index.js - 比赛分析页面
const analysisApi = require('../../api/analysis')
const matchApi = require('../../api/match')
const userApi = require('../../api/user')
const matchUtils = require('../../utils/match')
const dateUtils = require('../../utils/date')
const userStore = require('../../store/user')

// 需要登录后才能查看的标签页（情报改为看广告解锁，无需登录）
const LOGIN_REQUIRED_TABS = ['betfair']

// 激励视频广告单元 ID
const REWARDED_AD_UNIT_ID = 'adunit-842a97f3c600b6d7'

// 激励视频广告全局单例（createRewardedVideoAd 对同一 adUnitId 返回同一实例）
let rewardedVideoAd = null

// 积分解锁情报所需积分数
const INFORMATION_POINT_COST = 1

Page({
  data: {
    matchId: null,
    match: null,
    loading: true,
    error: null,

    // 标签页
    allTabs: [
      { key: 'recent', name: '战绩' },
      { key: 'history', name: '交锋' },
      { key: 'information', name: '情报' },
      { key: 'teamHistory', name: '数据' },
      { key: 'table', name: '排名' },
      { key: 'betfair', name: '盈亏' },
      { key: 'xg', name: 'XG' },
      { key: 'similar', name: '同指' },
      { key: 'odds', name: '指数' }
    ],
    tabs: [],
    activeTab: 'recent',
    loadedTabs: {},
    // 各标签页数据
    recentData: null,
    historyData: [],
    // 球队历史（按主队/客队查询）
    teamHistoryData: [],
    teamHistorySide: 'home', // home=按主队查询 / away=按客队查询
    tableData: { total: [], home: [], away: [] },
    tableType: 'total', // 排名类型：total（全部）/home（主）/away（客）
    xgData: null,
    informationData: null,
    similarData: [],
    oddsData: [],
    bifaSummary: [],
    bifaDetail: [],
    bifaTrend: [],
    bifaSummaryCards: null,
    bifaTrendGrouped: [],
    // 各标签页加载状态
    tabLoading: {},
    // 情报是否已解锁（需观看激励视频广告解锁）
    informationUnlocked: false,
  },

  onLoad(options) {
    const { matchId } = options
    if (matchId) {
      this.setData({ matchId })
      // 保存详情加载 Promise，球队历史 tab 需要等主客队名就绪后再查询
      this._matchDetailPromise = this.loadMatchDetail(matchId)
      this.setData({ tabs: [...this.data.allTabs] })
      this.loadTabData('recent')
      // 服务端检查情报是否已解锁（已解锁则跳过广告/积分解锁）
      this.checkServerInformationUnlock(matchId)
    } else {
      this.setData({
        loading: false,
        error: '缺少比赛 ID'
      })
    }
    this.initRewardedAd()
  },

  // 服务端检查情报是否已解锁
  async checkServerInformationUnlock(matchId) {
    if (!userStore.isLoggedIn()) return
    const userInfo = userStore.getUserInfo()
    if (!userInfo || !userInfo.id) return

    try {
      const unlocked = await userApi.checkInformationUnlock(matchId, userInfo.id)
      if (unlocked === true) {
        this.setData({ informationUnlocked: true })
        if (!this.data.loadedTabs.information) {
          this.loadTabData('information')
        }
      }
    } catch (e) {
      console.error('查询情报解锁状态失败:', e)
    }
  },

  // 初始化激励视频广告
  // 注意：wx.createRewardedVideoAd 对同一 adUnitId 返回全局单例，
  // onClose 是累加式监听，只能在全局绑定一次，否则会重复回调
  initRewardedAd() {
    if (!wx.createRewardedVideoAd) return

    if (rewardedVideoAd) {
      this.videoAd = rewardedVideoAd
      return
    }

    rewardedVideoAd = wx.createRewardedVideoAd({
      adUnitId: REWARDED_AD_UNIT_ID
    })
    this.videoAd = rewardedVideoAd

    rewardedVideoAd.onError((err) => {
      console.error('激励视频广告加载失败', err)
    })

    rewardedVideoAd.onClose((res) => {
      // 动态获取当前分析页面实例，避免持有已销毁的旧页面
      const pages = getCurrentPages()
      const current = pages[pages.length - 1]
      if (!current || typeof current.unlockInformation !== 'function') return

      if (res && res.isEnded) {
        // 完整观看了广告，解锁情报
        current.unlockInformation()
      } else {
        wx.showToast({ title: '需要完整观看广告才能解锁', icon: 'none' })
      }
    })
  },

  // 点击「看广告解锁」按钮
  onWatchAdUnlock() {
    if (!this.videoAd) {
      wx.showToast({ title: '当前环境不支持广告', icon: 'none' })
      return
    }
    this.videoAd.show().catch(() => {
      // 失败重试
      this.videoAd.load()
        .then(() => this.videoAd.show())
        .catch(() => {
          console.error('激励视频广告显示失败')
          wx.showToast({ title: '广告加载失败，请稍后重试', icon: 'none' })
        })
    })
  },

  // 点击「积分解锁」按钮
  async onUnlockWithPoints() {
    const userInfo = userStore.getUserInfo()
    if (!userInfo || !userInfo.id) {
      wx.showToast({ title: '请先登录', icon: 'none' })
      return
    }

    const userPoints = userInfo.point || 0
    if (userPoints < INFORMATION_POINT_COST) {
      wx.showModal({
        title: '积分不足',
        content: `解锁情报需要 ${INFORMATION_POINT_COST} 积分，您当前有 ${userPoints} 积分，请做任务或看广告获取积分`,
        confirmText: '看广告解锁',
        cancelText: '取消',
        success: (res) => {
          if (res.confirm) this.onWatchAdUnlock()
        }
      })
      return
    }

    wx.showModal({
      title: '积分解锁',
      content: `本次将消耗 ${INFORMATION_POINT_COST} 积分解锁本场情报，是否继续？`,
      confirmText: '确认',
      cancelText: '取消',
      success: async (res) => {
        if (!res.confirm) return
        try {
          wx.showLoading({ title: '解锁中...', mask: true })
          await userApi.deductPointForInformation(userInfo.id, INFORMATION_POINT_COST, this.data.matchId)
          wx.hideLoading()
          this.setData({ informationUnlocked: true })
          if (!this.data.loadedTabs.information) {
            this.loadTabData('information')
          }
        } catch (e) {
          wx.hideLoading()
          console.error('积分解锁失败:', e)
          wx.showToast({ title: e.message || '解锁失败，请稍后重试', icon: 'none' })
        }
      }
    })
  },

// 解锁情报并加载数据
  async unlockInformation() {
    const { matchId } = this.data
    this.setData({ informationUnlocked: true })

    // 调用服务端解锁接口，标记该用户本场情报已通过广告解锁
    if (matchId && userStore.isLoggedIn()) {
      const userInfo = userStore.getUserInfo()
      if (userInfo && userInfo.id) {
        try {
          await userApi.unlockInformation(matchId, userInfo.id)
        } catch (e) {
          console.error('上报情报解锁状态失败:', e)
        }
      }
    }

    if (!this.data.loadedTabs.information) {
      this.loadTabData('information')
    }
  },

  onShow() {
    // 从登录页返回后，继续加载之前想查看的标签页
    if (this._pendingLoginTab && userStore.isLoggedIn()) {
      const key = this._pendingLoginTab
      this._pendingLoginTab = null

      this.setData({ activeTab: key })
      if (!this.data.loadedTabs[key]) {
        this.loadTabData(key)
      }
    }
  },

  // 加载比赛详情
  async loadMatchDetail(matchId) {
    this.setData({ loading: true })

    try {
      const res = await matchApi.getMatchDetail(matchId)

      // 字段映射
      const match = res ? {
        id: res.matchId || res.id,
        matchNumStr: res.matchNumStr,
        league: res.leagueAbbName || res.league,
        homeTeam: res.homeTeamAbbName || res.homeTeam,
        homeTeamFull: res.homeTeamAllName,
        homeTeamRank: res.homeTeamRank,
        awayTeam: res.awayTeamAbbName || res.awayTeam,
        awayTeamFull: res.awayTeamAllName,
        awayTeamRank: res.awayTeamRank,
        status: res.matchStatus || res.status,
        fullMatchTime: res.fullMatchTime || `${res.matchDate} ${res.matchTime}`,
        odds: res.odds || {
          home: res.homeWin,
          draw: res.draw,
          away: res.awayWin,
          hhome: res.hhomeWin,
          haway: res.hawayWin,
          goalLine: res.goalLine
        }
      } : null

      this.setData({
        match,
        loading: false
      })

      // 设置导航标题
      if (match) {
        wx.setNavigationBarTitle({
          title: `${match.homeTeam} vs ${match.awayTeam}`
        })
      }
    } catch (e) {
      console.error('加载比赛详情失败:', e)
      this.setData({
        loading: false,
        error: e.message || '加载失败'
      })
    }
  },

  // 切换标签页
  onTabChange(e) {
    const key = e.currentTarget.dataset.key
    if (key === this.data.activeTab) return

    // 情报、盈亏需要登录后才能查看
    if (LOGIN_REQUIRED_TABS.includes(key) && !userStore.isLoggedIn()) {
      wx.showModal({
        title: '需要登录',
        content: '查看该内容需要先登录，是否前往登录？',
        confirmText: '去登录',
        cancelText: '取消',
        success: (res) => {
          if (res.confirm) {
            // 记录待查看的标签页，登录返回后继续加载
            this._pendingLoginTab = key
            wx.navigateTo({
              url: '/pages/login/index'
            })
          }
        }
      })
      return
    }

    this.setData({ activeTab: key })

    // 情报需看广告解锁后才加载数据
    if (key === 'information' && !this.data.informationUnlocked) return

    // 懒加载数据
    if (!this.data.loadedTabs[key]) {
      this.loadTabData(key)
    }
  },

  // 加载标签页数据
  async loadTabData(key) {
    const { matchId, loadedTabs, tabLoading } = this.data

    if (loadedTabs[key] || tabLoading[key]) return

    this.setData({
      [`tabLoading.${key}`]: true
    })

    try {
      let data = null

      switch (key) {
        case 'recent':
          data = await analysisApi.getRecentMatches(matchId)
          this.setData({ recentData: data || null })
          break

        case 'table':
          await this.loadTableData(matchId)
          break

        case 'history':
          data = await analysisApi.getHistoryData(matchId)
          this.setData({ historyData: data || [] })
          break

        case 'teamHistory':
          await this.loadTeamHistoryData()
          break

        case 'xg':
          const xgResult = await analysisApi.getXgData(matchId)
          this.setData({ xgData: (xgResult && xgResult.data) || xgResult })
          break
        case 'information':
          const informationResult = await analysisApi.getInformationData(matchId)
          this.setData({ informationData: informationResult })
          break

        case 'similar':
          data = await analysisApi.getSimilarData(matchId)
          this.setData({ similarData: data || [] })
          break

        case 'odds':
          const oddsResult = await analysisApi.getOddsData(matchId)
          this.setData({ oddsData: (oddsResult && oddsResult.history) || oddsResult || [] })
          break

        case 'betfair':
          const [summaryRes, detailRes, trendRes] = await Promise.all([
            analysisApi.getBifaSummary(matchId),
            analysisApi.getBifaDetail(matchId),
            analysisApi.getBifaTrend(matchId)
          ])
          const summaryList = summaryRes || []
          const detailList = (detailRes || []).map(item => ({
            ...item,
            _dataTime: this.formatBifaTime(item.dataTime)
          }))
          const trendList = trendRes || []
          this.setData({
            bifaSummary: summaryList,
            bifaDetail: detailList,
            bifaTrend: trendList,
            bifaSummaryCards: this.buildBifaSummaryCards(summaryList),
            bifaTrendGrouped: this.buildBifaTrendGrouped(trendList)
          })
          break
      }

      this.setData({
        [`loadedTabs.${key}`]: true,
        [`tabLoading.${key}`]: false
      })
    } catch (e) {
      console.error(`加载 ${key} 数据失败:`, e)
      this.setData({
        [`tabLoading.${key}`]: false
      })
    }
  },



  // 加载球队历史比赛数据（默认按主队查询，支持切换客队）
  async loadTeamHistoryData() {
    // 查询依赖主客队名：若比赛详情尚未加载完成，先等待
    let match = this.data.match
    if (!match || !match.homeTeam || !match.awayTeam) {
      if (this._matchDetailPromise) {
        try { await this._matchDetailPromise } catch (e) {}
      }
      match = this.data.match
    }
    if (!match || !match.homeTeam) {
      this.setData({ teamHistoryData: [] })
      return
    }

    const { teamHistorySide } = this.data
    const params = teamHistorySide === 'away'
      ? { awayTeam: match.awayTeam }
      : { homeTeam: match.homeTeam }

    const res = await analysisApi.getTeamHistory(params)
    const list = Array.isArray(res) ? res : []
    // matchTime 形如 "2026-09-20T00:00:00"，展示日期部分
    // 赛果归一化：兼容 胜/平/负、主胜/平局/客胜、home/draw/away、3/1/0 等取值
    const RESULT_MAP = {
      '胜': 'home', '主胜': 'home', '主': 'home', 'home': 'home', '3': 'home',
      '平': 'draw', '平局': 'draw', 'draw': 'draw', '1': 'draw',
      '负': 'away', '客胜': 'away', '客': 'away', 'away': 'away', '0': 'away'
    }
    const RESULT_TEXT = { home: '主胜', draw: '平局', away: '客胜' }
    // 预测结果：取主胜/平局/客胜三项中赔率最低的一项，前端自行判断并高亮
    this.setData({
      teamHistoryData: list.map(item => {
        const home = parseFloat(item.homeWin)
        const draw = parseFloat(item.draw)
        const away = parseFloat(item.awayWin)
        let pick = ''
        if (!isNaN(home) && !isNaN(draw) && !isNaN(away)) {
          const min = Math.min(home, draw, away)
          if (min === home) pick = 'home'
          else if (min === draw) pick = 'draw'
          else pick = 'away'
        }
        return {
          ...item,
          _matchDate: item.matchTime ? String(item.matchTime).substring(0, 10) : '-',
          _pick: pick,
          _pickText: pick ? RESULT_TEXT[pick] : '',
          _result: item.matchResult != null && item.matchResult !== ''
            ? (RESULT_MAP[String(item.matchResult).trim()] || '') : ''
        }
      })
    })
  },

  // 切换球队历史查询队伍（主队/客队）
  onTeamHistorySideChange(e) {
    const side = e.currentTarget.dataset.side
    if (side === this.data.teamHistorySide) return
    this.setData({
      teamHistorySide: side,
      teamHistoryData: [],
      'loadedTabs.teamHistory': false
    })
    this.loadTabData('teamHistory')
  },

  // 加载排名数据
  async loadTableData(matchId) {
    try {
      const tableData = {
        total: [],
        home: [],
        away: []
      }

      // 调用API获取排名数据
      const result = await matchApi.getTableData(matchId)

      // 获取当前比赛的主客队名称用于标记
      const { match } = this.data
      const homeTeamName = (match && match.homeTeam) || ''
      const awayTeamName = (match && match.awayTeam) || ''

      if (result && Array.isArray(result)) {
        // 标记主客队的函数
        const markTeamType = (item) => {
          let teamType = ''
          // 通过队名匹配判断是主队还是客队
          if (homeTeamName && item.teamAbbrCnName && item.teamAbbrCnName.includes(homeTeamName)) {
            teamType = 'home'
          } else if (awayTeamName && item.teamAbbrCnName && item.teamAbbrCnName.includes(awayTeamName)) {
            teamType = 'away'
          } else if (homeTeamName && item.teamAbbrCnName && homeTeamName.includes(item.teamAbbrCnName)) {
            teamType = 'home'
          } else if (awayTeamName && item.teamAbbrCnName && awayTeamName.includes(item.teamAbbrCnName)) {
            teamType = 'away'
          }
          return { ...item, teamType }
        }

        // 按tableType准确分组排名数据，并标记主客队
        tableData.total = result.filter(item => item.tableType === 'total').map(markTeamType)
        tableData.home = result.filter(item => item.tableType === 'home').map(markTeamType)
        tableData.away = result.filter(item => item.tableType === 'away').map(markTeamType)

        // 每种类型的数据按排名排序
        tableData.total.sort((a, b) => (a.ranking || 999) - (b.ranking || 999))
        tableData.home.sort((a, b) => (a.ranking || 999) - (b.ranking || 999))
        tableData.away.sort((a, b) => (a.ranking || 999) - (b.ranking || 999))

        console.log('排名数据分组结果:', {
          total: tableData.total.length,
          home: tableData.home.length,
          away: tableData.away.length
        })
      }

      this.setData({
        tableData,
        tableType: 'total'
      })
    } catch (e) {
      console.error('加载排名数据失败:', e)
    }
  },

  // 切换排名类型
  onTableTypeChange(e) {
    const type = e.currentTarget.dataset.type
    this.setData({ tableType: type })
  },

  // 格式化日期
  formatDate(date) {
    return dateUtils.formatShortDateTime(date)
  },

  // 获取比赛结果样式
  getResultClass(result) {
    return matchUtils.getResultClass(result)
  },

  // 计算 xG 百分比
  calculateXgPercent(homeXg, awayXg) {
    return matchUtils.calculateXgPercent(homeXg, awayXg)
  },

  // 获取赔率变化标识
  getOddsChangeFlag(hf) {
    return matchUtils.getOddsChangeFlag(hf)
  },

  // 重试
  onRetry() {
    const { matchId } = this.data
    if (matchId) {
      this.loadMatchDetail(matchId)
    }
  },

  // 构建必发汇总三卡片数据
  buildBifaSummaryCards(list) {
    if (!list || !list.length) return null
    const home = list.find(item => item.itemName && (item.itemName.includes('主') || item.itemName === 'home'))
    const draw = list.find(item => item.itemName && (item.itemName.includes('和') || item.itemName === 'draw'))
    const away = list.find(item => item.itemName && (item.itemName.includes('客') || item.itemName === 'away'))
    return { home: home || null, draw: draw || null, away: away || null }
  },

  // 格式化必发时间值（兼容时间戳/字符串）
  formatBifaTime(val) {
    if (!val && val !== 0) return '-'
    const str = String(val)
    // 纯数字串 → 作为毫秒时间戳解析
    if (/^\d{10,13}$/.test(str)) {
      const ts = Number(str)
      const d = new Date(str.length === 10 ? ts * 1000 : ts)
      if (!isNaN(d.getTime())) {
        return dateUtils.formatShortDateTime(d)
      }
    }
    // 非纯数字串 → 用 dateUtils 尝试解析
    try {
      const result = dateUtils.formatShortDateTime(str)
      if (result && !result.includes('NaN')) return result
    } catch (e) {}
    return str
  },

  // 构建必发走势分组数据
  buildBifaTrendGrouped(list) {
    if (!list || !list.length) return []
    const map = new Map()
    list.forEach(item => {
      const rawKey = item.dataTime || ''
      const displayKey = this.formatBifaTime(rawKey)
      if (!map.has(rawKey)) {
        map.set(rawKey, { dataTime: displayKey, homeAmount: '-', drawAmount: '-', awayAmount: '-' })
      }
      const entry = map.get(rawKey)
      if (item.side && (item.side.includes('主') || item.side === 'home')) {
        entry.homeAmount = item.amount || '-'
      } else if (item.side && (item.side.includes('和') || item.side === 'draw')) {
        entry.drawAmount = item.amount || '-'
      } else if (item.side && (item.side.includes('客') || item.side === 'away')) {
        entry.awayAmount = item.amount || '-'
      }
    })
    return Array.from(map.values())
  },
})
