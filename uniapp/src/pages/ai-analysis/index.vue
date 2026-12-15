<template>
  <view class="ai-analysis-page">
    <!-- 比赛信息头部 -->
    <view v-if="matchInfo" class="match-header">
      <view class="header-top">
        <text class="league">{{ matchInfo.league }}</text>
      </view>
      <view class="teams">
        <text class="team">{{ matchInfo.homeTeam }}</text>
        <text class="vs">VS</text>
        <text class="team">{{ matchInfo.awayTeam }}</text>
      </view>
    </view>

    <!-- 视图切换 -->
    <view class="action-bar">
      <view class="view-tabs">
        <view :class="['view-tab', { active: viewMode === 'ai' }]" @tap="switchView('ai')">
          <text>AI分析</text>
        </view>
        <view :class="['view-tab', { active: viewMode === 'trend' }]" @tap="switchView('trend')">
          <text>趋势分析</text>
        </view>
        <view :class="['view-tab', { active: viewMode === 'numstats' }]" @tap="switchView('numstats')">
          <text>同号分析</text>
        </view>
        <view :class="['view-tab', { active: viewMode === 'upset' }]" @tap="switchView('upset')">
          <text>高倍分析</text>
        </view>
      </view>
    </view>

    <!-- AI 分析内容 -->
    <view v-if="viewMode === 'ai'" class="ai-view">
      <!-- 加载状态 -->
      <view v-if="loading" class="loading-wrapper">
        <view class="loading-animation">
          <view class="loading-dot"></view>
          <view class="loading-dot"></view>
          <view class="loading-dot"></view>
        </view>
        <text class="loading-text">AI 正在分析中...</text>
        <text class="loading-tip">请稍候，这可能需要30秒钟</text>
      </view>

      <!-- 错误状态 -->
      <view v-else-if="error" class="error-wrapper">
        <view class="error-icon">!</view>
        <text class="error-text">{{ error }}</text>
        <view class="retry-btn" @tap="onRetry">重新分析</view>
      </view>

      <!-- 分析结果 -->
      <view v-else-if="analysisResult || streaming" class="result-wrapper">
        <!-- AI 生成醒目标记 -->
        <view class="ai-badge">
          <view class="ai-badge-glow"></view>
          <view class="ai-badge-icon">✦</view>
          <view class="ai-badge-body">
            <text class="ai-badge-title">AI 智能分析</text>
            <text class="ai-badge-sub">本内容由人工智能生成，仅供参考，不构成投注建议</text>
          </view>
        </view>

        <view v-if="generateTime && !streaming" class="gen-time-bar">
          <view class="gen-time-left">
            <view class="gen-time-dot"></view>
            <text class="gen-time">生成时间 {{ generateTime }}</text>
          </view>
          <view class="action-right">
            <view v-if="analysisResult" class="action-btn" @tap="onCopy">
              <text>复制</text>
            </view>
            <button v-if="analysisResult" class="action-btn" open-type="share">
              <text>分享</text>
            </button>
            <view v-if="isAdmin && analysisResult" class="action-btn delete-btn" @tap="onDelete">
              <text>删除</text>
            </view>
          </view>
        </view>

        <!-- 流式传输状态提示 -->
        <view v-if="streaming" class="streaming-bar">
          <view class="streaming-indicator">
            <view class="streaming-dot"></view>
            <view class="streaming-dot"></view>
            <view class="streaming-dot"></view>
          </view>
          <text class="streaming-text">AI 正在生成分析...</text>
        </view>

        <!-- 内容区域 -->
        <view class="content-card">
          <view v-if="streaming && !analysisResult" class="stream-waiting">
            <text class="waiting-text">等待AI响应...</text>
          </view>

          <typing-text
            v-if="streaming && analysisResult"
            :text="analysisResult"
            :typing="true"
            :speed="30"
            :show-cursor="true"
            @complete="onTypingComplete"
          />

          <markdown-viewer
            v-if="!streaming && analysisResult"
            :content="analysisResult"
          />
        </view>

        <view class="safe-bottom"></view>
      </view>
    </view>

    <!-- 趋势分析 -->
    <view v-if="viewMode === 'trend'" class="trend-panel-wrap">
      <odds-trend-panel v-if="matchId" :match-id="matchId" />
      <view v-else class="empty-tip"><text>缺少比赛 ID</text></view>
    </view>

    <!-- 编号统计 -->
    <view v-if="viewMode === 'numstats'" class="trend-panel-wrap">
      <match-num-stats v-if="matchNumStr" :match-num-str="matchNumStr" />
      <view v-else class="empty-tip"><text>暂无比赛编号，无法查询统计</text></view>
    </view>

    <!-- 高倍/翻车统计 -->
    <view v-if="viewMode === 'upset'" class="trend-panel-wrap">
      <upset-stats-panel v-if="matchId" :match-id="matchId" />
      <view v-else class="empty-tip"><text>缺少比赛 ID</text></view>
    </view>
  </view>
