<template>
  <view class="trend-panel">
    <view v-if="loading" class="loading-tip">
      <view class="loading-spinner small"></view>
      <text>加载中...</text>
    </view>
    <view v-else-if="error" class="empty-tip">
      <text>{{ error }}</text>
    </view>
    <view v-else-if="!trendData" class="empty-tip">
      <text>暂无趋势分析数据</text>
    </view>
    <view v-else class="trend-content">
      <!-- 主/客队视角切换 -->
      <view class="trend-switcher">
        <view :class="['type-btn', { active: trendTeamType === 'home' }]" @tap="onTrendTeamChange('home')">
          <text>主队视角</text>
        </view>
        <view :class="['type-btn', { active: trendTeamType === 'away' }]" @tap="onTrendTeamChange('away')">
          <text>客队视角</text>
        </view>
      </view>

      <!-- 本场趋势卡片 -->
      <view class="trend-card">
        <view class="trend-card-header">
          <text class="trend-card-title">本场{{ trendSideLabel }}赔率趋势</text>
          <view :class="['trend-badge', trendClass(trendData.currentTrend.trend)]">
            <text>{{ trendData.currentTrend.trendDesc }}</text>
          </view>
        </view>
        <view class="trend-odds-row">
          <view class="odds-point">
            <text class="odds-point-label">首赔率</text>
            <text class="odds-point-value">{{ trendData.currentTrend.firstOdds }}</text>
          </view>
          <view :class="['trend-arrow', trendClass(trendData.currentTrend.trend)]">
            <text class="trend-arrow-icon">{{ trendData.currentTrend.changeRate > 0 ? '↑' : (trendData.currentTrend.changeRate < 0 ? '↓' : '→') }}</text>
            <text class="trend-arrow-rate">{{ formatSign(trendData.currentTrend.changeRate) }}%</text>
          </view>
          <view class="odds-point">
            <text class="odds-point-label">末赔率</text>
            <text class="odds-point-value">{{ trendData.currentTrend.lastOdds }}</text>
          </view>
        </view>
        <view class="trend-meta">
          <text class="trend-meta-item">上升占比 {{ trendData.currentTrend.riseRatio }}%</text>
          <text class="trend-meta-item">采样点 {{ trendData.currentTrend.pointCount }}</text>
          <text class="trend-meta-item">跳过 {{ trendData.skippedCount || 0 }} 场</text>
        </view>
        <view class="trend-sub-row">
          <view :class="['trend-chip', trendClass(trendData.currentTrend.drawTrend)]">
            <text>平局 {{ trendLabel(trendData.currentTrend.drawTrend) }}</text>
          </view>
          <view v-if="trendOtherTrend" :class="['trend-chip', trendClass(trendOtherTrend)]">
            <text>{{ trendOtherLabel }} {{ trendLabel(trendOtherTrend) }}</text>
          </view>
        </view>
      </view>

      <!-- 赔率走势图 -->
      <view v-if="trendChartPoints.length > 0" class="trend-card chart-card">
        <text class="trend-card-title">赔率走势（{{ trendSideLabel }}）</text>
        <view class="chart-area">
          <view class="chart-layer">
            <view class="chart-grid">
              <view v-for="i in 3" :key="i" class="chart-grid-line" :style="{ top: (i * 25) + '%' }"></view>
            </view>
            <view
              v-for="(s, idx) in trendChartSegments"
              :key="'seg-' + idx"
              class="chart-line"
              :class="{ falling: s.slope < 0 }"
              :style="{
                left: s.x + '%',
                top: s.y + '%',
                width: s.len + 'rpx',
                transform: 'rotate(' + s.angle + 'deg)'
              }"
            ></view>
          </view>
        </view>
        <view class="chart-time-row">
          <text>{{ trendChartPoints[0].time }}</text>
          <text>{{ trendChartPoints[trendChartPoints.length - 1].time }}</text>
        </view>
      </view>

      <!-- 统计与预测 -->
      <view class="trend-card">
        <view class="trend-card-header">
          <text class="trend-card-title">同趋势赛果统计</text>
          <text class="sample-count">样本 {{ trendData.statistics.sampleCount }} 场</text>
        </view>
        <view class="predict-row">
          <view class="predict-badge" :class="resultClass(trendData.statistics.predictedResult)">
            <text class="predict-label">预测结果</text>
            <text class="predict-value">{{ trendData.statistics.predictedResultDesc }}</text>
          </view>
          <view class="confidence-badge">
            <text>置信度：{{ trendData.statistics.confidence }}</text>
          </view>
        </view>
        <view class="pct-bars">
          <view v-for="bar in trendPctBars" :key="bar.key" class="pct-row">
            <text class="pct-label">{{ bar.label }}</text>
            <view class="pct-track">
              <view :class="['pct-fill', bar.cls]" :style="{ width: bar.pct + '%' }"></view>
            </view>
            <text class="pct-text">{{ bar.count }}场 {{ bar.pct }}%</text>
          </view>
        </view>
        <view v-if="trendData.statistics.impliedProbText" class="implied-prob">
          <text>{{ trendData.statistics.impliedProbText }}</text>
        </view>
        <view v-if="trendData.statistics.conclusion" class="conclusion">
          <text>{{ trendData.statistics.conclusion }}</text>
        </view>
      </view>

      <!-- 历史比赛 -->
      <view v-if="trendData.historyMatches && trendData.historyMatches.length" class="trend-card">
        <text class="trend-card-title">近期历史比赛</text>
        <view
          v-for="m in trendData.historyMatches"
          :key="m.matchId"
          class="history-item"
          :class="{ dim: !m.sameTrend }"
        >
          <view class="history-top">
            <text class="history-date">{{ m.matchDate }}</text>
            <view class="venue-chip"><text>{{ m.venue }}</text></view>
            <text class="history-teams">{{ m.homeTeam }} vs {{ m.awayTeam }}</text>
            <view :class="['result-badge', resultClass(m.actualResult)]">
              <text>{{ m.actualResultDesc }}</text>
            </view>
          </view>
          <view class="history-bottom">
            <view :class="['trend-chip small', trendClass(m.oddsTrend)]">
              <text>{{ m.oddsTrendDesc }}</text>
            </view>
            <text class="history-change">{{ formatSign(m.homeOddsChangeRate) }}%</text>
            <text class="history-score">比分 {{ m.actualScore }}</text>
            <text v-if="m.sameTrend" class="same-tag">同趋势</text>
          </view>
        </view>
      </view>

      <view class="trend-disclaimer">
        <text>统计口径：{{ trendData.queryTeam }} · 统计结果为历史频率，不构成投注建议</text>
      </view>
    </view>
  </view>
