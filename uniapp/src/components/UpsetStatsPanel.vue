<template>
  <view class="upset-panel">
    <!-- 功能说明 -->
    <view class="panel-desc">
      <text class="desc-text">球队视角高倍/翻车统计：统计该队近 {{ sampleSize || 20 }} 场已开球场次中的翻盘、翻车、高赔平局、高倍比分等事件</text>
    </view>

    <!-- 视角切换 -->
    <view class="perspective-tabs">
      <view :class="['p-tab', { active: perspective === 'home' }]" @tap="switchPerspective('home')">
        <text>主队视角</text>
      </view>
      <view :class="['p-tab', { active: perspective === 'away' }]" @tap="switchPerspective('away')">
        <text>客队视角</text>
      </view>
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
          <text class="card-title">{{ stats.teamName || '统计球队' }}</text>
          <text class="num-badge">已开奖 {{ stats.totalCount || 0 }} / {{ stats.sampleSize || 20 }} 场</text>
        </view>
        <view class="overview-grid">
          <view class="grid-item">
            <text class="grid-num">{{ stats.reverseCount || 0 }}</text>
            <text class="grid-label">翻盘</text>
          </view>
          <view class="grid-item">
            <text class="grid-num">{{ stats.reverseDrawCount || 0 }}</text>
            <text class="grid-label">高赔平局</text>
          </view>
          <view class="grid-item">
            <text class="grid-num">{{ stats.upsetCount || 0 }}</text>
            <text class="grid-label">翻车</text>
          </view>
          <view class="grid-item">
            <text class="grid-num">{{ stats.highScoreCount || 0 }}</text>
            <text class="grid-label">高倍比分</text>
          </view>
        </view>
      </view>

      <!-- 高倍概率分析 -->
      <view class="stat-card">
        <text class="card-title">高倍结果概率（基于近 {{ stats.sampleSize || 20 }} 场历史）</text>
        <view v-for="p in hafuProbs" :key="p.key" class="prob-row">
          <text class="prob-label">{{ p.label }}</text>
          <view class="prob-bar-track">
            <view class="prob-bar" :style="{ width: Math.max(p.pct, 1.5) + '%' }"></view>
          </view>
          <view class="prob-right">
            <text class="prob-text">{{ p.probText }}</text>
            <text class="prob-count">{{ p.count }}/{{ totalCount }}场</text>
          </view>
          <view class="prob-odds">
            <text v-if="p.odds" class="odds-now">当前 @{{ p.odds }}</text>
            <text v-else class="odds-none">暂无当前赔率</text>
            <text v-if="p.ev !== null" class="odds-ev" :class="{ hot: p.ev >= 1 }">期望 {{ p.ev.toFixed(2) }}</text>
          </view>
        </view>
        <view class="prob-note">
          <text>概率 = 该半全场结果出现场数 / 已开球场数；期望值 = 概率 × 当前赔率，≥1 表示该玩法理论上有价值</text>
        </view>
      </view>

      <!-- 球队自身表现 -->
      <view class="stat-card">
        <text class="card-title">球队表现</text>
        <view class="team-stats-row">
          <view class="team-stat">
            <text class="team-stat-num good">{{ stats.teamReverseWinCount || 0 }}</text>
            <text class="team-stat-label">逆转取胜</text>
          </view>
          <view class="team-stat">
            <text class="team-stat-num bad">{{ stats.teamReversedCount || 0 }}</text>
            <text class="team-stat-label">被逆转</text>
          </view>
          <view class="team-stat">
            <text class="team-stat-num good">{{ stats.teamUpsetWinCount || 0 }}</text>
            <text class="team-stat-label">爆冷取胜</text>
          </view>
          <view class="team-stat">
            <text class="team-stat-num bad">{{ stats.teamFavoriteLoseCount || 0 }}</text>
            <text class="team-stat-label">翻车输球</text>
          </view>
        </view>
      </view>

      <!-- 对局详情 -->
      <view class="stat-card">
        <text class="card-title">对局详情</text>
        <view v-if="!details.length" class="detail-empty">
          <text>近期无高倍/翻车事件</text>
        </view>
        <view
          v-else
          v-for="item in details"
          :key="item.matchId"
          class="detail-item"
          :class="{ 'is-upset': hasUpset(item) }"
        >
          <view class="detail-top">
            <view class="detail-meta">
              <text class="detail-league">{{ item.leagueAbbName }}</text>
              <text class="detail-date">{{ item.matchDate }} {{ item.matchTime }}</text>
            </view>
            <view class="tag-row">
              <text
                v-for="(tag, ti) in item.tags || []"
                :key="ti"
                class="detail-tag"
                :class="tagClass(tag)"
              >{{ tag }}</text>
            </view>
          </view>
          <view class="team-line">
            <view class="team-col home">
              <text class="detail-team" :class="{ winner: hadHit(item) === 'home' }">{{ item.homeTeamAbbName }}</text>
              <text class="had-odds" :class="{ hit: hadHit(item) === 'home' }">{{ item.hadH }}</text>
            </view>
            <view class="vs-col">
              <text class="detail-vs">VS</text>
              <text class="had-odds" :class="{ hit: hadHit(item) === 'draw' }">{{ item.hadD }}</text>
            </view>
            <view class="team-col away">
              <text class="detail-team" :class="{ winner: hadHit(item) === 'away' }">{{ item.awayTeamAbbName }}</text>
              <text class="had-odds" :class="{ hit: hadHit(item) === 'away' }">{{ item.hadA }}</text>
            </view>
          </view>
          <view class="detail-bottom">
            <view class="result-left">
              <text class="bottom-label">赛果</text>
              <text class="result-value">{{ item.hafuResult }}</text>
              <text v-if="item.hafuOdds" class="chip-odds">@{{ item.hafuOdds }}</text>
              <text v-if="item.crsOdds" class="crs-odds">比分终赔</text>
              <text v-if="item.crsOdds" class="chip-odds">@{{ item.crsOdds }}</text>
            </view>
            <text class="score-text">{{ item.fullScore }}</text>
          </view>
        </view>
      </view>

      <view class="panel-disclaimer">
        <text>统计范围：该队早于本场比赛的已开球场次；翻盘/高赔平局依赖半场比分，翻车/爆冷依赖胜平负赔率</text>
      </view>
    </view>
  </view>
