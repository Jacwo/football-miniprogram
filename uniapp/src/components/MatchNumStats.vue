<template>
  <view class="num-stats-panel">
    <!-- 功能说明 -->
    <view class="panel-desc">
      <text class="desc-text">历史同场次数据分析：统计相同编号（如周五001）近六个月的赛果与AI预测表现</text>
    </view>

    <!-- 加载中 -->
    <view v-if="loading" class="panel-loading">
      <view class="loading-spinner"></view>
      <text class="loading-text">加载中...</text>
    </view>

    <!-- 错误 -->
    <view v-else-if="error" class="panel-error">
      <text class="error-text">{{ error }}</text>
      <view class="retry-btn" @tap="loadStats">重试</view>
    </view>

    <!-- 无数据 -->
    <view v-else-if="!stats" class="panel-empty">
      <text>暂无统计数据</text>
    </view>

    <!-- 统计内容 -->
    <view v-else class="stats-content">
      <!-- 概览卡片 -->
      <view class="stat-card overview-card">
        <view class="overview-title-row">
          <text class="card-title">近六个月赛果统计</text>
          <text class="num-badge">{{ stats.matchNumStr }}</text>
        </view>
        <view class="overview-row">
          <view class="overview-item">
            <text class="ov-num">{{ stats.totalCount }}</text>
            <text class="ov-label">已完赛</text>
          </view>
          <view class="overview-divider"></view>
          <view class="overview-item">
            <text class="ov-num">{{ stats.aiPredictCount }}</text>
            <text class="ov-label">AI预测</text>
          </view>
          <view class="overview-divider"></view>
          <view class="overview-item">
            <text class="ov-num highlight">{{ stats.aiHitRate || '-' }}</text>
            <text class="ov-label">AI命中率</text>
          </view>
        </view>
      </view>

      <!-- 开奖分布 -->
      <view class="stat-card">
        <text class="card-title">赛果胜平负分布</text>
        <view class="dist-row" v-for="d in distribution" :key="d.key">
          <text class="dist-label" :class="d.key">{{ d.label }}</text>
          <view class="dist-bar-track">
            <view class="dist-bar" :class="d.key" :style="{ width: d.pct + '%' }"></view>
          </view>
          <text class="dist-value">{{ d.count }}场 ({{ d.pctText }})</text>
        </view>
      </view>

      <!-- 近10场趋势 -->
      <view class="stat-card">
        <text class="card-title">近10场赛果与AI预测</text>
        <view v-if="!trendList.length" class="trend-empty">
          <text>暂无趋势数据</text>
        </view>
        <view
          v-else
          v-for="(item, i) in trendList"
          :key="item.matchId || i"
          class="trend-item"
        >
          <view class="trend-left">
            <view class="trend-meta">
              <text class="trend-league">{{ item.leagueAbbName }}</text>
              <text class="trend-date">{{ item.matchDate }} {{ item.matchTime }}</text>
            </view>
            <view class="trend-teams">
              <text class="trend-team" :class="{ winner: item.actualResult === '主胜' }">{{ item.homeTeamAbbName }}</text>
              <text class="trend-vs">VS</text>
              <text class="trend-team" :class="{ winner: item.actualResult === '客胜' }">{{ item.awayTeamAbbName }}</text>
              <text class="trend-score">{{ item.fullScore }}</text>
            </view>
          </view>
          <view class="trend-right">
            <view class="result-badges">
              <text class="result-badge actual">{{ item.actualResult }}</text>
              <text class="result-badge ai" :class="{ miss: item.hit === false }">
                AI:{{ item.aiResult || '无' }}
              </text>
            </view>
            <view v-if="item.hit === true" class="hit-icon hit">✓</view>
            <view v-else-if="item.hit === false" class="hit-icon miss">✗</view>
            <view v-else class="hit-icon none">-</view>
          </view>
        </view>
      </view>

      <view class="panel-disclaimer">
        <text>统计范围：该编号近六个月已完赛场次；命中率为命中场数 / 有AI预测场数</text>
      </view>
    </view>
  </view>
</template>

<script>
import { ref, computed, watch } from 'vue'
import { getMatchNumStats } from '@/api/match'

export default {
  name: 'MatchNumStats',
  props: {
    matchNumStr: { type: String, default: '' }
  },
  setup(props) {
    const stats = ref(null)
    const loading = ref(false)
    const error = ref(null)
    let loadedKey = ''

    const distribution = computed(() => {
      const s = stats.value
      if (!s) return []
      const total = s.totalCount || 0
      const build = (key, label, count) => {
        const pct = total > 0 ? (count / total) * 100 : 0
        return { key, label, count, pct, pctText: total > 0 ? Math.round(pct) + '%' : '-' }
      }
      return [
        build('home', '主胜', s.homeWinCount || 0),
        build('draw', '平局', s.drawCount || 0),
        build('away', '客胜', s.awayWinCount || 0)
      ]
    })

    const trendList = computed(() => {
      const t = stats.value?.trend
      return Array.isArray(t) ? t : []
    })

    async function loadStats() {
      const numStr = props.matchNumStr
      if (!numStr) return
      loading.value = true
      error.value = null
      try {
        const res = await getMatchNumStats(numStr)
        stats.value = res || null
        loadedKey = numStr
      } catch (e) {
        error.value = e.message || '加载失败'
      } finally {
        loading.value = false
      }
    }

    watch(() => props.matchNumStr, (val) => {
      if (val && loadedKey !== val) loadStats()
    }, { immediate: true })

    return { stats, loading, error, distribution, trendList, loadStats }
  }
}
</script>