</template>

<script>
import { ref, computed, onMounted } from 'vue'
import * as analysisApi from '@/api/analysis'

export default {
  name: 'OddsTrendPanel',
  props: {
    matchId: { type: [String, Number], required: true }
  },
  setup(props) {
    const trendData = ref(null)
    const trendTeamType = ref('home')
    const loading = ref(true)
    const error = ref(null)

    // 视角自适应：主队视角分析主胜赔率，客队视角分析客胜赔率
    const trendSideLabel = computed(() => trendTeamType.value === 'home' ? '主胜' : '客胜')
    const trendOddsField = computed(() => trendTeamType.value === 'home' ? 'homeOdds' : 'awayOdds')
    const trendOtherLabel = computed(() => trendTeamType.value === 'home' ? '客胜' : '主胜')
    const trendOtherTrend = computed(() => {
      const t = trendData.value && trendData.value.currentTrend
      if (!t) return null
      return trendTeamType.value === 'home' ? (t.awayTrend || null) : (t.homeTrend || null)
    })

    // 赔率走势图点位（视角对应胜平赔率归一化到 0~100）
    const trendChartPoints = computed(() => {
      const pts = (trendData.value && trendData.value.currentOddsPoints) || []
      const field = trendOddsField.value
      const odds = pts.map(p => p[field]).filter(v => v != null)
      if (odds.length === 0) return []
      const min = Math.min(...odds)
      const max = Math.max(...odds)
      const range = (max - min) || 1
      return pts.map((p, i) => ({
        x: pts.length === 1 ? 50 : (i / (pts.length - 1)) * 100,
        y: 100 - ((p[field] - min) / range) * 100,
        odds: p[field],
        time: String(p.time || '').slice(5, 16)
      }))
    })

    // ===== 折线图几何计算 =====
    // 固定 rpx 坐标系（与 .chart-layer 尺寸一致），不依赖 DOM 测量；
    // rpx 横纵等比缩放，因此用 rpx 计算的旋转角度在真实屏幕上同样成立
    const CHART_W = 654
    const CHART_H = 200

    // 相邻采样点连线段：长度用 rpx，角度按 rpx 空间计算
    const trendChartSegments = computed(() => {
      const pts = trendChartPoints.value
      if (pts.length < 2) return []
      const segs = []
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i]
        const b = pts[i + 1]
        const dx = (b.x - a.x) / 100 * CHART_W
        const dy = (b.y - a.y) / 100 * CHART_H
        const len = Math.sqrt(dx * dx + dy * dy)
        segs.push({
          x: a.x,
          y: a.y,
          len,
          angle: Math.atan2(dy, dx) * 180 / Math.PI,
          slope: dy
        })
      }
      return segs
    })

    // 统计占比条形数据
    const trendPctBars = computed(() => {
      const s = trendData.value && trendData.value.statistics
      if (!s) return []
      return [
        { key: 'home', label: '主胜', count: s.homeWinCount || 0, pct: Math.min(s.homeWinPct || 0, 100), cls: 'h' },
        { key: 'draw', label: '平局', count: s.drawCount || 0, pct: Math.min(s.drawPct || 0, 100), cls: 'd' },
        { key: 'away', label: '客胜', count: s.awayWinCount || 0, pct: Math.min(s.awayWinPct || 0, 100), cls: 'a' },
      ]
    })

    // 趋势样式/文案
    function trendClass(trend) {
      const map = { RISING: 'rising', FALLING: 'falling', STABLE: 'stable', FLUCTUATING: 'fluctuating' }
      return map[trend] || 'stable'
    }

    function trendLabel(trend) {
      const map = { RISING: '上升', FALLING: '下降', STABLE: '稳定', FLUCTUATING: '震荡' }
      return map[trend] || trend || '-'
    }

    function resultClass(r) {
      const map = { H: 'h', D: 'd', A: 'a' }
      return map[r] || ''
    }

    function formatSign(val) {
      return (val > 0 ? '+' : '') + val
    }

    async function load() {
      if (!props.matchId) return
      loading.value = true
      error.value = null
      try {
        const data = await analysisApi.getOddsTrendAnalysis(props.matchId, { teamType: trendTeamType.value })
        trendData.value = data || null
      } catch (e) {
        error.value = e.message || '加载失败'
      } finally {
        loading.value = false
      }
    }

    // 切换主/客队视角并重新加载
    async function onTrendTeamChange(type) {
      if (trendTeamType.value === type) return
      trendTeamType.value = type
      await load()
    }

    onMounted(load)

    return {
      trendData, trendTeamType, loading, error,
      trendSideLabel, trendOtherLabel, trendOtherTrend,
      trendChartPoints, trendChartSegments, trendPctBars,
      onTrendTeamChange, trendClass, trendLabel, resultClass, formatSign,
    }
  },
}
</script>