</template>

<script>
import { ref, computed, watch } from 'vue'
import { getUpsetStats, getMatchDetail, getCalculatorMatches } from '@/api/match'

const TAG_CLASSES = {
  '翻盘': 'tag-reverse',
  '被翻盘': 'tag-reversed',
  '翻盘大战': 'tag-war',
  '高赔平局': 'tag-draw',
  '高倍比分': 'tag-highscore',
  '翻车': 'tag-upset',
  '爆冷取胜': 'tag-goodwin',
  '翻车输球': 'tag-badlose',
}

// 高倍半全场结果（主队口径）：负胜/胜负为翻盘，负平/胜平为高赔平局
const HIGH_RESULTS = [
  { key: 'ah', label: '负胜', result: '负胜', hafuField: 'hafuAh' },
  { key: 'ha', label: '胜负', result: '胜负', hafuField: 'hafuHa' },
  { key: 'ad', label: '负平', result: '负平', hafuField: 'hafuAd' },
  { key: 'hd', label: '胜平', result: '胜平', hafuField: 'hafuHd' },
]

export default {
  name: 'UpsetStatsPanel',
  props: {
    matchId: { type: [String, Number], default: '' }
  },
  setup(props) {
    const stats = ref(null)
    const loading = ref(false)
    const error = ref(null)
    const perspective = ref('home')
    const currentOdds = ref(null)
    let loadedKey = ''
    let loadedOddsKey = ''

    const details = computed(() => {
      const d = stats.value?.details
      return Array.isArray(d) ? d : []
    })

    const totalCount = computed(() => stats.value?.totalCount || 0)

    const sampleSize = computed(() => stats.value?.sampleSize || 20)

    // 四种高倍结果的概率 = 明细中该结果场数 / 全部已开球场数
    const hafuProbs = computed(() => {
      const total = totalCount.value
      const list = details.value
      return HIGH_RESULTS.map(r => {
        const count = list.filter(d => d.hafuResult === r.result).length
        const prob = total > 0 ? count / total : 0
        const oddsRaw = currentOdds.value ? currentOdds.value[r.key] : null
        const odds = oddsRaw != null && oddsRaw !== '' ? String(oddsRaw) : null
        const ev = odds && prob > 0 ? prob * parseFloat(odds) : null
        return {
          ...r,
          count,
          prob,
          probText: (prob * 100).toFixed(1) + '%',
          pct: Math.round(prob * 100),
          odds,
          ev,
        }
      })
    })

    function tagClass(tag) {
      return TAG_CLASSES[tag] || 'tag-default'
    }

    function hasUpset(item) {
      const tags = Array.isArray(item.tags) ? item.tags : []
      return tags.includes('翻车') || tags.includes('翻车输球')
    }

    // 按全场比分（主队口径）判断胜平负命中方
    function hadHit(item) {
      const parts = String(item.fullScore || '').split(':')
      if (parts.length !== 2) return ''
      const home = Number(parts[0])
      const away = Number(parts[1])
      if (isNaN(home) || isNaN(away)) return ''
      if (home > away) return 'home'
      if (home === away) return 'draw'
      return 'away'
    }

    async function loadStats() {
      const mid = props.matchId
      if (!mid) return
      loading.value = true
      error.value = null
      try {
        const res = await getUpsetStats(mid, perspective.value, 20)
        stats.value = res || null
        loadedKey = `${mid}-${perspective.value}`
      } catch (e) {
        error.value = e.message || '加载失败'
      } finally {
        loading.value = false
      }
    }

    // 当前比赛半全场赔率，用于与历史概率对比计算期望值
    // 半全场赔率来自 calculator 接口；比赛详情接口不含 hafu 字段，仅作兜底
    async function loadCurrentOdds(mid) {
      try {
        const list = await getCalculatorMatches()
        const found = Array.isArray(list) ? list.find(m => String(m.matchId) === String(mid)) : null
        if (found && found.hafuAh != null && found.hafuAh !== '') {
          currentOdds.value = {
            ah: found.hafuAh,
            ha: found.hafuHa,
            ad: found.hafuAd,
            hd: found.hafuHd,
          }
          loadedOddsKey = mid
          return
        }
      } catch (e) {
        // 继续尝试比赛详情兜底
      }
      try {
        const res = await getMatchDetail(mid)
        if (res && res.hafuAh != null) {
          currentOdds.value = {
            ah: res.hafuAh,
            ha: res.hafuHa,
            ad: res.hafuAd,
            hd: res.hafuHd,
          }
        } else {
          currentOdds.value = null
        }
      } catch (e) {
        currentOdds.value = null
      }
      loadedOddsKey = mid
    }

    function switchPerspective(p) {
      if (perspective.value === p) return
      perspective.value = p
    }

    watch([() => props.matchId, perspective], ([mid, p]) => {
      if (mid && loadedKey !== `${mid}-${p}`) loadStats()
      if (mid && loadedOddsKey !== mid) loadCurrentOdds(mid)
    }, { immediate: true })

    return { stats, loading, error, perspective, details, totalCount, sampleSize, hafuProbs, tagClass, hasUpset, hadHit, loadStats, switchPerspective }
  }
}
</script>

