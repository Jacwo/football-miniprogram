// pages/profile/index.js - 个人中心页面
const userStore = require("../../store/user");
const userApi = require("../../api/user");

// 看广告任务奖励积分数
const AD_POINT_REWARD = 3;

// 任务中心激励视频广告单元 ID
const TASK_REWARDED_AD_UNIT_ID = "adunit-7fe2ae08a21c06e8";

Page({
  data: {
    userInfo: null,
    isLoggedIn: false,
    token: "",
    menuList: [
      {
        icon: "👨‍💼",
        title: "联系客服",
        desc: "24小时在线客服",
        action: "contact",
      },
      // { icon: '💬', title: '意见反馈', desc: '帮助我们改进产品', action: 'feedback' },
      // { icon: '⭐', title: '给我们评分', desc: '如果喜欢请给个好评', action: 'rate' },
      {
        icon: "📄",
        title: "用户协议",
        desc: "查看用户协议",
        action: "agreement",
      },
      {
        icon: "🔒",
        title: "隐私政策",
        desc: "查看隐私政策",
        action: "privacy",
      },
      {
        icon: "ℹ️",
        title: "关于我们",
        desc: "了解足球小助手",
        action: "about",
      },
    ],
    version: "1.0.0",
    // 绑定手机号相关
    showPhonePopup: false,
    bindPhone: "",
    bindCode: "",
    bindCountdown: 0,
    sendingBindCode: false,
    bindLoading: false,
    // 修改用户名相关
    showNamePopup: false,
    newUserName: "",
    updateNameLoading: false,
  },

  onLoad() {
    // 不在这里调用 updateUserState，避免与 onShow 重复调用
    this.initTaskRewardedAd();
  },

  // 初始化看广告任务的激励视频广告
  // 注意：wx.createRewardedVideoAd 对同一 adUnitId 返回全局单例，
  // onClose 是累加式监听，只能绑定一次，否则会重复回调
  initTaskRewardedAd() {
    if (!wx.createRewardedVideoAd) return;
    if (this.taskVideoAd) return;

    this.taskVideoAd = wx.createRewardedVideoAd({
      adUnitId: TASK_REWARDED_AD_UNIT_ID,
    });

    this.taskVideoAd.onLoad(() => {});
    this.taskVideoAd.onError((err) => {
      console.error("激励视频广告加载失败", err);
    });
    this.taskVideoAd.onClose((res) => {
      if (res && res.isEnded) {
        // 完整观看广告，发放积分
        this.rewardAdPoints();
      } else {
        wx.showToast({
          title: "需要完整观看广告才能获得积分",
          icon: "none",
        });
      }
    });
  },

  // 点击"看广告得积分"任务
  onWatchAdTask() {
    const { isLoggedIn, userInfo } = this.data;

    if (!isLoggedIn || !userInfo || !userInfo.id) {
      wx.showToast({ title: "请先登录", icon: "none" });
      return;
    }

    if (!this.taskVideoAd) {
      wx.showToast({ title: "当前环境不支持广告", icon: "none" });
      return;
    }

    this.taskVideoAd.show().catch(() => {
      // 失败重试：先 load 再 show
      this.taskVideoAd
        .load()
        .then(() => this.taskVideoAd.show())
        .catch((err) => {
          console.error("激励视频广告显示失败", err);
          wx.showToast({ title: "广告加载失败，请稍后重试", icon: "none" });
        });
    });
  },

  // 广告观看完成，调用积分发放接口
  async rewardAdPoints() {
    const { userInfo } = this.data;
    if (!userInfo || !userInfo.id) return;

    try {
      await userApi.addPoint(userInfo.id, AD_POINT_REWARD);
      wx.showToast({
        title: `获得${AD_POINT_REWARD}积分`,
        icon: "success",
        duration: 2000,
      });
      // 刷新用户信息（积分）
      setTimeout(() => {
        this.updateUserState();
      }, 1500);
    } catch (e) {
      console.error("积分发放失败:", e);
      wx.showToast({
        title: (e && e.message) || "积分发放失败",
        icon: "none",
      });
    }
  },

  onShow() {
    this.updateUserState();

    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ selectedPath: "/pages/profile/index" });
    }
  },

  // 更新用户状态
  async updateUserState() {
    let isLoggedIn = userStore.isLoggedIn();
    const token = userStore.getToken();
    let userInfo = userStore.getUserInfo();

    // 防御：token 存在但 isLoggedIn 为 false，恢复登录态
    if (!isLoggedIn && token) {
      const app = getApp();
      if (app && app.globalData) {
        app.globalData.isLoggedIn = true;
      }
      isLoggedIn = true;
    }

    // 防御：globalData.userInfo 缺失时，从本地存储恢复
    if (isLoggedIn && !userInfo) {
      try {
        const cached = wx.getStorageSync("userInfo");
        if (cached) {
          userInfo = cached;
          const app = getApp();
          if (app && app.globalData) {
            app.globalData.userInfo = cached;
          }
        }
      } catch (e) {
        // 忽略读存储异常
      }
    }

    // 如果已登录，重新从服务器获取最新用户信息
    if (isLoggedIn && userInfo && userInfo.id) {
      try {
        const latestUserInfo = await userApi.getUserInfoById(userInfo.id);
        if (latestUserInfo) {
          // 更新本地存储
          wx.setStorageSync("userInfo", latestUserInfo);
          // 更新 app 全局数据
          const app = getApp();
          if (app && app.globalData) {
            app.globalData.userInfo = latestUserInfo;
          }
          userInfo = latestUserInfo;
        }
      } catch (error) {
        console.error("获取用户信息失败:", error);
        // 获取失败时使用本地缓存的用户信息
      }
    }

    this.setData({
      isLoggedIn,
      userInfo,
      token,
    });
  },

  // 跳转登录
  onLogin() {
    wx.navigateTo({
      url: "/pages/login/index",
    });
  },

  // 退出登录
  async onLogout() {
    wx.showModal({
      title: "确认退出",
      content: "确定要退出登录吗？",
      success: async (res) => {
        if (res.confirm) {
          wx.showLoading({ title: "退出中..." });

          await userStore.logout();

          wx.hideLoading();
          this.updateUserState();

          wx.showToast({
            title: "已退出",
            icon: "success",
          });
        }
      },
    });
  },

  // 签到
  async onSign() {
    const { userInfo, isLoggedIn } = this.data;

    if (!isLoggedIn) {
      wx.showToast({
        title: "请先登录",
        icon: "none",
      });
      return;
    }

    // 检查是否已签到
    if (userInfo && userInfo.signToday) {
      wx.showToast({
        title: "今日已签到",
        icon: "none",
      });
      return;
    }

    try {
      wx.showLoading({ title: "签到中..." });
      await userApi.userSign(userInfo.id);
      wx.hideLoading();

      wx.showToast({
        title: "签到成功，获得1积分",
        icon: "success",
        duration: 2000,
      });

      // 重新获取用户信息
      setTimeout(() => {
        this.updateUserState();
      }, 1500);
    } catch (error) {
      wx.hideLoading();
      console.error("签到失败:", error);
      wx.showToast({
        title: error.message || "签到失败",
        icon: "none",
      });
    }
  },

  // 编辑用户信息（打开修改用户名弹窗）
  onEditProfile() {
    const { userInfo } = this.data;
    if (!userInfo) return;
    this.setData({
      showNamePopup: true,
      newUserName: userInfo.userName || "",
    });
  },

  // 关闭修改用户名弹窗
  onCloseNamePopup() {
    this.setData({
      showNamePopup: false,
      newUserName: "",
      updateNameLoading: false,
    });
  },

  // 阻止冒泡
  preventTap() {},

  // 用户名输入
  onUserNameInput(e) {
    this.setData({ newUserName: e.detail.value });
  },

  // 确认修改用户名
  async onConfirmUpdateName() {
    const { newUserName, userInfo, updateNameLoading } = this.data;

    if (updateNameLoading) return;

    // 验证用户名
    if (!newUserName || newUserName.trim() === "") {
      wx.showToast({
        title: "请输入用户名",
        icon: "none",
      });
      return;
    }

    if (newUserName.length > 20) {
      wx.showToast({
        title: "用户名不超过20个字符",
        icon: "none",
      });
      return;
    }

    // 检查是否与当前用户名相同
    if (newUserName === userInfo.userName) {
      wx.showToast({
        title: "新用户名与当前相同",
        icon: "none",
      });
      return;
    }

    this.setData({ updateNameLoading: true });

    try {
      // 调用修改用户名接口
      await userApi.updateUserName(userInfo.id, newUserName);

      wx.showToast({
        title: "修改成功",
        icon: "success",
        duration: 2000,
      });

      // 关闭弹窗
      this.onCloseNamePopup();

      // 刷新用户信息
      setTimeout(() => {
        this.updateUserState();
      }, 1500);
    } catch (e) {
      wx.showToast({
        title: e.message || "修改失败",
        icon: "none",
      });
    } finally {
      this.setData({ updateNameLoading: false });
    }
  },

  // 菜单项点击
  onMenuTap(e) {
    const { path, action } = e.currentTarget.dataset;

    if (path) {
      wx.navigateTo({ url: path });
      return;
    }

    switch (action) {
      case "feedback":
        this.openFeedback();
        break;
      case "rate":
        this.openRate();
        break;
      case "agreement":
        this.showAgreement();
        break;
      case "privacy":
        this.showPrivacy();
        break;
      case "about":
        this.showAbout();
        break;
    }
  },

  // 打开意见反馈
  openFeedback() {
    // 小程序内置反馈入口
    wx.showToast({
      title: "请通过设置-关于-投诉与反馈进行反馈",
      icon: "none",
      duration: 3000,
    });
  },

  // 评分
  openRate() {
    wx.showToast({
      title: "感谢您的支持！",
      icon: "success",
    });
  },

  // 用户协议
  showAgreement() {
    wx.navigateTo({
      url: "/pages/agreement/index?type=user",
    });
  },

  // 隐私政策
  showPrivacy() {
    wx.navigateTo({
      url: "/pages/agreement/index?type=privacy",
    });
  },

  // 关于我们
  showAbout() {
    wx.showModal({
      title: "关于我们",
      content:
        "足球小助手是一款专业的足球比赛分析工具，为您提供智能分析、赛事数据、预测建议等服务。",
      showCancel: false,
    });
  },

  // 清除缓存
  onClearCache() {
    wx.showModal({
      title: "清除缓存",
      content: "确定要清除所有缓存数据吗？",
      success: (res) => {
        if (res.confirm) {
          // 保留登录信息，只清除其他缓存
          const token = wx.getStorageSync("token");
          const userInfo = wx.getStorageSync("userInfo");

          wx.clearStorageSync();

          if (token) wx.setStorageSync("token", token);
          if (userInfo) wx.setStorageSync("userInfo", userInfo);

          wx.showToast({
            title: "缓存已清除",
            icon: "success",
          });
        }
      },
    });
  },

  // ========== 绑定手机号相关 ==========

  // 点击绑定手机号任务
  onBindPhone() {
    const { userInfo } = this.data;
    if (userInfo && userInfo.phone) {
      wx.showToast({
        title: "手机号已绑定",
        icon: "none",
      });
      return;
    }
    this.setData({ showPhonePopup: true });
  },

  // 关闭弹窗
  onClosePhonePopup() {
    this.setData({
      showPhonePopup: false,
      bindPhone: "",
      bindCode: "",
      bindCountdown: 0,
      sendingBindCode: false,
      bindLoading: false,
    });
    if (this._bindCountdownTimer) {
      clearInterval(this._bindCountdownTimer);
    }
  },

  // 阻止冒泡
  preventTap() {},

  // 手机号输入
  onBindPhoneInput(e) {
    this.setData({ bindPhone: e.detail.value });
  },

  // 验证码输入
  onBindCodeInput(e) {
    this.setData({ bindCode: e.detail.value });
  },

  // 发送验证码
  async onSendBindCode() {
    const { bindPhone, sendingBindCode, bindCountdown } = this.data;

    if (sendingBindCode || bindCountdown > 0) return;

    // 验证手机号
    if (!/^1[3-9]\d{9}$/.test(bindPhone)) {
      wx.showToast({
        title: "请输入正确的手机号",
        icon: "none",
      });
      return;
    }

    this.setData({ sendingBindCode: true });

    try {
      await userApi.sendSms(bindPhone);
      wx.showToast({
        title: "验证码已发送",
        icon: "success",
      });
      this.startBindCountdown();
    } catch (e) {
      wx.showToast({
        title: e.message || "发送失败",
        icon: "none",
      });
    } finally {
      this.setData({ sendingBindCode: false });
    }
  },

  // 开始倒计时
  startBindCountdown() {
    this.setData({ bindCountdown: 60 });

    this._bindCountdownTimer = setInterval(() => {
      const { bindCountdown } = this.data;
      if (bindCountdown <= 1) {
        clearInterval(this._bindCountdownTimer);
        this.setData({ bindCountdown: 0 });
      } else {
        this.setData({ bindCountdown: bindCountdown - 1 });
      }
    }, 1000);
  },

  // 确认绑定
  async onConfirmBindPhone() {
    const { bindPhone, bindCode, bindLoading, userInfo } = this.data;

    if (bindLoading) return;

    // 验证手机号
    if (!/^1[3-9]\d{9}$/.test(bindPhone)) {
      wx.showToast({
        title: "请输入正确的手机号",
        icon: "none",
      });
      return;
    }

    // 验证验证码
    if (!bindCode || bindCode.length < 4) {
      wx.showToast({
        title: "请输入验证码",
        icon: "none",
      });
      return;
    }

    this.setData({ bindLoading: true });

    try {
      // 调用更新接口
      await userApi.updateUserInfoWithPhone({
        userId: userInfo.id,
        phone: bindPhone,
        code: bindCode,
      });

      wx.showToast({
        title: "绑定成功，获得5积分",
        icon: "success",
        duration: 2000,
      });

      // 关闭弹窗
      this.onClosePhonePopup();

      // 刷新用户信息
      setTimeout(() => {
        this.updateUserState();
      }, 1500);
    } catch (e) {
      wx.showToast({
        title: e.message || "绑定失败",
        icon: "none",
      });
    } finally {
      this.setData({ bindLoading: false });
    }
  },

  onUnload() {
    if (this._bindCountdownTimer) {
      clearInterval(this._bindCountdownTimer);
    }
    // 销毁广告实例，避免跨 Page 残留导致 show() 失败
    try {
      this.taskVideoAd && this.taskVideoAd.destroy();
    } catch (e) {}
    this.taskVideoAd = null;
  },

  // 格式化到期时间
  formatExpireTime(timeStr) {
    if (!timeStr) return "未知";
    const date = new Date(timeStr);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  },

  // 分享给好友
  onShareAppMessage() {
    return {
      title: "足球分析助手 - 智能比赛分析预测",
      path: "/pages/index/index",
    };
  },
});