<style scoped>
.trend-panel {
  display: block;
}

.loading-tip,
.empty-tip {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 60rpx 24rpx;
  color: #a5a8b3;
  font-size: 26rpx;
  gap: 12rpx;
}

.loading-spinner {
  width: 60rpx;
  height: 60rpx;
  border: 4rpx solid #f0f0f0;
  border-top-color: #667eea;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

.loading-spinner.small {
  width: 32rpx;
  height: 32rpx;
  border-width: 3rpx;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.trend-content {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.trend-switcher {
  display: flex;
  gap: 12rpx;
}

.trend-switcher .type-btn {
  flex: 1;
  text-align: center;
  padding: 14rpx 0;
  background: #fff;
  border-radius: 12rpx;
  font-size: 26rpx;
  color: #666;
  font-weight: 600;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.04);
  transition: all 0.25s ease;
}

.trend-switcher .type-btn.active {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
  box-shadow: 0 4rpx 12rpx rgba(102, 126, 234, 0.32);
}

.trend-card {
  background: #fff;
  border-radius: 20rpx;
  padding: 24rpx;
  box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.05);
  display: flex;
  flex-direction: column;
}

.trend-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20rpx;
}

.trend-card-title {
  font-size: 28rpx;
  font-weight: 700;
  color: #2b2f3a;
}

