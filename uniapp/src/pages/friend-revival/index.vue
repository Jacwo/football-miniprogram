<template>
  <view class="revival-page">
    <!-- 顶部活动横幅 -->
    <view class="banner">
      <view class="banner-fire">🔥</view>
      <text class="banner-title">老友回归</text>
      <text class="banner-desc">如果你用过老版本小程序，输入你曾经的昵称，免费领取 {{ vipDays || 7 }} 天VIP</text>
      <view class="banner-tags">
        <view class="banner-tag">每位用户仅一次机会</view>
        <view class="banner-tag">新老VIP到期时间自动叠加</view>
      </view>
    </view>

    <!-- 未登录 -->
    <view v-if="!isLoggedIn" class="card login-card">
      <text class="login-emoji">🔒</text>
      <text class="login-tip">登录后即可参与活动</text>
      <button class="btn btn-primary" @tap="onGoLogin">去登录</button>
    </view>

    <!-- 加载中 -->
    <view v-else-if="statusLoading" class="card loading-card">
      <text class="loading-text">加载中...</text>
    </view>

    <!-- 机会已使用：已参与状态 -->
    <view v-else-if="used" class="card used-card">
      <view class="used-icon">🎉</view>
      <text class="used-title">已参与活动</text>
      <text class="used-desc">你已成功领取 {{ vipDays }} 天VIP</text>
      <view v-if="vipExpireTime" class="used-expire">
        <text class="used-expire-label">VIP有效期至</text>
        <text class="used-expire-value">{{ vipExpireTime }}</text>
      </view>
      <button class="btn btn-plain" @tap="onGoVip">查看会员中心</button>
    </view>

    <!-- 可参与：输入名字领取 -->
    <view v-else class="card form-card">
      <text class="form-title">输入你曾经使用过的昵称</text>
      <text class="form-hint">老版本小程序的用户输入当时的昵称（与当前昵称不同），即可领取 {{ vipDays || 7 }} 天VIP</text>
      <view class="input-box">
        <input
          v-model="inputName"
          class="input"
          type="text"
          maxlength="20"
          placeholder="请输入曾经的昵称"
          placeholder-class="input-placeholder"
          confirm-type="done"
          @confirm="onClaim"
        />
      </view>
      <button class="btn btn-primary" :disabled="claiming" @tap="onClaim">
        {{ claiming ? '领取中...' : `领取${vipDays || 7}天VIP` }}
      </button>
      <text class="form-note">提示：输入的昵称与当前昵称相同将无法领取，不会消耗机会</text>
    </view>

    <view class="safe-area-bottom"></view>
  </view>
</template>

<script>
import { useUserStore } from '@/store/user'
import { getFriendRevivalStatus, friendRevival, getUserInfoById } from '@/api/user'

export default {
  data() {
    return {
      statusLoading: true,
      used: false,
      vipDays: 7,
      vipExpireTime: '',
      inputName: '',
      claiming: false
    }
  },
  computed: {
    userStore() {
      return useUserStore()
    },
    isLoggedIn() {
      return this.userStore.isLoggedIn
    }
  },
  onLoad() {
    this.loadStatus()
  },
  onShow() {
    // 从登录页返回后重新加载状态
    if (this.isLoggedIn && !this.statusLoading) this.loadStatus()
  },
  methods: {
    async loadStatus() {
      if (!this.isLoggedIn) {
        this.statusLoading = false
        return
      }
      this.statusLoading = true
      try {
        const data = await getFriendRevivalStatus()
        this.used = !!(data && data.used)
        this.vipDays = (data && data.vipDays) || 7
        this.vipExpireTime = (data && data.vipExpireTime) || ''
      } catch (e) {
        // 接口异常时默认展示可参与状态
        this.used = false
      }
      this.statusLoading = false
    },
    async onClaim() {
      const name = (this.inputName || '').trim()
      if (!name) { uni.showToast({ title: '请输入名字', icon: 'none' }); return }
      if (this.claiming) return
      this.claiming = true
      try {
        const data = await friendRevival(name)
        // code=0：领取成功，展示到期时间并刷新本地用户信息
        this.used = true
        this.vipDays = (data && data.vipDays) || 7
        this.vipExpireTime = (data && data.vipExpireTime) || ''
        uni.showModal({
          title: '领取成功',
          content: `${(data && data.message) || `领取成功，已获赠${this.vipDays}天VIP`}` +
            (this.vipExpireTime ? `，VIP有效期至 ${this.vipExpireTime}` : ''),
          showCancel: false,
          success: () => this.refreshUserInfo()
        })
      } catch (e) {
        // 业务失败（code=50000）请求层已 toast 提示；
        // “名字与当前昵称相同”不消耗机会，可继续重新输入，无需额外处理
      }
      this.claiming = false
    },
    async refreshUserInfo() {
      try {
        const uid = this.userStore.userInfo?.id
        if (uid) {
          const latest = await getUserInfoById(uid)
          if (latest) this.userStore.updateLocalUserInfo(latest)
        }
      } catch (e) { /* 静默 */ }
    },
    onGoLogin() { uni.navigateTo({ url: '/pages/login/login' }) },
    onGoVip() { uni.navigateTo({ url: '/pages/vip/index' }) }
  }
}
</script>

