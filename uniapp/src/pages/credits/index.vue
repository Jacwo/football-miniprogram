<template>
  <view class="credits-page">
    <!-- 头部 -->
    <view class="header">
      <view class="header-content">
        <view class="header-top">
          <text class="header-title">积分充值</text>
          <view class="credits-balance" v-if="userInfo">
            <text class="balance-icon">💎</text>
            <text class="balance-value">{{ userInfo?.credits || userInfo?.points || 0 }}</text>
          </view>
        </view>
        <text class="header-desc">让您的分析更强大</text>
      </view>
    </view>

    <!-- 支付成功，权益发放中横幅 -->
    <view v-if="delivering" class="deliver-banner">
      <view class="deliver-spinner"></view>
      <text class="deliver-text">支付成功，权益发放中，请稍候…</text>
    </view>

    <!-- 套餐选择 -->
    <view class="section">
      <view class="section-title">选择充值套餐</view>
      <view class="package-loading" v-if="pkgLoading">
        <view class="loading-spinner"></view>
        <text>加载套餐...</text>
      </view>
      <view class="package-list" v-else>
        <view
          class="package-card"
          :class="{ selected: selectedPkg?.id === pkg.id, popular: pkg.popular }"
          v-for="pkg in packages"
          :key="pkg.id"
          @click="onSelectPackage(pkg)"
        >
          <view class="popular-badge" v-if="pkg.popular">热销</view>
          <view class="pkg-points">{{ pkg.points }}</view>
          <view class="pkg-unit">积分</view>
          <view class="pkg-price-row">
            <text class="pkg-price">¥{{ pkg.price }}</text>
            <text class="pkg-original-price" v-if="pkg.originalPrice && pkg.originalPrice > pkg.price">¥{{ pkg.originalPrice }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 积分用途 -->
    <view class="section">
      <view class="section-title">积分用途</view>
      <view class="usage-list">
        <view class="usage-item" v-for="item in usageList" :key="item.title">
          <view class="usage-icon">{{ item.icon }}</view>
          <view class="usage-info">
            <view class="usage-title">{{ item.title }}</view>
            <view class="usage-desc">{{ item.desc }}</view>
          </view>
        </view>
      </view>
    </view>

    <!-- 充值按钮 -->
    <view class="btn-area">
      <view class="recharge-btn" @click="onConfirmPurchase" :class="{ disabled: !selectedPkg }">
        立即充值
      </view>
    </view>
    <view class="bottom-placeholder"></view>

    <!-- 支付方式选择弹窗 -->
    <view class="action-overlay" v-if="showActionSheet" @click="showActionSheet = false">
      <view class="action-sheet" @click.stop>
        <view class="action-title">选择支付方式</view>
        <view class="action-item" @click="doWechatPay">
          <view class="action-icon wechat">💳</view>
          <view class="action-info">
            <view class="action-name">微信支付</view>
            <view class="action-desc">微信扫码支付</view>
          </view>
        </view>
        <view class="action-item" @click="doCustomerService">
          <view class="action-icon">💬</view>
          <view class="action-info">
            <view class="action-name">客服充值</view>
            <view class="action-desc">联系客服充值</view>
          </view>
        </view>
        <view class="action-cancel" @click="showActionSheet = false">取消</view>
      </view>
    </view>

    <!-- 客服充值弹窗 -->
    <view class="cs-overlay" v-if="showCsPopup" @click="showCsPopup = false">
      <view class="cs-popup" @click.stop>
        <view class="cs-close" @click="showCsPopup = false">✕</view>
        <view class="cs-title">联系客服充值</view>
        <view class="cs-info">
          <text>请扫描下方二维码联系客服</text>
          <text class="cs-pkg-info">充值套餐: {{ selectedPkg?.points }}积分 / ¥{{ selectedPkg?.price }}</text>
        </view>
        <image class="cs-qrcode-img" src="https://ai-football.cn/me.png" mode="widthFix"></image>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, watch } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import * as userApi from '@/api/user'
import * as skuApi from '@/api/sku'
import * as payApi from '@/api/pay'
import { useUserStore } from '@/store/user'

const userStore = useUserStore()
const userInfo = ref(null)
const packages = ref([])
const pkgLoading = ref(true)
const selectedPkg = ref(null)
const showActionSheet = ref(false)
const showCsPopup = ref(false)
const delivering = ref(false)

