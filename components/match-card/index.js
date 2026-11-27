// components/match-card/index.js
const dateUtils = require("../../utils/date");
const matchUtils = require("../../utils/match");

Component({
  properties: {
    match: {
      type: Object,
      value: {},
    },
    showOdds: {
      type: Boolean,
      value: true,
    },
    clickable: {
      type: Boolean,
      value: true,
    },
  },

  data: {
    formattedTime: "",
    statusInfo: null,
    isUnlocked: false, // 是否已解锁
    isFinished: false, // 是否已完成
    leagueColorNormalized: "667eea", // 归一化后的联赛颜色（不含#）
  },

  observers: {
    'match': function (match) {
      if (!match) return;

      // 归一化联赛颜色：移除可能存在的 # 前缀，确保 template 拼接后始终为合法 CSS 颜色
      const rawColor = match.leagueColor || '667eea';
      const leagueColorNormalized = String(rawColor).startsWith('#') ? rawColor.substring(1) : rawColor;

      // 构建一次 setData，避免多次触发渲染
      const updateData = { leagueColorNormalized };

      if (match.fullMatchTime) {
        // 判断是否为已完成比赛（有比分）
        const isFinished = match.isFinished || (match.homeScore !== undefined && match.awayScore !== undefined);

        updateData.formattedTime = isFinished ? '已结束' : dateUtils.formatShortDateTime(match.fullMatchTime);
        updateData.statusInfo = matchUtils.getMatchStatus(match.status);
        updateData.isUnlocked = match.isUnlocked || false;
        updateData.isFinished = isFinished;
      }

      this.setData(updateData);
    },
  },

  methods: {
    onTap() {
      if (!this.properties.clickable) return;

      const match = this.properties.match;
      if (!match || !match.id) return;

      wx.navigateTo({
        url: `/pages/analysis/index?matchId=${match.id}`,
      });
    },

    // 点击"参考"按钮，跳转该场比赛的所有赔率页面（需登录）
    onReferenceTap() {
      const match = this.properties.match;
      if (!match || !match.id) return;

      // 登录态校验：globalData + storage 双重兜底
      const app = getApp();
      let isLoggedIn = app && app.globalData && app.globalData.isLoggedIn;
      if (!isLoggedIn) {
        try {
          isLoggedIn = !!wx.getStorageSync("token");
          // storage 有 token 但 globalData 未恢复（启动竞态），顺手补上
          if (isLoggedIn && app && app.globalData) {
            app.globalData.token = wx.getStorageSync("token");
            app.globalData.isLoggedIn = true;
          }
        } catch (e) {}
      }

      if (!isLoggedIn) {
        wx.showModal({
          title: "需要登录",
          content: "查看参考内容需要先登录，是否前往登录？",
          confirmText: "去登录",
          cancelText: "取消",
          success: (res) => {
            if (res.confirm) {
              wx.navigateTo({
                url: "/pages/login/index",
              });
            }
          },
        });
        return;
      }

      wx.navigateTo({
        url: `/pages/reference/index?matchId=${match.id}`,
      });
    },

    formatOdds(odds) {
      return matchUtils.formatOdds(odds);
    },

    formatGoalLine(goalLine) {
      return matchUtils.formatGoalLine(goalLine);
    },
  },
});