</template>

<script>
import { ref, computed } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { post } from '@/api/index'
import * as analysisApi from '@/api/analysis'
import * as matchApi from '@/api/match'
import MarkdownViewer from '@/components/MarkdownViewer.vue'
import TypingText from '@/components/TypingText.vue'
import OddsTrendPanel from '@/components/OddsTrendPanel.vue'
import MatchNumStats from '@/components/MatchNumStats.vue'
import UpsetStatsPanel from '@/components/UpsetStatsPanel.vue'

const getStorageSync = (key) => {
  try { return uni.getStorageSync(key) } catch (e) { return null }
}

export default {
  components: { MarkdownViewer, TypingText, OddsTrendPanel, MatchNumStats, UpsetStatsPanel },
  setup() {
    const matchInfo = ref(null)
    const matchId = ref(null)
    const loading = ref(false)
    const error = ref(null)
    const streaming = ref(false)
    const analysisResult = ref('')
    const generateTime = ref('')
    const isAdmin = ref(false)
    const viewMode = ref('ai')

    // 比赛编号（如"周五001"），用于编号统计查询
    const matchNumStr = computed(() => matchInfo.value?.matchNumStr || '')

    onLoad((options) => {
      if (options?.matchId) {
        matchId.value = options.matchId
        loadMatchInfo(options.matchId)
        startAnalysis(options.matchId)
      }
      refreshAdminState()
    })

    onShow(() => {
      // 登录态可能在进入页面前才写入，onShow 再刷新一次管理员状态
      refreshAdminState()
    })

    // 兼容后端返回的 isAdmin 布尔字段和 role 字符串字段
    function refreshAdminState() {
      const userInfo = getStorageSync('userInfo')
      if (userInfo) {
        isAdmin.value = userInfo.isAdmin === true
          || userInfo.role === 'admin'
          || userInfo.role === 'superadmin'
      }
    }

    // 切换 AI 分析 / 趋势分析视图
    function switchView(mode) {
      viewMode.value = mode
    }

    async function loadMatchInfo(mid) {
      try {
        const res = await matchApi.getMatchDetail(mid)
        if (res) {
          matchInfo.value = {
            league: res.leagueAbbName || res.league || '',
            homeTeam: res.homeTeamAbbName || res.homeTeam || '',
            awayTeam: res.awayTeamAbbName || res.awayTeam || '',
            matchNumStr: res.matchNumStr || '',
          }
        }
      } catch (e) {
        console.error('加载比赛信息失败:', e)
      }
    }

    async function startAnalysis(mid) {
      loading.value = true
      error.value = null
      streaming.value = false
      analysisResult.value = ''
      generateTime.value = ''

      try {
        const m = mid || matchId.value
        const result = await post(`/api/match/analysis/${m}`, {}, { showLoading: false })
        const analysisText = result.aiAnalysis || result.content || result.analysis || ''

        if (!analysisText) {
          loading.value = false
          error.value = '暂无分析结果'
          return
        }

        analysisResult.value = analysisText
        // 格式化生成时间
        if (result.timestamp) {
          generateTime.value = formatTimestamp(result.timestamp)
        } else {
          generateTime.value = formatTime(new Date())
        }
        loading.value = false
      } catch (e) {
        loading.value = false
        error.value = e.message || '分析失败，请重试'
      }
    }

    function onRetry() {
      startAnalysis()
    }

    function onCopy() {
      if (!analysisResult.value) return
      uni.setClipboardData({
        data: analysisResult.value,
        success: () => {
          uni.showToast({ title: '已复制', icon: 'success', duration: 1500 })
        },
      })
    }

    function onDelete() {
      uni.showModal({
        title: '确认删除',
        content: matchInfo.value
          ? `确定要删除 ${matchInfo.value.homeTeam} vs ${matchInfo.value.awayTeam} 的分析结果吗？`
          : '确定要删除此分析结果吗？',
        confirmText: '删除',
        confirmColor: '#ff4444',
        success: async (res) => {
          if (res.confirm) {
            try {
              uni.showLoading({ title: '删除中...' })
              await analysisApi.deleteAnalysis(matchId.value)
              uni.hideLoading()
              uni.showToast({ title: '删除成功', icon: 'success', duration: 2000 })
              setTimeout(() => { uni.navigateBack() }, 1000)
            } catch (error) {
              uni.hideLoading()
              uni.showToast({ title: error.message || '删除失败', icon: 'none', duration: 2000 })
            }
          }
        },
      })
    }

    function onTypingComplete() {
      streaming.value = false
    }

    function formatTime(date) {
      const M = String(date.getMonth() + 1).padStart(2, '0')
      const D = String(date.getDate()).padStart(2, '0')
      const h = String(date.getHours()).padStart(2, '0')
      const m = String(date.getMinutes()).padStart(2, '0')
      return `${M}-${D} ${h}:${m}`
    }

    function formatTimestamp(timestamp) {
      if (!timestamp) return ''
      const date = new Date(timestamp)
      const year = date.getFullYear()
      const month = String(date.getMonth() + 1).padStart(2, '0')
      const day = String(date.getDate()).padStart(2, '0')
      const hour = String(date.getHours()).padStart(2, '0')
      const minute = String(date.getMinutes()).padStart(2, '0')
      return `${year}-${month}-${day} ${hour}:${minute}`
    }

    return {
      matchInfo, matchId, loading, error, streaming, analysisResult,
      generateTime, isAdmin, viewMode, matchNumStr,
      onRetry, onCopy, onDelete, onTypingComplete, refreshAdminState, switchView,
    }
  },
}
</script>