const usageList = [
  { icon: '🤖', title: 'AI分析', desc: '消耗积分获取AI智能分析结果' },
  { icon: '📊', title: '赛事情报', desc: '查看比赛详细情报数据' },
  { icon: '💬', title: '客服咨询', desc: '积分消费相关问题咨询' }
]

// 降级套餐数据
const fallbackPackages = [
  { id: 1, points: 10, price: 1, popular: false },
  { id: 2, points: 50, price: 5, popular: false },
  { id: 3, points: 120, price: 10, popular: true },
  { id: 4, points: 200, price: 15, popular: false }
]

onLoad(() => {
  loadUserInfo()
  loadSkuList()
})

async function loadUserInfo() {
  try {
    // 始终请求最新数据，避免本地缓存导致积分不刷新
    const res = await userApi.getUserInfo(userInfo.value?.id)
    userInfo.value = res.data || res
  } catch (e) {
    console.error('加载用户信息失败:', e)
  }
}

async function loadSkuList() {
  pkgLoading.value = true
  try {
    const res = await skuApi.getSkuList({ category: 2 })
    const list = res.data || res || []
    if (list && list.length > 0) {
      packages.value = list.map(item => ({
        id: item.id,
        // 积分数量：优先 points/credits，兼容 validDays（积分存在该字段），兜底从名称解析
        points: item.points || item.credits || item.validDays || parseInt(item.name) || 0,
        price: item.priceYuan != null ? parseFloat(item.priceYuan) : (item.price ? item.price / 100 : 0),
        originalPrice: item.originalPriceYuan != null ? parseFloat(item.originalPriceYuan) : (item.originalPrice ? item.originalPrice / 100 : null),
        popular: item.isPopular || item.popular || false
      }))
    } else {
      packages.value = fallbackPackages
    }
  } catch (e) {
    console.error('加载套餐失败:', e)
    packages.value = fallbackPackages
  }
  pkgLoading.value = false
}

function onSelectPackage(pkg) {
  selectedPkg.value = pkg
}

function onConfirmPurchase() {
  if (!selectedPkg.value) {
    uni.showToast({ title: '请选择套餐', icon: 'none' })
    return
  }
  showActionSheet.value = true
}

async function doWechatPay() {
  showActionSheet.value = false
  // 虚拟支付兼容性检查（iOS 不支持、基础库过低）
  const support = payApi.checkVirtualPaySupport()
  if (!support.supported) {
    payApi.showVirtualPayUnsupportedModal(support.reason)
    return
  }
  uni.showLoading({ title: '创建订单中...' })
  try {
    // 1. wx.login 获取一次性 code
    const loginRes = await new Promise((resolve, reject) => {
      uni.login({ success: resolve, fail: reject })
    })
    // 支付发起前记录当前积分（发货很快时回调后再取会拿到已加积分的新值，导致到账检测失效）
    const beforeBalance = Number(userInfo.value?.credits || userInfo.value?.points || userInfo.value?.balance || userInfo.value?.integral || 0)
    // 2. 创建虚拟支付订单
    const order = await payApi.createVirtualPay({
      skuId: selectedPkg.value.id,
      code: loginRes.code,
      userId: userInfo.value?.id,
      buyQuantity: 1,
      attach: `积分充值${selectedPkg.value.points}`
    })
    uni.hideLoading()
    // 3. 调起虚拟支付（signData 原样传递）
    await payApi.requestVirtualPayment(order)
    // 4. 支付成功：页面横幅提示发放中，轮询订单状态/用户信息检测到账
    delivering.value = true
    pollRefreshUserInfo(beforeBalance, order && order.outTradeNo)
  } catch (e) {
    uni.hideLoading()
    handleVirtualPayError(e)
  }
}

