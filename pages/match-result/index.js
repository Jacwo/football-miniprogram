// pages/match-result/index.js - 赛果列表
const matchApi = require("../../api/match");
const leagueColor = require("../../store/leagueColor");

Page({
  data: {
    results: [],
    loading: false,
    error: null,
    expandedId: null,
  },

  onLoad() {
    this._isFirstShow = true;
    this.setData({ loading: true });
    this.loadResults();
  },

  onShow() {
    // 设置tabBar选中状态
    if (typeof this.getTabBar === "function" && this.getTabBar()) {
      this.getTabBar().setData({ selectedPath: "/pages/match-result/index" });
    }
    // 首次显示时跳过（onLoad已加载），后续切换tab时刷新
    if (this._isFirstShow) {
      this._isFirstShow = false;
      return;
    }
    this.loadResults();
  },

  // 加载赛果列表
  async loadResults() {
    this.setData({ loading: true, error: null });
    try {
      const res = await matchApi.getMatchResults();
      const results = res.data || res || [];

      // 缓存联赛颜色
      leagueColor.batchSetColors(results);

      const processedResults = results.map((item) => {
        const score = item.crsResult;
        // 兼容不同的联赛字段名
        const lgId = item.leagueId || item.leagueCode || item.league_id;
        const lgName = item.leagueName || item.leagueAbbName;

        // 获取联赛颜色：优先接口返回 -> 按ID查缓存 -> 按名称查缓存 -> 默认色
        const displayColor =
          item.backColor ||
          leagueColor.getColor(lgId, null) ||
          leagueColor.getColor(lgName, null) ||
          "667eea";

        return {
          ...item,
          statusClass: this.getStatusClass(item.matchStatus),
          fullScore: this.formatScore(score),
          halfScore: this.formatScore(item.sectionsNo1 || item.halfScore),
          displayDate: this.formatDate(item.matchDate),
          displayTime: item.matchTime || "--:--",
          displayColor,
        };
      });

      this.setData({
        results: processedResults,
        loading: false,
        // 第一条默认展开
        expandedId: processedResults.length ? processedResults[0].matchId : null,
      });
    } catch (error) {
      console.error("加载赛果失败:", error);
      this.setData({ loading: false, error: "加载失败，请重试" });
    }
  },

  // 获取状态样式类
  getStatusClass(status) {
    const statusMap = {
      0: "upcoming",
      1: "ongoing",
      2: "finished",
      6: "finished",
    };
    return statusMap[status] || "unknown";
  },

  // 格式化比分
  formatScore(score) {
    if (!score) return "-";
    return score;
  },

  // 格式化日期
  formatDate(dateStr) {
    if (!dateStr) return "--";
    try {
      const date = new Date(dateStr);
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const day = String(date.getDate()).padStart(2, "0");
      return `${month}-${day}`;
    } catch (e) {
      return dateStr;
    }
  },

  // 切换展开状态
  onToggleExpand(e) {
    const matchId = e.currentTarget.dataset.matchid;
    const isExpanded = this.data.expandedId === matchId;
    this.setData({
      expandedId: isExpanded ? null : matchId,
    });
  },

  // 重试加载
  onRetry() {
    this.loadResults();
  },

  // 赛果列表上拉加载
  onResultScrollToLower() {
    wx.showToast({ title: "没有更多赛果了", icon: "none", duration: 1500 });
  },
});