<style scoped>
.num-stats-panel {
  padding: 8rpx 0 24rpx;
}

/* 功能说明小字 */
.panel-desc {
  padding: 4rpx 32rpx 12rpx;
}

.desc-text {
  font-size: 20rpx;
  color: #999;
  line-height: 1.6;
}

/* 加载/错误/空状态 */
.panel-loading,
.panel-error,
.panel-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 160rpx 40rpx;
  gap: 24rpx;
}

.loading-spinner {
  width: 56rpx;
  height: 56rpx;
  border: 4rpx solid #f0f0f0;
  border-top-color: #667eea;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.loading-text,
.panel-empty text {
  font-size: 26rpx;
  color: #999;
}

.error-text {
  font-size: 26rpx;
  color: #666;
}

.retry-btn {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
  padding: 14rpx 56rpx;
  border-radius: 32rpx;
  font-size: 26rpx;
}

/* 卡片 */
.stats-content {
  padding: 0 24rpx;
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.stat-card {
  background: #fff;
  border-radius: 16rpx;
  padding: 24rpx;
  box-shadow: 0 4rpx 20rpx rgba(0, 0, 0, 0.05);
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.card-title {
  font-size: 26rpx;
  color: #333;
  font-weight: 600;
}

.overview-card {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.overview-card .card-title {
  color: rgba(255, 255, 255, 0.9);
}

.overview-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.num-badge {
  font-size: 22rpx;
  color: #fff;
  background: rgba(255, 255, 255, 0.2);
  padding: 4rpx 16rpx;
  border-radius: 20rpx;
}

.overview-row {
  display: flex;
  align-items: center;
  justify-content: space-around;
}

.overview-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
}

.ov-num {
  font-size: 40rpx;
  font-weight: 700;
  color: #fff;
  font-family: -apple-system, 'Helvetica Neue', sans-serif;
}

.ov-num.highlight {
  color: #ffd700;
}

.ov-label {
  font-size: 22rpx;
  color: rgba(255, 255, 255, 0.75);
}

.overview-divider {
  width: 1rpx;
  height: 48rpx;
  background: rgba(255, 255, 255, 0.25);
}

/* 开奖分布 */
.dist-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.dist-label {
  width: 64rpx;
  font-size: 24rpx;
  font-weight: 600;
  text-align: center;
}

.dist-label.home { color: #e02020; }
.dist-label.draw { color: #1890ff; }
.dist-label.away { color: #52c41a; }

.dist-bar-track {
  flex: 1;
  height: 14rpx;
  background: #f0f2f5;
  border-radius: 7rpx;
  overflow: hidden;
}

.dist-bar {
  height: 100%;
  border-radius: 7rpx;
  transition: width 0.3s ease;
}

.dist-bar.home { background: #e02020; }
.dist-bar.draw { background: #1890ff; }
.dist-bar.away { background: #52c41a; }

.dist-value {
  width: 150rpx;
  font-size: 22rpx;
  color: #666;
  text-align: right;
  font-family: -apple-system, 'Helvetica Neue', sans-serif;
}

/* 趋势列表 */
.trend-empty {
  text-align: center;
  padding: 32rpx 0;
  font-size: 24rpx;
  color: #999;
}

.trend-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20rpx 0;
  border-bottom: 1rpx solid #f5f5f5;
}

.trend-item:last-child {
  border-bottom: none;
  padding-bottom: 4rpx;
}

.trend-left {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
  flex: 1;
  min-width: 0;
}

.trend-meta {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.trend-league {
  font-size: 20rpx;
  color: #fff;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 2rpx 12rpx;
  border-radius: 8rpx;
  flex-shrink: 0;
}

.trend-date {
  font-size: 20rpx;
  color: #999;
}

.trend-teams {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.trend-team {
  font-size: 25rpx;
  color: #333;
  max-width: 200rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.trend-team.winner {
  color: #e02020;
  font-weight: 700;
}

.trend-vs {
  font-size: 18rpx;
  color: #bbb;
  font-weight: 600;
  letter-spacing: 1rpx;
  flex-shrink: 0;
}

.trend-score {
  font-size: 22rpx;
  color: #667eea;
  font-weight: 700;
  font-family: -apple-system, 'Helvetica Neue', sans-serif;
  background: rgba(102, 126, 234, 0.08);
  padding: 2rpx 14rpx;
  border-radius: 16rpx;
  margin-left: 6rpx;
  flex-shrink: 0;
}

.trend-right {
  display: flex;
  align-items: center;
  gap: 12rpx;
  flex-shrink: 0;
}

.result-badges {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6rpx;
}

.result-badge {
  font-size: 20rpx;
  padding: 2rpx 12rpx;
  border-radius: 16rpx;
}

.result-badge.actual {
  color: #e02020;
  background: rgba(224, 32, 32, 0.1);
}

.result-badge.ai {
  color: #667eea;
  background: rgba(102, 126, 234, 0.1);
}

.result-badge.ai.miss {
  color: #999;
  background: #f5f5f5;
}

.hit-icon {
  width: 40rpx;
  height: 40rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24rpx;
  font-weight: 700;
}

.hit-icon.hit {
  background: rgba(82, 196, 26, 0.15);
  color: #52c41a;
}

.hit-icon.miss {
  background: rgba(255, 77, 79, 0.15);
  color: #ff4d4f;
}

.hit-icon.none {
  background: #f5f5f5;
  color: #bbb;
}

.panel-disclaimer {
  text-align: center;
  font-size: 20rpx;
  color: #bbb;
  padding: 8rpx 0 16rpx;
}
</style>