<style scoped>
.upset-panel {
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

/* 视角切换 */
.perspective-tabs {
  display: flex;
  background: #fff;
  border-radius: 28rpx;
  padding: 6rpx;
  margin: 0 24rpx 20rpx;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.06);
}

.p-tab {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12rpx 0;
  border-radius: 24rpx;
  font-size: 26rpx;
  color: #666;
  font-weight: 600;
  transition: all 0.25s ease;
}

.p-tab.active {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
  box-shadow: 0 4rpx 12rpx rgba(102, 126, 234, 0.32);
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
  padding: 16rpx 24rpx;
  gap: 10rpx;
}

.overview-card .card-title {
  color: #fff;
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

.overview-grid {
  display: flex;
  justify-content: space-around;
}

.grid-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2rpx;
}

.grid-num {
  font-size: 34rpx;
  font-weight: 700;
  color: #fff;
  font-family: -apple-system, 'Helvetica Neue', sans-serif;
}

.grid-label {
  font-size: 22rpx;
  color: rgba(255, 255, 255, 0.75);
}

/* 高倍概率分析 */
.prob-row {
  display: flex;
  align-items: center;
  gap: 14rpx;
}

.prob-label {
  width: 60rpx;
  font-size: 24rpx;
  font-weight: 600;
  color: #722ed1;
  flex-shrink: 0;
}

.prob-bar-track {
  flex: 1;
  height: 14rpx;
  background: #f0f2f5;
  border-radius: 7rpx;
  overflow: hidden;
}

.prob-bar {
  height: 100%;
  border-radius: 7rpx;
  background: linear-gradient(90deg, #9d6bf0, #722ed1);
  transition: width 0.3s ease;
}

.prob-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  width: 140rpx;
  flex-shrink: 0;
}

.prob-text {
  font-size: 24rpx;
  color: #722ed1;
  font-weight: 700;
  font-family: -apple-system, 'Helvetica Neue', sans-serif;
}

.prob-count {
  font-size: 20rpx;
  color: #999;
}

.prob-odds {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  width: 190rpx;
  flex-shrink: 0;
}

.odds-now {
  font-size: 22rpx;
  color: #fa8c16;
  font-weight: 600;
}