// 权益异步发放：轮询检测（2s/6s/12s/20s/30s）
// 优先查订单状态（paid=true 服务端已补发权益），查询失败时回退到积分比对
function pollRefreshUserInfo(beforeBalance, outTradeNo) {
  const delays = [2000, 6000, 12000, 20000, 30000]
  let finished = false
  delays.forEach((d, i) => setTimeout(async () => {
    if (finished) return
    // 1) 订单状态查询
    if (outTradeNo) {
      try {
        const st = await payApi.queryOrderStatus(outTradeNo)
        if (st && st.paid) {
          const info = await refreshUserInfo()
          finished = true
          delivering.value = false
          const balance = info ? Number(info.credits || info.points || info.balance || info.integral || 0) : 0
          const diff = balance - beforeBalance
          const msg = diff > 0 ? `积分到账 +${diff}` : '积分已到账'
          setTimeout(() => uni.showToast({ title: msg, icon: 'success', duration: 2500 }), 600)
          return
        }
        if (st && [2, 3, 4].includes(st.status)) {
          finished = true
          delivering.value = false
          uni.showModal({ title: '支付结果', content: `订单${st.statusName || '未成功'}，如有疑问请联系客服`, showCancel: false, confirmText: '知道了' })
          return
        }
      } catch (e) { /* 订单查询失败（虚拟支付订单可能不适用此接口），退回积分比对 */ }
    }
    // 2) 兜底：用户信息积分比对
    try {
      const info = await refreshUserInfo()
      if (info) {
        const balance = Number(info.credits || info.points || info.balance || info.integral || 0)
        if (balance > beforeBalance) {
          finished = true
          delivering.value = false
          setTimeout(() => uni.showToast({ title: `积分到账 +${balance - beforeBalance}`, icon: 'success', duration: 2500 }), 600)
          return
        }
      }
    } catch (e) { /* 静默，下轮继续 */ }
    // 全部轮询结束仍未到账
    if (i === delays.length - 1) {
      finished = true
      delivering.value = false
      uni.showModal({
        title: '权益发放中',
        content: '积分仍在发放确认中，一般1~5分钟内到账；如长时间未到账请联系客服。',
        showCancel: false,
        confirmText: '知道了'
      })
    }
  }, d))
}

// 拉取最新用户信息并同步页面/全局
async function refreshUserInfo() {
  const res = await userApi.getUserInfo(userInfo.value?.id)
  const info = res.data || res
  if (info) {
    userInfo.value = info
    if (userStore.fetchUserInfo) userStore.fetchUserInfo()
  }
  return info
}

function handleVirtualPayError(e) {
  const errCode = e && e.errCode
  if (errCode === -2) {
    uni.showToast({ title: '已取消支付', icon: 'none' })
  } else if (errCode === -15007 || errCode === -15005) {
    uni.showToast({ title: '登录态已过期，请重试', icon: 'none' })
  } else if (errCode === -15002) {
    uni.showToast({ title: '订单异常，请重试', icon: 'none' })
  } else {
    payApi.showVirtualPayUnsupportedModal((e && (e.errMsg || e.message)) || '支付失败，请重试；如 iOS 无法支付可联系客服')
  }
}

function doCustomerService() {
  showActionSheet.value = false
  showCsPopup.value = true
}

function onHideCsPopup() {
  showCsPopup.value = false
}
</script>

<style scoped>
.credits-page {
  min-height: 100vh;
  background: #f5f7fa;
}

/* 权益发放中横幅 */
.deliver-banner {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin: 20rpx 24rpx 0;
  padding: 20rpx 24rpx;
  background: #eaf7ee;
  border: 1rpx solid #bfe5cb;
  border-radius: 14rpx;
}
.deliver-spinner {
  width: 28rpx;
  height: 28rpx;
  border: 4rpx solid #bfe5cb;
  border-top-color: #34a853;
  border-radius: 50%;
  animation: deliverSpin 0.8s linear infinite;
  flex-shrink: 0;
}
@keyframes deliverSpin {
  to { transform: rotate(360deg); }
}
.deliver-text {
  font-size: 24rpx;
  color: #2e7d43;
  font-weight: 600;
}

/* 头部 */
.header {
  background: linear-gradient(120deg, #667eea 0%, #764ba2 30%, #8e5cf6 50%, #764ba2 70%, #667eea 100%);
  background-size: 300% 100%;
  animation: gradientShift 8s linear infinite;
  padding: 60rpx 24rpx 70rpx;
  position: relative;
  overflow: hidden;
}

@keyframes gradientShift {
  to { background-position: 300% 0; }
}

.header::before,
.header::after {
  content: '';
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
}

.header::before {
  width: 360rpx;
  height: 360rpx;
  top: -140rpx;
  right: -100rpx;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.22) 0%, transparent 70%);
  animation: floatOrb 6s ease-in-out infinite;
}

.header::after {
  width: 220rpx;
  height: 220rpx;
  bottom: -100rpx;
  left: -60rpx;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.16) 0%, transparent 70%);
  animation: floatOrb 7s ease-in-out 1.5s infinite;
}

