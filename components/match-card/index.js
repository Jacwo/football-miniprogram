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
    showAiAnalysis: {
      type: Boolean,
      value: true,
    },
  },

  data: {
    formattedTime: "",
    statusInfo: null,
    isUnlocked: false, // 是否已解锁
    showTip: false, // 是否展开Tips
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

    formatOdds(odds) {
      return matchUtils.formatOdds(odds);
    },

    formatGoalLine(goalLine) {
      return matchUtils.formatGoalLine(goalLine);
    },

    // 切换Tips展开/收起
    onToggleTip() {
      this.setData({ showTip: !this.data.showTip });
    },
  },
});
