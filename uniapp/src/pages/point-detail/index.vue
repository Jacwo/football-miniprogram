<template>
  <view class="detail-page">
    <!-- 加载状态 -->
    <view v-if="loading && details.length === 0" class="loading-wrapper">
      <view class="loading-spinner"></view>
      <text class="loading-text">加载中...</text>
    </view>

    <!-- 错误状态 -->
    <view v-else-if="error && details.length === 0" class="error-wrapper">
      <text class="error-text">{{ error }}</text>
      <view class="retry-btn" @tap="onRetry">重试</view>
    </view>

    <!-- 主内容 -->
    <view v-else class="main-content">
      <!-- 顶部余额卡片 -->
      <view class="summary-card">
        <view class="summary-deco circle-1"></view>
        <view class="summary-deco circle-2"></view>
        <view class="summary-row">
          <view class="summary-left">
            <text class="summary-label">当前积分</text>
            <text class="summary-value">{{ currentPoints }}</text>
          </view>
          <view class="summary-badge">
            <text class="summary-badge-icon">💎</text>
          </view>
        </view>
      </view>

      <!-- 筛选类型 -->
      <view class="filter-bar">
        <scroll-view
          class="type-filter"
          scroll-x
          :show-scrollbar="false"
          :scroll-into-view="scrollIntoId"
          scroll-with-animation
        >
          <view
            v-for="(item, index) in typeOptions"
            :key="item.value"
            :id="'tab-' + index"
            class="filter-item"
            :class="{ active: selectedType === item.value }"
            @tap="onTypeChange(item.value, index)"
          >
            <text class="filter-label">{{ item.label }}</text>
          </view>
        </scroll-view>
      </view>

      <!-- 空状态 -->
      <view v-if="details.length === 0" class="empty-state">
        <text class="empty-icon">📋</text>
        <text class="empty-text">暂无数据</text>
        <text class="empty-tip">还没有积分变动记录</text>
      </view>

      <!-- 明细列表 -->
      <scroll-view v-else class="details-scroll" scroll-y @scrolltolower="onLoadMore">
        <view class="list-card">
          <view v-for="(item, index) in details" :key="item.id" class="detail-item" :class="{ divided: index > 0 }">
            <view class="item-left">
              <view class="item-icon" :class="item.changeClass">
                <text>{{ getTypeIcon(item.changeType) }}</text>
              </view>
              <view class="item-info">
                <text class="item-type">{{ item.changeTypeDesc }}</text>
                <text class="item-time">{{ item.displayTime }}</text>
              </view>
            </view>

            <view class="item-right">
              <text class="item-change" :class="item.changeClass">{{ item.displayChange }}</text>
              <text class="item-after">结余 {{ item.pointAfter }}</text>
            </view>
          </view>
        </view>

        <!-- 加载中提示 -->
        <view v-if="loading && details.length > 0" class="loading-more">
          <view class="loading-spinner small"></view>
          <text>加载中...</text>
        </view>

        <!-- 已加载全部 -->
        <view v-else-if="!hasMore && details.length > 0" class="end-tip">
          <view class="end-line"></view>
          <text>已加载全部</text>
          <view class="end-line"></view>
        </view>

        <!-- 底部占位 -->
        <view class="bottom-placeholder"></view>
      </scroll-view>
    </view>
  </view>
</template>