@keyframes floatOrb {
  0%, 100% { transform: translate(0, 0); }
  50% { transform: translate(-16rpx, 20rpx); }
}

.header-content {
  position: relative;
  z-index: 1;
}

.header-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12rpx;
}

.header-title {
  font-size: 36rpx;
  font-weight: 700;
  color: #fff;
  letter-spacing: 2rpx;
}

.credits-balance {
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 10rpx 22rpx;
  background: rgba(255, 255, 255, 0.2);
  border: 1rpx solid rgba(255, 255, 255, 0.35);
  border-radius: 30rpx;
  backdrop-filter: blur(10rpx);
  animation: balancePulse 2.5s ease-in-out infinite;
}

@keyframes balancePulse {
  0%, 100% { box-shadow: 0 0 0 rgba(255, 255, 255, 0); }
  50% { box-shadow: 0 0 20rpx rgba(255, 255, 255, 0.3); }
}

.balance-icon {
  font-size: 24rpx;
}

.balance-value {
  font-size: 28rpx;
  font-weight: 700;
  color: #fff;
}

.header-desc {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.85);
  letter-spacing: 1rpx;
}

/* 套餐区域 */
.section {
  margin: 24rpx;
}

.section-title {
  font-size: 28rpx;
  font-weight: 700;
  color: #333;
  margin-bottom: 20rpx;
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.section-title::before {
  content: '';
  width: 8rpx;
  height: 26rpx;
  border-radius: 4rpx;
  background: linear-gradient(180deg, #667eea, #764ba2);
}

.package-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 60rpx 0;
  color: #999;
  font-size: 26rpx;
}

.package-list {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16rpx;
}

.package-card {
  background: #fff;
  border-radius: 24rpx;
  padding: 34rpx 20rpx;
  text-align: center;
  position: relative;
  border: 2rpx solid rgba(102, 126, 234, 0);
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 4rpx 16rpx rgba(31, 45, 97, 0.06);
  overflow: hidden;
}

.package-card.selected {
  border-color: #667eea;
  background: linear-gradient(160deg, #f3f5ff 0%, #ffffff 60%);
  box-shadow: 0 12rpx 36rpx rgba(102, 126, 234, 0.28);
  transform: translateY(-6rpx) scale(1.02);
}

.package-card.selected::after {
  content: '✓';
  position: absolute;
  top: 0;
  right: 0;
  width: 44rpx;
  height: 44rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
  font-size: 24rpx;
  font-weight: 700;
  border-radius: 0 22rpx 0 16rpx;
}

.package-card.popular {
  border-color: rgba(255, 138, 66, 0.45);
}

.package-card.popular.selected {
  border-color: #667eea;
}

.popular-badge {
  position: absolute;
  top: 0;
  right: 0;
  background: linear-gradient(135deg, #ff8c42 0%, #ff6b6b 100%);
  color: #fff;
  font-size: 20rpx;
  padding: 4rpx 16rpx;
  border-radius: 0 16rpx 0 12rpx;
  font-weight: 600;
}

.pkg-points {
  font-size: 52rpx;
  font-weight: 800;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  line-height: 1.2;
  text-shadow: 0 4rpx 16rpx rgba(102, 126, 234, 0.18);
}

.package-card.selected .pkg-points {
  background: linear-gradient(135deg, #8e5cf6 0%, #5a3fd8 100%);
  -webkit-background-clip: text;
  background-clip: text;
}

.pkg-unit {
  font-size: 24rpx;
  color: #999;
  margin: 6rpx 0 16rpx;
}

.pkg-price-row {
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 10rpx;
}

.pkg-price {
  font-size: 32rpx;
  font-weight: 700;
  color: #ff6b6b;
}

.pkg-original-price {
  font-size: 22rpx;
  color: #bbb;
  text-decoration: line-through;
}

/* 积分用途 */
.usage-list {
  background: #fff;
  border-radius: 12rpx;
  padding: 12rpx;
}

.usage-item {
  display: flex;
  align-items: center;
  padding: 20rpx 16rpx;
  gap: 20rpx;
}

.usage-item + .usage-item {
  border-top: 1rpx solid #f5f5f5;
}

.usage-icon {
  width: 64rpx;
  height: 64rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 36rpx;
  background: linear-gradient(135deg, rgba(102, 126, 234, 0.12), rgba(118, 75, 162, 0.12));
  border: 1rpx solid rgba(102, 126, 234, 0.15);
  border-radius: 16rpx;
  flex-shrink: 0;
}

.usage-title {
  font-size: 26rpx;
  font-weight: 600;
  color: #333;
}

.usage-desc {
  font-size: 22rpx;
  color: #999;
  margin-top: 4rpx;
}

/* 按钮 */
.btn-area {
  padding: 0 24rpx;
  margin-top: 40rpx;
}

.recharge-btn {
  height: 92rpx;
  background: linear-gradient(120deg, #667eea 0%, #764ba2 50%, #8e5cf6 100%);
  background-size: 200% 100%;
  animation: btnGradient 4s linear infinite;
  border-radius: 46rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 32rpx;
  font-weight: 700;
  letter-spacing: 4rpx;
  position: relative;
  overflow: hidden;
  box-shadow: 0 10rpx 30rpx rgba(102, 126, 234, 0.4);
  transition: transform 0.15s;
}

@keyframes btnGradient {
  to { background-position: 200% 0; }
}

.recharge-btn::after {
  content: '';
  position: absolute;
  top: 0;
  left: -80%;
  width: 50%;
  height: 100%;
  background: linear-gradient(100deg, transparent, rgba(255, 255, 255, 0.45), transparent);
  transform: skewX(-20deg);
  animation: btnShine 2.8s ease-in-out infinite;
}

@keyframes btnShine {
  to { left: 130%; }
}

.recharge-btn:active {
  transform: scale(0.97);
}

.recharge-btn.disabled {
  opacity: 0.5;
}

.recharge-btn.disabled::after {
  animation: none;
}

.bottom-placeholder {
  height: calc(40rpx + env(safe-area-inset-bottom));
}

/* 支付方式弹窗 */
.action-overlay {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 200;
  display: flex;
  align-items: flex-end;
}

.action-sheet {
  width: 100%;
  background: #fff;
  border-radius: 24rpx 24rpx 0 0;
  padding: 30rpx 24rpx calc(30rpx + env(safe-area-inset-bottom));
}

.action-title {
  font-size: 30rpx;
  font-weight: 600;
  text-align: center;
  margin-bottom: 30rpx;
  color: #333;
}

.action-item {
  display: flex;
  align-items: center;
  padding: 24rpx 20rpx;
  gap: 24rpx;
  border-radius: 12rpx;
  background: #f8f9fc;
  margin-bottom: 16rpx;
}

.action-icon {
  width: 72rpx;
  height: 72rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 40rpx;
  border-radius: 50%;
  background: #eee;
}

.action-icon.wechat {
  background: #07c160;
}

.action-name {
  font-size: 28rpx;
  font-weight: 600;
  color: #333;
}

.action-desc {
  font-size: 22rpx;
  color: #999;
  margin-top: 4rpx;
}

.action-cancel {
  text-align: center;
  padding: 24rpx 0;
  font-size: 28rpx;
  color: #999;
  margin-top: 8rpx;
}

/* 客服弹窗 */
.cs-overlay {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 300;
  display: flex;
  align-items: center;
  justify-content: center;
}

.cs-popup {
  background: #fff;
  border-radius: 24rpx;
  padding: 50rpx 40rpx;
  width: 560rpx;
  position: relative;
  text-align: center;
}

.cs-close {
  position: absolute;
  top: 20rpx;
  right: 20rpx;
  width: 48rpx;
  height: 48rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28rpx;
  color: #999;
}

.cs-title {
  font-size: 32rpx;
  font-weight: 700;
  color: #333;
  margin-bottom: 20rpx;
}

.cs-info {
  font-size: 26rpx;
  color: #666;
  line-height: 1.6;
  margin-bottom: 24rpx;
}

.cs-pkg-info {
  display: block;
  color: #667eea;
  font-weight: 600;
  margin-top: 8rpx;
}

.cs-qrcode-img {
  width: 400rpx;
  margin: 0 auto;
  display: block;
  border-radius: 12rpx;
}

/* 加载动画 */
.loading-spinner {
  width: 40rpx;
  height: 40rpx;
  border: 3rpx solid #f0f0f0;
  border-top-color: #667eea;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

.loading-spinner.small {
  width: 24rpx;
  height: 24rpx;
  border-width: 2rpx;
}

@keyframes spin { to { transform: rotate(360deg); } }
</style>