.sample-count {
  font-size: 22rpx;
  color: #a5a8b3;
}

/* 趋势徽章与 chips：升红、降绿、稳灰、震荡橙 */
.trend-badge,
.trend-chip {
  display: inline-flex;
  align-items: center;
  padding: 8rpx 20rpx;
  border-radius: 24rpx;
  font-size: 24rpx;
  font-weight: 600;
  background: #f0f2f8;
  color: #8a93a6;
}

.trend-chip.small {
  padding: 4rpx 14rpx;
  font-size: 20rpx;
}

.trend-badge.rising, .trend-chip.rising { background: #fff1ec; color: #ff6b5b; }
.trend-badge.falling, .trend-chip.falling { background: #e8f7e9; color: #3fb564; }
.trend-badge.stable, .trend-chip.stable { background: #f0f2f8; color: #8a93a6; }
.trend-badge.fluctuating, .trend-chip.fluctuating { background: #fff5e5; color: #ff9f43; }

.trend-odds-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #f7f8fc;
  border-radius: 16rpx;
  padding: 20rpx 32rpx;
}

.odds-point {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
}

.odds-point-label {
  font-size: 22rpx;
  color: #a5a8b3;
}

.odds-point-value {
  font-size: 36rpx;
  font-weight: 700;
  color: #2b2f3a;
  font-family: 'DIN Alternate', 'Arial', sans-serif;
}

.trend-arrow {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2rpx;
}

.trend-arrow-icon {
  font-size: 36rpx;
  font-weight: 700;
  line-height: 1;
}

.trend-arrow-rate {
  font-size: 24rpx;
  font-weight: 700;
  font-family: 'DIN Alternate', 'Arial', sans-serif;
}

.trend-arrow.rising { color: #ff6b5b; }
.trend-arrow.falling { color: #3fb564; }
.trend-arrow.stable { color: #8a93a6; }
.trend-arrow.fluctuating { color: #ff9f43; }

.trend-meta {
  display: flex;
  gap: 24rpx;
  margin-top: 16rpx;
}

.trend-meta-item {
  font-size: 22rpx;
  color: #a5a8b3;
}

.trend-sub-row {
  display: flex;
  gap: 12rpx;
  margin-top: 16rpx;
}

/* 走势图 */
.chart-card {
  margin-top: 0;
}

.chart-area {
  margin-top: 20rpx;
  background: #f7f8fc;
  border-radius: 12rpx;
  overflow: hidden;
  display: flex;
  justify-content: center;
}

/* 固定 rpx 坐标系层：与 JS 中 CHART_W / CHART_H 保持一致 */
.chart-layer {
  position: relative;
  width: 654rpx;
  height: 200rpx;
}

.chart-grid {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
}

.chart-grid-line {
  position: absolute;
  left: 0;
  right: 0;
  height: 1rpx;
  background: #eef0f6;
}

.chart-line {
  position: absolute;
  height: 3rpx;
  margin-top: -1rpx;
  background: linear-gradient(90deg, #667eea, #764ba2);
  transform-origin: 0 50%;
  border-radius: 2rpx;
}

.chart-line.falling {
  background: linear-gradient(90deg, #3fb564, #667eea);
}

.chart-time-row {
  display: flex;
  justify-content: space-between;
  margin-top: 12rpx;
  font-size: 20rpx;
  color: #a5a8b3;
}

/* 统计与预测 */
.predict-row {
  display: flex;
  align-items: stretch;
  gap: 16rpx;
  margin-bottom: 20rpx;
}

.predict-badge {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  border-radius: 16rpx;
  padding: 20rpx 24rpx;
  background: #f7f8fc;
}

.predict-badge.h { background: #e8f7e9; }
.predict-badge.d { background: #f0f2f8; }
.predict-badge.a { background: #fff5e5; }

.predict-label {
  font-size: 22rpx;
  color: #a5a8b3;
}

.predict-badge.h .predict-value { color: #3fb564; }
.predict-badge.d .predict-value { color: #5a6478; }
.predict-badge.a .predict-value { color: #ff9f43; }

.predict-value {
  font-size: 40rpx;
  font-weight: 800;
  line-height: 1.1;
}

.confidence-badge {
  display: flex;
  align-items: center;
  padding: 0 24rpx;
  border-radius: 16rpx;
  background: #f0f2f8;
  color: #5a6478;
  font-size: 24rpx;
  font-weight: 600;
}

.pct-bars {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.pct-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.pct-label {
  width: 64rpx;
  font-size: 24rpx;
  color: #5a6478;
  font-weight: 600;
}

.pct-track {
  flex: 1;
  height: 16rpx;
  background: #eef0f6;
  border-radius: 8rpx;
  overflow: hidden;
}

.pct-fill {
  height: 100%;
  border-radius: 8rpx;
  transition: width 0.3s ease;
}

.pct-fill.h { background: #3fb564; }
.pct-fill.d { background: #8a93a6; }
.pct-fill.a { background: #ff9f43; }

.pct-text {
  width: 140rpx;
  text-align: right;
  font-size: 22rpx;
  color: #5a6478;
  font-family: 'DIN Alternate', 'Arial', sans-serif;
}

.implied-prob {
  margin-top: 20rpx;
  padding: 16rpx 20rpx;
  background: #f7f8fc;
  border-radius: 12rpx;
  font-size: 22rpx;
  color: #5a6478;
}

.conclusion {
  margin-top: 16rpx;
  padding: 16rpx 20rpx;
  background: linear-gradient(135deg, rgba(102, 126, 234, 0.08), rgba(118, 75, 162, 0.08));
  border-radius: 12rpx;
  font-size: 24rpx;
  color: #3d4460;
  line-height: 1.6;
}

/* 历史比赛 */
.history-item {
  padding: 20rpx 0;
  border-top: 1rpx solid #f2f3f7;
}

.history-item:first-of-type {
  border-top: none;
}

.history-item.dim {
  opacity: 0.55;
}

.history-top {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.history-date {
  font-size: 22rpx;
  color: #a5a8b3;
  font-family: 'DIN Alternate', 'Arial', sans-serif;
}

.venue-chip {
  padding: 2rpx 12rpx;
  background: #f0f2f8;
  border-radius: 8rpx;
  font-size: 20rpx;
  color: #5a6478;
}

.history-teams {
  flex: 1;
  font-size: 24rpx;
  color: #2b2f3a;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.result-badge {
  padding: 4rpx 14rpx;
  border-radius: 8rpx;
  font-size: 22rpx;
  font-weight: 700;
}

.result-badge.h { background: #e8f7e9; color: #3fb564; }
.result-badge.d { background: #f0f2f8; color: #5a6478; }
.result-badge.a { background: #fff5e5; color: #ff9f43; }

.history-bottom {
  display: flex;
  align-items: center;
  gap: 14rpx;
  margin-top: 12rpx;
}

.history-change {
  font-size: 22rpx;
  color: #a5a8b3;
  font-family: 'DIN Alternate', 'Arial', sans-serif;
}

.history-score,
.history-odds {
  font-size: 22rpx;
  color: #5a6478;
}

.same-tag {
  margin-left: auto;
  font-size: 20rpx;
  color: #667eea;
  font-weight: 700;
}

.trend-disclaimer {
  text-align: center;
  font-size: 20rpx;
  color: #a5a8b3;
  padding: 8rpx 0 16rpx;
}
</style>