<script>
import { ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { useUserStore } from '@/store/user'
import * as userApi from '@/api/user'

const typeMap = {
  'DEDUCT_MATCH': '赛事扣除',
  'DEDUCT_INFO': '情报扣除',
  'SIGN': '签到',
  'SYSTEM_OFFER': '后台发放',
  'REGISTER': '注册赠送',
  'BIND_PHONE': '绑定手机',
  'GROUP_BUY_LEADER': '拼团团长奖励',
  'GROUP_BUY_MEMBER': '拼团团员奖励',
  'FIRST_RENAME': '首次改名奖励',
}

const typeOptions = [
  { label: '全部', value: '' },
  { label: '签到', value: 'SIGN' },
  { label: '赛事解锁', value: 'DEDUCT_MATCH' },
  { label: '后台充值', value: 'SYSTEM_OFFER' },
  { label: '情报解锁', value: 'DEDUCT_INFO' },
  { label: '注册赠送', value: 'REGISTER' },
  { label: '绑定手机', value: 'BIND_PHONE' },
  { label: '团长奖励', value: 'GROUP_BUY_LEADER' },
  { label: '团员奖励', value: 'GROUP_BUY_MEMBER' }
]

export default {
  setup() {
    const userStore = useUserStore()
    const details = ref([])
    const loading = ref(true)
    const error = ref(null)
    const pageNum = ref(1)
    const pageSize = 20
    const hasMore = ref(true)
    const selectedType = ref('')
    const scrollIntoId = ref('tab-0')

    const currentPoints = computed(() => {
      const info = userStore.getUserInfo
      return (info && info.point != null) ? info.point : 0
    })

    function formatTime(timeStr) {
      if (!timeStr) return ''
      const date = new Date(timeStr)
      const month = String(date.getMonth() + 1).padStart(2, '0')
      const day = String(date.getDate()).padStart(2, '0')
      const hour = String(date.getHours()).padStart(2, '0')
      const minute = String(date.getMinutes()).padStart(2, '0')
      return `${month}-${day} ${hour}:${minute}`
    }

    function getTypeIcon(changeType) {
      const iconMap = {
        'DEDUCT_MATCH': '📊', 'DEDUCT_INFO': '🔍', 'SIGN': '📅',
        'SYSTEM_OFFER': '💠', 'REGISTER': '🎁', 'BIND_PHONE': '📱',
        'GROUP_BUY_LEADER': '👑', 'GROUP_BUY_MEMBER': '🤝', 'FIRST_RENAME': '✏️'
      }
      return iconMap[changeType] || '💎'
    }

    async function loadDetails(isLoadMore = false) {
      const userInfo = userStore.getUserInfo
      if (!userInfo || !userInfo.id) {
        loading.value = false
        error.value = '请先登录'
        return
      }

      if (!isLoadMore) {
        loading.value = true
        pageNum.value = 1
      }

      try {
        const currentPageNum = isLoadMore ? pageNum.value + 1 : 1
        const timestamp = Date.now()
        const res = await userApi.getPointDetailList(
          userInfo.id, selectedType.value, currentPageNum, pageSize, timestamp
        )
        const newDetails = res || []

        const processed = newDetails.map(item => ({
          ...item,
          changeTypeDesc: typeMap[item.changeType] || item.changeType,
          displayTime: formatTime(item.createTime),
          displayChange: item.pointChange > 0 ? `+${item.pointChange}` : String(item.pointChange),
          changeClass: item.pointChange > 0 ? 'gain' : 'loss'
        }))

        details.value = isLoadMore ? [...details.value, ...processed] : processed
        loading.value = false
        error.value = null
        pageNum.value = isLoadMore ? pageNum.value + 1 : 1
        hasMore.value = processed.length === pageSize
      } catch (err) {
        console.error('加载积分明细失败:', err)
        loading.value = false
        error.value = err.message || '加载失败'
      }
    }

    function onTypeChange(type, index) {
      selectedType.value = type
      scrollIntoId.value = 'tab-' + index
      pageNum.value = 1
      details.value = []
      loadDetails()
    }

    function onLoadMore() {
      if (hasMore.value && !loading.value) {
        loadDetails(true)
      }
    }

    function onRetry() {
      loadDetails()
    }

    onLoad(() => {
      loadDetails()
    })

    return {
      details, loading, error, hasMore, selectedType, currentPoints,
      typeOptions, getTypeIcon,
      loadDetails, onTypeChange, onLoadMore, onRetry
    }
  }
}
</script>

<style scoped>
.detail-page {
  height: 100vh;
  background: #f5f6fa;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.loading-wrapper,
.error-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 200rpx 40rpx;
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
  margin-right: 12rpx;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.loading-text,
.error-text {
  margin-top: 20rpx;
  font-size: 26rpx;
  color: #666;
}

.retry-btn {
  margin-top: 24rpx;
  padding: 16rpx 48rpx;
  background: #667eea;
  color: #fff;
  border-radius: 32rpx;
  font-size: 26rpx;
}

.main-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* 顶部余额卡片 */
.summary-card {
  position: relative;
  margin: 20rpx 24rpx 8rpx;
  padding: 36rpx 36rpx;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 24rpx;
  color: #fff;
  overflow: hidden;
  box-shadow: 0 8rpx 24rpx rgba(102, 126, 234, 0.28);
}

.summary-deco {
  position: absolute;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.08);
}

.summary-deco.circle-1 {
  width: 220rpx;
  height: 220rpx;
  right: -60rpx;
  top: -80rpx;
}

.summary-deco.circle-2 {
  width: 120rpx;
  height: 120rpx;
  right: 120rpx;
  bottom: -50rpx;
}

.summary-row {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.summary-left {
  display: flex;
  flex-direction: column;
}

.summary-label {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.75);
  margin-bottom: 10rpx;
}

.summary-value {
  font-size: 64rpx;
  font-weight: 700;
  font-family: 'DIN Alternate', 'Arial', sans-serif;
  line-height: 1.1;
  letter-spacing: 1rpx;
}

.summary-badge {
  width: 88rpx;
  height: 88rpx;
  background: rgba(255, 255, 255, 0.18);
  border: 1rpx solid rgba(255, 255, 255, 0.25);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.summary-badge-icon {
  font-size: 44rpx;
}

/* 筛选类型 */
.filter-bar {
  background: #f5f6fa;
  padding: 16rpx 24rpx 4rpx;
}

.type-filter {
  white-space: nowrap;
  display: flex;
}

.filter-item {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 12rpx 26rpx;
  background: #fff;
  border-radius: 28rpx;
  font-size: 24rpx;
  color: #666;
  font-weight: 600;
  transition: all 0.25s ease;
  flex-shrink: 0;
  margin-right: 12rpx;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.04);
}

.filter-item.active {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
  box-shadow: 0 4rpx 12rpx rgba(102, 126, 234, 0.32);
}

/* 空状态 */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: 1;
  padding: 100rpx 40rpx;
  color: #999;
}