<style scoped>
.ai-analysis-page {
  min-height: 100vh;
  background: linear-gradient(180deg, #f0f4f8 0%, #e8eef3 100%);
}

/* 比赛信息头部 */
.match-header {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 32rpx;
  color: #fff;
}
.header-top {
  text-align: center;
  margin-bottom: 16rpx;
}
.league {
  font-size: 26rpx;
  opacity: 0.9;
  background: rgba(255, 255, 255, 0.15);
  padding: 6rpx 20rpx;
  border-radius: 20rpx;
  display: inline-block;
}
.teams {
  display: flex;
  align-items: center;
  justify-content: center;
}
.team {
  font-size: 36rpx;
  font-weight: 600;
}
.vs {
  font-size: 26rpx;
  opacity: 0.7;
  margin: 0 24rpx;
}

/* 加载状态 */
.loading-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 200rpx 40rpx;
}
.loading-animation {
  display: flex;
  margin-bottom: 40rpx;
}
.loading-dot {
  width: 24rpx;
  height: 24rpx;
  background: #667eea;
  border-radius: 50%;
  margin: 0 8rpx;
  animation: bounce 1.4s ease-in-out infinite both;
}
.loading-dot:nth-child(1) { animation-delay: -0.32s; }
.loading-dot:nth-child(2) { animation-delay: -0.16s; }
.loading-dot:nth-child(3) { animation-delay: 0s; }
@keyframes bounce {
  0%, 80%, 100% { transform: scale(0.6); opacity: 0.5; }
  40% { transform: scale(1); opacity: 1; }
}
.loading-text {
  font-size: 34rpx;
  color: #333;
  font-weight: 600;
  margin-bottom: 16rpx;
}
.loading-tip {
  font-size: 26rpx;
  color: #999;
}

/* 错误状态 */
.error-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 200rpx 40rpx;
}
.error-icon {
  width: 100rpx;
  height: 100rpx;
  background: #ff4d4f;
  color: #fff;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 56rpx;
  font-weight: bold;
  margin-bottom: 32rpx;
}
.error-text {
  font-size: 30rpx;
  color: #666;
  margin-bottom: 40rpx;
  text-align: center;
}
.retry-btn {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
  padding: 24rpx 72rpx;
  border-radius: 44rpx;
  font-size: 30rpx;
  font-weight: 500;
}

/* 结果区域 */
.result-wrapper {
  padding-bottom: env(safe-area-inset-bottom);
}

/* 生成时间栏：左侧时间 + 右侧操作按钮 */
.gen-time-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 20rpx 32rpx 0;
  padding: 10rpx 12rpx 10rpx 22rpx;
  background: #f5f7fb;
  border-radius: 10rpx;
}
.gen-time-left {
  display: flex;
  align-items: center;
  gap: 10rpx;
  min-width: 0;
}
.gen-time-dot {
  width: 10rpx;
  height: 10rpx;
  border-radius: 50%;
  background: #8fd694;
  flex-shrink: 0;
}
.gen-time {
  font-size: 22rpx;
  color: #6b7280;
  letter-spacing: 1rpx;
  white-space: nowrap;
}

