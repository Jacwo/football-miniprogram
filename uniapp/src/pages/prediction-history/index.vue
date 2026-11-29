<template>
  <view class="prediction-page">
    <!-- 头部 -->
    <view class="page-header">
      <view class="header-top">
        <text class="header-title">预测命中</text>
        <view class="refresh-btn" @tap="loadData">
          <text class="refresh-icon">↻</text>
          <text>刷新</text>
        </view>
      </view>
      <view class="header-sub">最近三天 · 共 {{ data ? data.totalMatches : 0 }} 场</view>
    </view>

    <!-- 加载状态 -->
    <view v-if="loading" class="loading-tip">
      <view class="loading-spinner"></view>
      <text>加载中...</text>
    </view>

    <!-- 空状态 -->
    <view v-else-if="!data || data.totalMatches === 0" class="empty-tip">
      <text class="empty-icon">📭</text>
      <text class="empty-text">最近三天暂无历史预测数据</text>
      <text class="empty-sub">仅统计已完赛且有赛果的比赛</text>
    </view>

    <!-- 数据内容 -->
    <view v-else class="content">
      <!-- 各玩法准确率汇总（最近10场） -->
      <view class="summary-card">
        <view class="summary-head">
          <text class="summary-title">最近10场 各玩法准确率</text>
          <text class="summary-range">{{ rangeText }}</text>
        </view>
        <view class="pred-summary">
          <view v-for="item in summaryItems" :key="item.key" class="pred-summary-card">
            <text class="pred-summary-label">{{ item.label }}</text>
            <text :class="['pred-summary-rate', item.accuracyRate >= 60 ? 'good' : item.accuracyRate >= 40 ? 'mid' : 'bad']">{{ item.accuracyRate }}%</text>
            <view class="pred-bar">
              <view class="pred-bar-inner" :style="{ width: item.accuracyRate + '%' }" :class="item.accuracyRate >= 60 ? 'good' : item.accuracyRate >= 40 ? 'mid' : 'bad'"></view>
            </view>
            <text class="pred-summary-sub">{{ item.correct }}/{{ item.total }}</text>
          </view>
        </view>
      </view>

      <!-- 联赛分组 tabs -->
      <view class="league-tabs-wrap">
        <scroll-view scroll-x :show-scrollbar="false" class="league-scroll" :scroll-into-view="scrollIntoView" scroll-with-animation>
          <view class="league-tabs-inner">
            <view
              v-for="(t, idx) in leagueTabs"
              :key="t.key"
              :id="'lg' + idx"
              :class="['league-tab', activeLeague === t.key ? 'active' : '']"
              @tap="onLeagueTap(t, idx)"
            >
              <text class="league-tab-name">{{ t.name }}</text>
              <text class="league-tab-count">{{ t.count }}</text>
            </view>
          </view>
        </scroll-view>
      </view>

      <!-- 比赛卡片 -->
      <view v-for="m in filteredMatches" :key="m.matchId" class="pred-match">
        <!-- 头：联赛/单关/时间 + 命中数 -->
        <view class="match-top">
          <view class="match-tags">
            <text v-if="m.leagueType || m.leagueName" class="tag league-tag">{{ m.leagueType || m.leagueName }}</text>
            <text v-if="m.singleMatch === true" class="tag single-tag">单关</text>
            <text class="match-time">{{ formatTime(m.matchTime) }}</text>
          </view>
          <text :class="['hit-rate', hitInfo(m).cls]">{{ hitInfo(m).text }}</text>
        </view>

        <!-- 对阵 + 比分 -->
        <view class="match-main">
          <view class="team">
            <text class="team-name">{{ m.homeTeam }}</text>
            <text v-if="m.homeRank" class="team-rank">排名 {{ m.homeRank }}</text>
          </view>
          <view class="score-box">
            <text class="score">{{ m.actualScore || '-' }}</text>
            <text v-if="m.actualHalfScore" class="half">半场 {{ m.actualHalfScore }}</text>
          </view>
          <view class="team team-away">
            <text class="team-name">{{ m.awayTeam }}</text>
            <text v-if="m.awayRank" class="team-rank">排名 {{ m.awayRank }}</text>
          </view>
        </view>

        <!-- 赔率 -->
        <view v-if="m.odds" class="odds-line">
          <text class="odds-item">胜 {{ m.odds.homeWin || '-' }}</text>
          <text class="odds-item">平 {{ m.odds.draw || '-' }}</text>
          <text class="odds-item">负 {{ m.odds.awayWin || '-' }}</text>
          <text v-if="m.odds.goalLine" class="odds-item">让({{ m.odds.goalLine }}) {{ m.odds.handicapHomeWin || '-' }}/{{ m.odds.handicapDraw || '-' }}/{{ m.odds.handicapAwayWin || '-' }}</text>
        </view>

        <!-- 5 玩法预测核对 -->
        <view class="pred-grid">
          <view v-for="item in summaryItems" :key="item.key" :class="['pred-tile', tileClass(m, item.key)]">
            <text class="tile-label">{{ item.label }}</text>
            <text class="tile-pred">{{ getItem(m, item.key, 'predicted') }}</text>
            <text class="tile-actual">实际 {{ getItem(m, item.key, 'actual') }}</text>
          </view>
        </view>
      </view>
      <view class="safe-bottom"></view>
    </view>
  </view>
