// pages/login/index.js - 登录页
const userStore = require('../../store/user')

Page({
  data: {
    loginMode: 'wx', // 默认微信登录
    phone: '',
    code: '',
    agreed: false,
    countdown: 0,
    loading: false,
    sendingCode: false,
    wxLoading: false
  },

  onLoad() {
    // 检查是否已登录
    if (userStore.isLoggedIn()) {
      this.navigateBack()
    }
  },

  // 暂不登录，先体验
  onSkip() {
    this.navigateBack()
  },

  // 切换登录方式
  onSwitchMode(e) {
    const mode = e.currentTarget.dataset.mode
    if (mode !== this.data.loginMode) {
      this.setData({ loginMode: mode })
    }
  },

  // 手机号输入
  onPhoneInput(e) {
    this.setData({ phone: e.detail.value })
  },

  // 验证码输入
  onCodeInput(e) {
    this.setData({ code: e.detail.value })
  },

  // 协议勾选
  onAgreeChange(e) {
    this.setData({ agreed: e.detail.value.length > 0 })
  },

  // 发送验证码
  async onSendCode() {
    const { phone, sendingCode, countdown } = this.data

    if (sendingCode || countdown > 0) return

    // 验证手机号
    if (!this.validatePhone(phone)) {
      wx.showToast({
        title: '请输入正确的手机号',
        icon: 'none'
      })
      return
    }

    this.setData({ sendingCode: true })

    try {
      const result = await userStore.sendSms(phone)

      if (result.success) {
        wx.showToast({
          title: '验证码已发送',
          icon: 'success'
        })
        this.startCountdown()
      } else {
        wx.showToast({
          title: result.message || '发送失败',
          icon: 'none'
        })
      }
    } catch (e) {
      wx.showToast({
        title: '发送失败',
        icon: 'none'
      })
    } finally {
      this.setData({ sendingCode: false })
    }
  },

  // 开始倒计时
  startCountdown() {
    this.setData({ countdown: 60 })

    this._countdownTimer = setInterval(() => {
      const { countdown } = this.data
      if (countdown <= 1) {
        clearInterval(this._countdownTimer)
        this.setData({ countdown: 0 })
      } else {
        this.setData({ countdown: countdown - 1 })
      }
    }, 1000)
  },

  // 登录
  async onLogin() {
    const { phone, code, agreed, loading } = this.data

    if (loading) return

    // 验证表单
    if (!this.validatePhone(phone)) {
      wx.showToast({
        title: '请输入正确的手机号',
        icon: 'none'
      })
      return
    }

    if (!code || code.length < 4) {
      wx.showToast({
        title: '请输入验证码',
        icon: 'none'
      })
      return
    }

    if (!agreed) {
      wx.showToast({
        title: '请先同意用户协议',
        icon: 'none'
      })
      return
    }

    // 二次确认：用户可拒绝登录
    const confirmed = await new Promise((resolve) => {
      wx.showModal({
        title: '确认登录',
        content: '是否使用该手机号登录？',
        confirmText: '确认登录',
        cancelText: '拒绝',
        success: (res) => resolve(res.confirm)
      })
    })
    if (!confirmed) return

    this.setData({ loading: true })

    try {
      const result = await userStore.login(phone, code)

      if (result.success) {
        wx.showToast({
          title: '登录成功',
          icon: 'success'
        })

        // 检查是否有待分析的比赛
        const app = getApp()
        const hasPendingAnalysis = !!app.globalData.pendingAnalysisMatch

        this._navigateTimer = setTimeout(() => {
          this._navigateTimer = null;
          if (hasPendingAnalysis) {
            // 返回首页，首页会自动处理待分析的比赛
            wx.switchTab({ url: '/pages/index/index' })
          } else {
            this.navigateBack()
          }
        }, 1000)
      } else {
        wx.showToast({
          title: result.message || '登录失败',
          icon: 'none'
        })
      }
    } catch (e) {
      wx.showToast({
        title: '登录失败',
        icon: 'none'
      })
    } finally {
      this.setData({ loading: false })
    }
  },

  // 验证手机号
  validatePhone(phone) {
    return /^1[3-9]\d{9}$/.test(phone)
  },

  // 返回上一页或首页
  navigateBack() {
    const pages = getCurrentPages()
    if (pages.length > 1) {
      wx.navigateBack()
    } else {
      wx.switchTab({ url: '/pages/index/index' })
    }
  },

  // 查看用户协议
  onViewAgreement() {
    wx.navigateTo({
      url: '/pages/agreement/index?type=user'
    })
  },

  // 查看隐私政策
  onViewPrivacy() {
    wx.navigateTo({
      url: '/pages/agreement/index?type=privacy'
    })
  },

  // 微信登录
  async onWxLogin() {
    const { agreed, wxLoading } = this.data

    if (wxLoading) return

    if (!agreed) {
      wx.showToast({
        title: '请先同意用户协议',
        icon: 'none'
      })
      return
    }

    // 二次确认：用户可拒绝登录
    const confirmed = await new Promise((resolve) => {
      wx.showModal({
        title: '确认登录',
        content: '将使用您的微信账号登录，是否继续？',
        confirmText: '确认登录',
        cancelText: '拒绝',
        success: (res) => resolve(res.confirm)
      })
    })
    if (!confirmed) return

    this.setData({ wxLoading: true })

    try {
      // 获取用户信息（头像、昵称）
      const userProfile = await this.getUserProfile()

      // 调用微信登录
      const result = await userStore.wxLogin({
        nickName: userProfile.nickName,
        avatarUrl: userProfile.avatarUrl,
        gender: userProfile.gender
      })

      if (result.success) {
        wx.showToast({
          title: '登录成功',
          icon: 'success'
        })

        // 检查是否有待分析的比赛
        const app = getApp()
        const hasPendingAnalysis = !!app.globalData.pendingAnalysisMatch

        this._navigateTimer = setTimeout(() => {
          this._navigateTimer = null;
          if (hasPendingAnalysis) {
            wx.switchTab({ url: '/pages/index/index' })
          } else {
            this.navigateBack()
          }
        }, 1000)
      } else {
        wx.showToast({
          title: result.message || '登录失败',
          icon: 'none'
        })
      }
    } catch (e) {
      console.error('微信登录失败:', e)
      wx.showToast({
        title: e.message || '登录失败',
        icon: 'none'
      })
    } finally {
      this.setData({ wxLoading: false })
    }
  },

  // 获取用户头像昵称
  getUserProfile() {
    return new Promise((resolve, reject) => {
      wx.getUserProfile({
        desc: '用于完善用户资料',
        success: (res) => {
          resolve(res.userInfo)
        },
        fail: (err) => {
          // 用户拒绝授权，使用默认信息
          resolve({
            nickName: '微信用户',
            avatarUrl: '',
            gender: 0
          })
        }
      })
    })
  },

  onUnload() {
    if (this._countdownTimer) {
      clearInterval(this._countdownTimer)
    }
    // 清理导航延迟任务，避免页面卸载后仍触发路由跳转导致 onAppRouteDone 报错
    if (this._navigateTimer) {
      clearTimeout(this._navigateTimer);
      this._navigateTimer = null;
    }
  }
})