<style scoped>
.revival-page {
  min-height: 100vh;
  background-color: #f5f5f5;
  box-sizing: border-box;
}

/* 顶部横幅 */
.banner {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 60rpx 40rpx 50rpx;
  background: linear-gradient(135deg, #ff7043 0%, #f4436c 100%);
  color: #fff;
}
.banner-fire {
  font-size: 88rpx;
  line-height: 1;
  margin-bottom: 16rpx;
}
.banner-title {
  font-size: 44rpx;
  font-weight: bold;
  letter-spacing: 4rpx;
  margin-bottom: 12rpx;
}
.banner-desc {
  font-size: 26rpx;
  opacity: 0.95;
  margin-bottom: 24rpx;
  text-align: center;
}
.banner-tags {
  display: flex;
  gap: 16rpx;
}
.banner-tag {
  font-size: 20rpx;
  padding: 6rpx 16rpx;
  border-radius: 20rpx;
  background: rgba(255, 255, 255, 0.2);
  color: #fff;
}

/* 卡片 */
.card {
  margin: 24rpx;
  padding: 40rpx 32rpx;
  background: #fff;
  border-radius: 20rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.05);
  display: flex;
  flex-direction: column;
  align-items: center;
}

/* 未登录 */
.login-emoji { font-size: 72rpx; margin-bottom: 16rpx; }
.login-tip { font-size: 28rpx; color: #666; margin-bottom: 32rpx; }

/* 加载中 */
.loading-card { padding: 80rpx 32rpx; }
.loading-text { font-size: 28rpx; color: #999; }

/* 已参与 */
.used-icon { font-size: 88rpx; line-height: 1; margin-bottom: 16rpx; }
.used-title { font-size: 36rpx; font-weight: bold; color: #333; margin-bottom: 12rpx; }
.used-desc { font-size: 26rpx; color: #666; margin-bottom: 32rpx; }
.used-expire {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 20rpx 32rpx;
  background: #fff7f0;
  border-radius: 14rpx;
  margin-bottom: 32rpx;
}
.used-expire-label { font-size: 26rpx; color: #999; }
.used-expire-value { font-size: 28rpx; font-weight: bold; color: #f4436c; }

/* 表单 */
.form-card { align-items: stretch; }
.form-title {
  font-size: 34rpx;
  font-weight: bold;
  color: #333;
  text-align: center;
  margin-bottom: 12rpx;
}
.form-hint {
  font-size: 24rpx;
  color: #999;
  text-align: center;
  margin-bottom: 36rpx;
}
.input-box {
  display: flex;
  align-items: center;
  padding: 0 24rpx;
  height: 92rpx;
  background: #f7f8fa;
  border: 2rpx solid #ebedf0;
  border-radius: 16rpx;
  margin-bottom: 32rpx;
  transition: border-color 0.2s;
}
.input-box:focus-within { border-color: #f4436c; }
.input { flex: 1; font-size: 30rpx; color: #333; }
.input-placeholder { color: #c0c4cc; }
.form-note {
  font-size: 22rpx;
  color: #c0c4cc;
  text-align: center;
  margin-top: 24rpx;
  line-height: 1.6;
}

/* 按钮 */
.btn {
  width: 100%;
  height: 92rpx;
  line-height: 92rpx;
  border-radius: 46rpx;
  font-size: 32rpx;
  font-weight: bold;
  border: none;
}
.btn::after { border: none; }
.btn-primary {
  background: linear-gradient(135deg, #ff7043 0%, #f4436c 100%);
  color: #fff;
}
.btn-primary[disabled] { opacity: 0.6; color: #fff; }
.btn-plain {
  width: 60%;
  background: #fff;
  color: #f4436c;
  border: 2rpx solid #f4436c;
  box-sizing: border-box;
}

.safe-area-bottom { height: env(safe-area-inset-bottom); }
</style>