.odds-none {
  font-size: 20rpx;
  color: #bbb;
}

.odds-ev {
  font-size: 20rpx;
  color: #999;
}

.odds-ev.hot {
  color: #e02020;
  font-weight: 700;
}

.prob-note {
  font-size: 20rpx;
  color: #bbb;
  line-height: 1.6;
}

/* 球队表现 */
.team-stats-row {
  display: flex;
  justify-content: space-around;
}

.team-stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
}

.team-stat-num {
  font-size: 36rpx;
  font-weight: 700;
  font-family: -apple-system, 'Helvetica Neue', sans-serif;
}

.team-stat-num.good { color: #52c41a; }
.team-stat-num.bad { color: #ff4d4f; }

.team-stat-label {
  font-size: 22rpx;
  color: #666;
}

/* 对局详情 */
.detail-empty {
  text-align: center;
  padding: 32rpx 0;
  font-size: 24rpx;
  color: #999;
}

.detail-item {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  padding: 20rpx;
  margin-bottom: 20rpx;
  background: #f8fafc;
  border: 1rpx solid #e8edf3;
  border-radius: 14rpx;
}

.detail-item:last-child {
  margin-bottom: 0;
}

/* 翻车场次浅红背景，与标签呼应 */
.detail-item.is-upset {
  background: #fff5f5;
  border-color: #ffccc7;
}

.detail-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.detail-meta {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.detail-league {
  font-size: 20rpx;
  color: #fff;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 2rpx 12rpx;
  border-radius: 8rpx;
  flex-shrink: 0;
}

.detail-date {
  font-size: 20rpx;
  color: #999;
}

.tag-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8rpx;
}

.detail-tag {
  font-size: 20rpx;
  padding: 2rpx 12rpx;
  border-radius: 16rpx;
  flex-shrink: 0;
}

.tag-reverse { color: #52c41a; background: rgba(82, 196, 26, 0.12); }
.tag-reversed { color: #ff4d4f; background: rgba(255, 77, 79, 0.12); }
.tag-war { color: #fa8c16; background: rgba(250, 140, 22, 0.12); }
.tag-draw { color: #1890ff; background: rgba(24, 144, 255, 0.12); }
.tag-highscore { color: #722ed1; background: rgba(114, 46, 209, 0.12); }
.tag-upset { color: #e02020; background: rgba(224, 32, 32, 0.12); }
.tag-goodwin { color: #52c41a; background: rgba(82, 196, 26, 0.12); }
.tag-badlose { color: #ff4d4f; background: rgba(255, 77, 79, 0.12); }
.tag-default { color: #666; background: #f0f2f5; }

/* 主客队 + VS 占满一行，赔率对应显示在下方 */
.team-line {
  display: flex;
  align-items: stretch;
  width: 100%;
}

.team-col {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.team-col.home { align-items: flex-start; }
.team-col.away { align-items: flex-end; }

.vs-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
  min-width: 100rpx;
}

.detail-team {
  font-size: 25rpx;
  color: #333;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.detail-team.winner {
  color: #e02020;
  font-weight: 700;
}

.detail-vs {
  font-size: 20rpx;
  color: #bbb;
  font-weight: 600;
  line-height: 36rpx;
}

.had-odds {
  font-size: 22rpx;
  color: #999;
  font-weight: 600;
  font-family: -apple-system, 'Helvetica Neue', sans-serif;
}

.had-odds.hit {
  color: #e02020;
  font-weight: 700;
}

.score-text {
  font-size: 28rpx;
  color: #e02020;
  font-weight: 700;
  font-family: -apple-system, 'Helvetica Neue', sans-serif;
  background: rgba(224, 32, 32, 0.1);
  padding: 2rpx 16rpx;
  border-radius: 16rpx;
  flex-shrink: 0;
}

/* 赛果靠左、比分靠右 */
.detail-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10rpx;
}

.result-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10rpx;
  min-width: 0;
}

.bottom-label {
  font-size: 20rpx;
  color: #999;
}

.result-value {
  font-size: 22rpx;
  color: #722ed1;
  font-weight: 700;
  background: rgba(114, 46, 209, 0.1);
  padding: 2rpx 12rpx;
  border-radius: 12rpx;
}

.chip-odds {
  font-size: 20rpx;
  color: #fa8c16;
  font-weight: 600;
}

.crs-odds {
  font-size: 20rpx;
  color: #666;
}

.panel-disclaimer {
  text-align: center;
  font-size: 20rpx;
  color: #bbb;
  padding: 8rpx 0 16rpx;
  line-height: 1.6;
}
</style>