.empty-icon {
  font-size: 120rpx;
  margin-bottom: 24rpx;
  opacity: 0.6;
}

.empty-text {
  font-size: 32rpx;
  color: #666;
  font-weight: 600;
  margin-bottom: 12rpx;
}

.empty-tip {
  font-size: 26rpx;
  color: #999;
  text-align: center;
}

/* 明细列表 */
.details-scroll {
  flex: 1;
  height: 0;
  padding: 12rpx 24rpx 24rpx;
  box-sizing: border-box;
}

/* 列表卡片容器：同一卡片内用分隔线分组 */
.list-card {
  background: #fff;
  border-radius: 20rpx;
  padding: 0 24rpx;
  box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.05);
}

.detail-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 24rpx 0;
}

.detail-item.divided {
  border-top: 1rpx solid #f2f3f7;
}

.item-left {
  display: flex;
  align-items: center;
  gap: 20rpx;
  flex: 1;
  min-width: 0;
}

.item-icon {
  width: 72rpx;
  height: 72rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 32rpx;
  flex-shrink: 0;
  background: #eef1fd;
}

.item-icon.gain {
  background: #e8f7e9;
}

.item-icon.loss {
  background: #fff1ec;
}

.item-info {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  min-width: 0;
}

.item-type {
  font-size: 28rpx;
  color: #2b2f3a;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.item-time {
  font-size: 22rpx;
  color: #a5a8b3;
  font-weight: 400;
}

.item-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8rpx;
  flex-shrink: 0;
}

.item-change {
  font-size: 32rpx;
  font-weight: 800;
  font-family: 'DIN Alternate', 'Arial', sans-serif;
  letter-spacing: 1rpx;
}

.item-change.gain {
  color: #3fb564;
}

.item-change.loss {
  color: #ff6b5b;
}

.item-after {
  font-size: 20rpx;
  color: #a5a8b3;
  font-weight: 500;
}

/* 加载提示 */
.loading-more,
.end-tip {
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 24rpx;
  color: #a5a8b3;
  font-size: 24rpx;
  font-weight: 500;
}

.end-line {
  width: 48rpx;
  height: 1rpx;
  background: #dcdfe8;
  margin: 0 16rpx;
}

.bottom-placeholder {
  height: 20rpx;
}
</style>