/* AI 生成醒目标记 */
.ai-badge {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin: 24rpx 24rpx 0;
  padding: 24rpx 28rpx;
  border-radius: 18rpx;
  background: linear-gradient(120deg, #5b6ef5 0%, #7c4dff 50%, #a044ea 100%);
  box-shadow: 0 10rpx 28rpx rgba(108, 76, 230, 0.35);
}
.ai-badge-glow {
  position: absolute;
  top: -60rpx;
  right: -40rpx;
  width: 200rpx;
  height: 200rpx;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.28) 0%, rgba(255, 255, 255, 0) 70%);
  pointer-events: none;
}
.ai-badge-icon {
  position: relative;
  width: 76rpx;
  height: 76rpx;
  flex-shrink: 0;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.18);
  border: 2rpx solid rgba(255, 255, 255, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 44rpx;
  color: #fff;
  text-shadow: 0 0 16rpx rgba(255, 255, 255, 0.9);
}
.ai-badge-body {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  min-width: 0;
}
.ai-badge-title {
  font-size: 32rpx;
  font-weight: 700;
  color: #fff;
  letter-spacing: 2rpx;
}
.ai-badge-sub {
  font-size: 21rpx;
  color: rgba(255, 255, 255, 0.85);
  line-height: 1.5;
}

/* 流式传输状态栏 */
.streaming-bar {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  padding: 20rpx 24rpx;
  background: linear-gradient(135deg, rgba(102, 126, 234, 0.1) 0%, rgba(118, 75, 162, 0.1) 100%);
  margin: 24rpx 24rpx 0;
  border-radius: 12rpx;
  border: 1rpx solid rgba(102, 126, 234, 0.2);
}
.streaming-indicator { display: flex; gap: 6rpx; }
.streaming-dot {
  width: 12rpx;
  height: 12rpx;
  background: #667eea;
  border-radius: 50%;
  animation: streamPulse 1.4s ease-in-out infinite;
}
.streaming-dot:nth-child(1) { animation-delay: 0s; }
.streaming-dot:nth-child(2) { animation-delay: 0.2s; }
.streaming-dot:nth-child(3) { animation-delay: 0.4s; }
@keyframes streamPulse {
  0%, 100% { opacity: 0.4; transform: scale(0.8); }
  50% { opacity: 1; transform: scale(1); }
}
.streaming-text {
  font-size: 26rpx;
  color: #667eea;
  font-weight: 500;
}

/* 操作栏（仅 Tab） */
.action-bar {
  padding: 20rpx 24rpx 4rpx;
}

/* 视图切换 tabs：整行等宽 */
.view-tabs {
  display: flex;
  background: #fff;
  border-radius: 28rpx;
  padding: 6rpx;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.06);
}

.view-tab {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 14rpx 0;
  border-radius: 24rpx;
  font-size: 26rpx;
  color: #666;
  font-weight: 600;
  transition: all 0.25s ease;
}

.view-tab.active {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
  box-shadow: 0 4rpx 12rpx rgba(102, 126, 234, 0.32);
}

.action-right {
  display: flex;
  align-items: center;
  gap: 16rpx;
  flex-shrink: 0;
}

.action-btn {
  background: #fff;
  padding: 8rpx 22rpx;
  border-radius: 22rpx;
  font-size: 24rpx;
  color: #666;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.06);
  border: none;
  line-height: 1.4;
  flex-shrink: 0;
}
.action-btn::after { display: none; }
.action-btn:active { opacity: 0.8; }
.delete-btn { color: #ff4444; }

/* 趋势面板容器 */
.trend-panel-wrap {
  display: block;
  padding: 8rpx 24rpx 24rpx;
}

/* 内容卡片 */
.content-card {
  background: #fff;
  margin: 0 24rpx 24rpx;
  border-radius: 20rpx;
  padding: 32rpx;
  box-shadow: 0 4rpx 20rpx rgba(0, 0, 0, 0.05);
  min-height: 200rpx;
}
.stream-waiting {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 60rpx 0;
}
.waiting-text { font-size: 28rpx; color: #999; }
.safe-bottom {
  height: calc(env(safe-area-inset-bottom) + 40rpx);
}
</style>