</template>

<script>
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import * as analysisApi from '@/api/analysis'

// 5 个玩法固定展示顺序
const PREDICT_ITEM_META = [
  { key: 'score', label: '比分' },
  { key: 'result', label: '胜平负' },
  { key: 'letResult', label: '让球' },
  { key: 'totalGoals', label: '总进球' },
  { key: 'halfFull', label: '半全场' },
]

// 联赛优先排序：欧冠-英超-德甲-西甲-法甲-意甲 在前，其余按场次数量降序
const PRIORITY_LEAGUES = ['欧冠', '英超', '德甲', '西甲', '法甲', '意甲']

export default {
  setup() {
    const data = ref(null)
    const loading = ref(true)
    const rangeText = ref('-')
    const activeLeague = ref('all')
    const scrollIntoView = ref('')

    const summaryItems = computed(() => PREDICT_ITEM_META.map(meta => {
      const s = (data.value && data.value.summary && data.value.summary[meta.key]) || {}
      return { ...meta, total: s.total || 0, correct: s.correct || 0, accuracyRate: s.accuracyRate || 0 }
    }))

    // 按联赛类型分组 tabs："全部"固定最前，五大联赛+欧冠次之，其余按场次降序
    const leagueTabs = computed(() => {
      const matches = (data.value && data.value.matches) || []
      const map = {}
      matches.forEach(m => {
        const name = m.leagueType || m.leagueName || '其他'
        map[name] = (map[name] || 0) + 1
      })
      const names = Object.keys(map)
      names.sort((a, b) => {
        const pa = PRIORITY_LEAGUES.indexOf(a)
        const pb = PRIORITY_LEAGUES.indexOf(b)
        if (pa !== -1 && pb !== -1) return pa - pb
        if (pa !== -1) return -1
        if (pb !== -1) return 1
        return map[b] - map[a]
      })
      return [
        { key: 'all', name: '全部', count: matches.length },
        ...names.map(name => ({ key: name, name, count: map[name] }))
      ]
    })

    // 点击 tab 后滑动使其可见
    function onLeagueTap(t, idx) {
      activeLeague.value = t.key
      scrollIntoView.value = 'lg' + idx
    }

    const filteredMatches = computed(() => {
      const matches = (data.value && data.value.matches) || []
      if (activeLeague.value === 'all') return matches
      return matches.filter(m => {
        const name = m.leagueType || m.leagueName || '其他'
        return name === activeLeague.value
      })
    })

    async function loadData() {
      loading.value = true
      try {
        // 不传参：服务端默认统计最近三天内最近10场
        const res = await analysisApi.checkPrediction()
        data.value = res || null
        const start = (res && (res.startDate || res.date)) || ''
        const end = (res && res.endDate) || ''
        rangeText.value = start && end ? `${start} ~ ${end}` : (start || end || '-')
        // 数据刷新后重置到"全部"
        activeLeague.value = 'all'
      } catch (e) {
        data.value = null
      } finally {
        loading.value = false
      }
    }

    onShow(() => {
      // 同步自定义 tabBar 选中状态
      // #ifdef MP-WEIXIN
      const pages = getCurrentPages()
      const curPage = pages[pages.length - 1]
      if (curPage && typeof curPage.getTabBar === 'function' && curPage.getTabBar()) {
        curPage.getTabBar().setData({ selectedPath: '/pages/prediction-history/index' })
      }
      // #endif
      loadData()
    })

    function getItem(m, key, field) {
      const item = m && m[key]
      return (item && item[field] != null) ? item[field] : '-'
    }
    function tileClass(m, key) {
      const c = m && m[key] && m[key].correct
      return c === true ? 'ok' : c === false ? 'bad' : 'na'
    }
    // 单场命中统计：5 个玩法中 correct 非 null 的命中数
    function hitInfo(m) {
      let valid = 0
      let correct = 0
      PREDICT_ITEM_META.forEach(({ key }) => {
        const c = m && m[key] && m[key].correct
        if (c != null) {
          valid++
          if (c === true) correct++
        }
      })
      if (valid === 0) return { text: '5项均无预测', cls: 'none' }
      const ratio = correct / valid
      return {
        text: `命中 ${correct}/${valid}`,
        cls: ratio >= 0.6 ? 'good' : ratio > 0 ? 'mid' : 'bad',
      }
    }
    function formatTime(t) {
      if (!t) return '-'
      const d = new Date(String(t).replace('T', ' ').replace(/-/g, '/'))
      if (isNaN(d.getTime())) return t
      return `${d.getMonth() + 1}-${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
    }

    return {
      data, loading, rangeText, activeLeague, scrollIntoView, summaryItems, leagueTabs, filteredMatches,
      loadData, onLeagueTap, getItem, tileClass, hitInfo, formatTime,
    }
  },
}
</script>

<style scoped>
.prediction-page {
  min-height: 100vh;
  background: #f2f5fa;
  padding-bottom: 20rpx;
}

/* 头部 */
.page-header {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 36rpx 32rpx 44rpx;
  display: flex;
  flex-direction: column;
  gap: 10rpx;
  border-radius: 0 0 32rpx 32rpx;
}
.header-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.header-title {
  font-size: 40rpx;
  font-weight: 800;
  color: #fff;
  letter-spacing: 2rpx;
}
.refresh-btn {
  display: flex;
  align-items: center;
  gap: 6rpx;
  font-size: 22rpx;
  color: #fff;
  padding: 8rpx 22rpx;
  background: rgba(255, 255, 255, 0.2);
  border: 1rpx solid rgba(255, 255, 255, 0.4);
  border-radius: 26rpx;
}
.refresh-btn:active {
  opacity: 0.7;
}
.refresh-icon {
  font-size: 24rpx;
}
.header-sub {
  font-size: 22rpx;
  color: rgba(255, 255, 255, 0.85);
}

.content {
  padding: 24rpx;
}

/* 汇总卡片 */
.summary-card {
  background: #fff;
  border-radius: 24rpx;
  padding: 26rpx 24rpx;
  box-shadow: 0 6rpx 24rpx rgba(31, 45, 97, 0.08);
  margin-bottom: 24rpx;
}
.summary-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 22rpx;
}
.summary-title {
  font-size: 28rpx;
  font-weight: 700;
  color: #1f2d61;
}
.summary-range {
  font-size: 20rpx;
  color: #aaa;
}
.pred-summary {
  display: flex;
  gap: 12rpx;
}
.pred-summary-card {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
}
.pred-summary-label {
  font-size: 20rpx;
  color: #888;
}
.pred-summary-rate {
  font-size: 32rpx;
  font-weight: 800;
  color: #333;
  line-height: 1;
}
.pred-summary-rate.good { color: #e64340; }
.pred-summary-rate.mid { color: #f59e0b; }
.pred-summary-rate.bad { color: #52a352; }
.pred-bar {
  width: 100%;
  height: 8rpx;
  background: #eef1f6;
  border-radius: 4rpx;
  overflow: hidden;
}
.pred-bar-inner {
  height: 100%;
  border-radius: 4rpx;
  transition: width 0.4s ease;
}
.pred-bar-inner.good { background: linear-gradient(90deg, #ff7a72, #e64340); }
.pred-bar-inner.mid { background: linear-gradient(90deg, #fbbf24, #f59e0b); }
.pred-bar-inner.bad { background: linear-gradient(90deg, #8fd694, #52a352); }
.pred-summary-sub {
  font-size: 18rpx;
  color: #b0b6c3;
}

/* 联赛 tabs */
.league-tabs-wrap {
  margin-bottom: 20rpx;
}
.league-scroll {
  white-space: nowrap;
}
.league-tabs-inner {
  display: inline-flex;
  gap: 14rpx;
  padding: 4rpx 2rpx;
}
.league-tab {
  display: inline-flex;
  align-items: center;
  gap: 8rpx;
  padding: 12rpx 26rpx;
  background: #fff;
  border-radius: 30rpx;
  box-shadow: 0 4rpx 14rpx rgba(31, 45, 97, 0.06);
  transition: all 0.25s;
}
.league-tab.active {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  box-shadow: 0 6rpx 18rpx rgba(102, 126, 234, 0.35);
}
.league-tab-name {
  font-size: 24rpx;
  color: #555;
  font-weight: 600;
}
.league-tab.active .league-tab-name {
  color: #fff;
}
.league-tab-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 32rpx;
  height: 32rpx;
  padding: 0 8rpx;
  box-sizing: border-box;
  font-size: 18rpx;
  font-weight: 700;
  color: #555f78;
  background: #f2f5fa;
  border-radius: 50%;
}
.league-tab.active .league-tab-count {
  color: #1f2d61;
  background: #fff;
}

/* 比赛卡片 */
.pred-match {
  background: #fff;
  border-radius: 24rpx;
  padding: 24rpx;
  box-shadow: 0 6rpx 24rpx rgba(31, 45, 97, 0.08);
  margin-bottom: 20rpx;
}
.match-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 18rpx;
}
.match-tags {
  display: flex;
  align-items: center;
  gap: 10rpx;
}
.tag {
  font-size: 20rpx;
  padding: 4rpx 14rpx;
  border-radius: 8rpx;
}
.league-tag {
  color: #667eea;
  background: rgba(102, 126, 234, 0.1);
  font-weight: 600;
}
.single-tag {
  color: #ff6a88;
  border: 1rpx solid rgba(255, 106, 136, 0.5);
}
.match-time {
  font-size: 20rpx;
  color: #a5abc0;
}
.hit-rate {
  font-size: 22rpx;
  font-weight: 700;
  padding: 6rpx 16rpx;
  border-radius: 20rpx;
}
.hit-rate.good { color: #e64340; background: rgba(230, 67, 64, 0.08); }
.hit-rate.mid { color: #f59e0b; background: rgba(245, 158, 11, 0.1); }
.hit-rate.bad { color: #52a352; background: rgba(82, 163, 82, 0.1); }
.hit-rate.none { color: #a5abc0; background: #f2f5fa; }

/* 对阵 */
.match-main {
  display: flex;
  align-items: center;
  margin-bottom: 16rpx;
}
.team {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
  min-width: 0;
}
.team-away {
  align-items: flex-end;
}
.team-name {
  font-size: 28rpx;
  font-weight: 700;
  color: #1f2d61;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}
.team-rank {
  font-size: 18rpx;
  color: #b0b6c3;
}
.score-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2rpx;
  padding: 0 24rpx;
}
.score {
  font-size: 44rpx;
  font-weight: 800;
  color: #667eea;
  line-height: 1.1;
  letter-spacing: 2rpx;
}
.half {
  font-size: 18rpx;
  color: #b0b6c3;
}

/* 赔率 */
.odds-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8rpx 18rpx;
  padding: 12rpx 16rpx;
  background: #f7f9fd;
  border-radius: 14rpx;
  margin-bottom: 16rpx;
}
.odds-item {
  font-size: 20rpx;
  color: #8a90a5;
}

/* 预测核对格子 */
.pred-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 10rpx;
}
.pred-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4rpx;
  padding: 12rpx 4rpx;
  border-radius: 14rpx;
  min-width: 0;
}
.pred-tile.ok { background: rgba(230, 67, 64, 0.08); }
.pred-tile.bad { background: rgba(82, 163, 82, 0.1); }
.pred-tile.na { background: #f2f5fa; }
.tile-label {
  font-size: 18rpx;
  color: #a5abc0;
}
.tile-pred {
  font-size: 22rpx;
  font-weight: 700;
  color: #1f2d61;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}
.pred-tile.ok .tile-pred { color: #e64340; }
.pred-tile.bad .tile-pred { color: #52a352; }
.tile-actual {
  font-size: 16rpx;
  color: #b0b6c3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}

/* 加载/空状态 */
.loading-tip {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 160rpx 0;
  gap: 16rpx;
  font-size: 26rpx;
  color: #999;
}
.loading-spinner {
  width: 48rpx;
  height: 48rpx;
  border: 4rpx solid #e5e9f2;
  border-top-color: #667eea;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin {
  to { transform: rotate(360deg); }
}
.empty-tip {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 160rpx 40rpx 0;
  gap: 12rpx;
}
.empty-icon {
  font-size: 72rpx;
  margin-bottom: 8rpx;
}
.empty-text {
  font-size: 28rpx;
  color: #555;
  font-weight: 600;
}
.empty-sub {
  font-size: 22rpx;
  color: #b0b6c3;
}

.safe-bottom {
  height: calc(env(safe-area-inset-bottom) + 140rpx);
}
</style>
