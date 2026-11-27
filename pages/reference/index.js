// pages/reference/index.js - 比赛赔率参考页（全玩法赔率 + 推荐解锁）
const matchApi = require("../../api/match");
const app = getApp();

const fmt = (v) =>
  v === null || v === undefined || v === "" ? "-" : String(v);

// 解锁 AI 推荐所需的积分数（与后端约定）
const AI_UNLOCK_POINT = 1;

// 激励视频广告位 ID
const REWARDED_VIDEO_AD_UNIT_ID = "adunit-ebbeea5163bccc84";

// 比分玩法固定展示结构（合并到一个区域，"胜其它/平其它/负其它"归入对应组）
const CRS_GROUPS = [
  {
    group: "主",
    items: [
      ["crsS01s00", "1:0"], ["crsS02s00", "2:0"], ["crsS02s01", "2:1"],
      ["crsS03s00", "3:0"], ["crsS03s01", "3:1"], ["crsS03s02", "3:2"],
      ["crsS04s00", "4:0"], ["crsS04s01", "4:1"], ["crsS04s02", "4:2"],
      ["crsS05s00", "5:0"], ["crsS05s01", "5:1"], ["crsS05s02", "5:2"],
      ["crsS1sh", "胜其它"],
    ],
  },
  {
    group: "平",
    items: [
      ["crsS00s00", "0:0"], ["crsS01s01", "1:1"],
      ["crsS02s02", "2:2"], ["crsS03s03", "3:3"],
      ["crsS1sd", "平其它"],
    ],
  },
  {
    group: "客",
    items: [
      ["crsS00s01", "0:1"], ["crsS00s02", "0:2"], ["crsS01s02", "1:2"],
      ["crsS00s03", "0:3"], ["crsS01s03", "1:3"], ["crsS02s03", "2:3"],
      ["crsS00s04", "0:4"], ["crsS01s04", "1:4"], ["crsS02s04", "2:4"],
      ["crsS00s05", "0:5"], ["crsS01s05", "1:5"], ["crsS02s05", "2:5"],
      ["crsS1sa", "负其它"],
    ],
  },
];

Page({
  data: {
    loading: true,
    error: null,
    match: null,
    sections: [],
    // 球队标签 Tips（原首页比赛卡片 Tips 迁移至此）
    teamTips: null,
    teamTipsOpen: true, // Tips 是否展开（默认展开）
    // 推荐解锁相关
    locked: true,        // 是否遮罩（true=遮罩+解锁按钮）
    unlockLoading: false, // 解锁按钮 loading
    unlockPoint: AI_UNLOCK_POINT,
  },

  onLoad(options) {
    this.matchId = options.matchId;
    this.userId = (app.globalData.userInfo && app.globalData.userInfo.id) || "";
    this.matchData = null;     // 原始比赛数据缓存
    this.loadData();
  },

  async loadData() {
    this.setData({ loading: true, error: null });
    try {
      const res = await matchApi.getCalculatorMatches({
        matchId: this.matchId,
      });

      // 兼容返回：单个对象 / 数组 / {list: [...]}
      let match = null;
      if (res && typeof res === "object" && !Array.isArray(res) && res.matchId != null) {
        match = res;
      } else {
        const arr = Array.isArray(res)
          ? res
          : res && res.list
            ? res.list
            : [];
        match =
          arr.find((m) => String(m.matchId) === String(this.matchId)) || null;
      }

      if (!match) {
        this.setData({ loading: false, error: "未找到该比赛的赔率数据" });
        return;
      }

      this.matchData = match;
      const sections = this.buildSections(match, /*locked*/ true);
      this.setData({
        loading: false,
        match: this.formatMatch(match),
        sections,
      });

      // 球队标签 Tips（非关键数据，失败不影响页面）
      this.loadTeamTips();

      // 进入页面后查询是否已解锁
      this.checkAiUnlockStatus();
    } catch (e) {
      console.error("加载赔率数据失败:", e);
      this.setData({ loading: false, error: (e && e.message) || "加载失败" });
    }
  },

  // 切换球队标签 Tips 展开/收起
  onToggleTeamTips() {
    this.setData({ teamTipsOpen: !this.data.teamTipsOpen });
  },

  // 加载球队标签 Tips 数据（原首页比赛卡片 Tips 迁移至此）
  async loadTeamTips() {
    try {
      const m = (await matchApi.getMatchDetail(this.matchId)) || {};
      const splitTags = (t) =>
        t ? String(t).split(",").filter((s) => s.trim()) : [];
      const fallbackName = (side) =>
        (this.data.match && this.data.match[side]) || "";
      const home = {
        team: m.homeTeamAbbName || m.homeTeamAllName || fallbackName("homeTeam"),
        tags: splitTags(m.homeTags),
        formTrend: m.homeFormTrend || "",
        advice: m.homeAdvice || "",
      };
      const away = {
        team: m.awayTeamAbbName || m.awayTeamAllName || fallbackName("awayTeam"),
        tags: splitTags(m.awayTags),
        formTrend: m.awayFormTrend || "",
        advice: m.awayAdvice || "",
      };
      const hasTips =
        home.tags.length ||
        away.tags.length ||
        home.formTrend ||
        away.formTrend ||
        home.advice ||
        away.advice;
      this.setData({ teamTips: { home, away, hasTips: !!hasTips } });
    } catch (e) {
      console.warn("加载球队标签失败:", e);
    }
  },

  // 查询用户是否已解锁过该场比赛的 AI 推荐
  async checkAiUnlockStatus() {
    if (!this.userId) {
      // 未登录用户默认锁住
      this.setData({ locked: true });
      return;
    }
    try {
      const res = await matchApi.checkAiUnlock({
        userId: this.userId,
        matchId: this.matchId,
      });
      const unlocked = res && (res.unlocked === true || res === true || res.data === true);
      if (unlocked) {
        this.setUnlocked();
      } else {
        this.setData({ locked: true });
      }
    } catch (e) {
      console.warn("查询 AI 解锁状态失败，按未解锁处理:", e);
      this.setData({ locked: true });
    }
  },

  // 设置为已解锁：刷新 sections 露出高亮
  setUnlocked() {
    if (!this.matchData) return;
    this.setData({
      locked: false,
      sections: this.buildSections(this.matchData, /*locked*/ false),
    });
  },

  // 点击"积分解锁"
  async onUnlockByPoints() {
    if (this.data.unlockLoading) return;
    if (!this.userId) {
      wx.showToast({ title: "请先登录", icon: "none" });
      return;
    }
    this.setData({ unlockLoading: true });
    try {
      await matchApi.aiUnlock({
        userId: this.userId,
        matchId: this.matchId,
        unlockType: 1,
      });
      this.setData({ unlockLoading: false });
      this.setUnlocked();
      wx.showToast({ title: "解锁成功", icon: "success" });
    } catch (e) {
      this.setData({ unlockLoading: false });
      // api 封装层已经 toast 过错误，这里不再重复
      console.error("积分解锁失败:", e);
    }
  },

  // 点击"看广告解锁"
  // 重要：wx.createRewardedVideoAd 是单例 API，多次调用返回同一实例。
  // 因此事件监听只能绑定一次；激励视频是一次性组件，onClose 后必须清空实例
  // 并在下次点击时重新创建，否则会出现"重复绑定事件"或
  // "you can only invoke show() on the page where rewardedVideoAd is created"。
  onUnlockByAd() {
    if (this.data.unlockLoading) return;

    if (!wx.createRewardedVideoAd) {
      wx.showToast({ title: "当前环境不支持激励视频广告", icon: "none" });
      return;
    }

    // 懒创建：第一次点击时创建实例并绑定事件，存到 this.videoAd
    if (!this.videoAd) {
      try {
        this.videoAd = wx.createRewardedVideoAd({
          adUnitId: REWARDED_VIDEO_AD_UNIT_ID,
        });
      } catch (e) {
        console.error("创建激励视频广告失败", e);
        wx.showToast({ title: "广告暂不可用", icon: "none" });
        return;
      }

      this.videoAd.onLoad(() => {});
      this.videoAd.onError((err) => {
        console.error("激励视频广告加载失败", err);
      });
      this.videoAd.onClose((res) => {
        // 一次性组件：必须 destroy() 并清空引用。
        // 否则 wx.createRewardedVideoAd 仍是单例，下次拿到同一实例，
        // 会触发"重复绑定 onLoad/onError/onClose"警告，且旧回调残留导致多次触发。
        try {
          this.videoAd && this.videoAd.destroy();
        } catch (e) {}
        this.videoAd = null;
        // res && res.isEnded 表示是否完整观看
        if (res && res.isEnded) {
          this.callAiUnlock(2);
        } else {
          wx.showToast({ title: "请观看完整广告", icon: "none" });
        }
      });
    }

    this.videoAd.show().catch(() => {
      // 失败重试：先 load 再 show
      this.videoAd
        .load()
        .then(() => this.videoAd.show())
        .catch((err) => {
          console.error("激励视频广告显示失败", err);
          // 失败时也 destroy + 清空，避免残留坏实例
          try {
            this.videoAd && this.videoAd.destroy();
          } catch (e) {}
          this.videoAd = null;
          wx.showToast({ title: "广告显示失败", icon: "none" });
        });
    });
  },

  // 统一调用后端解锁接口
  async callAiUnlock(unlockType) {
    if (!this.userId) {
      wx.showToast({ title: "请先登录", icon: "none" });
      return;
    }
    this.setData({ unlockLoading: true });
    try {
      await matchApi.aiUnlock({
        userId: this.userId,
        matchId: this.matchId,
        unlockType,
      });
      this.setData({ unlockLoading: false });
      this.setUnlocked();
      wx.showToast({ title: "解锁成功", icon: "success" });
    } catch (e) {
      this.setData({ unlockLoading: false });
      console.error("解锁失败:", e);
    }
  },

  formatMatch(m) {
    return {
      matchNumStr: m.matchNumStr || "",
      league: m.leagueAbbName || "",
      leagueColor: m.backColor || "667eea",
      homeTeam: m.homeTeamAbbName || m.homeTeamAllName || "",
      awayTeam: m.awayTeamAbbName || m.awayTeamAllName || "",
      homeRank: m.homeRank || "",
      awayRank: m.awayRank || "",
      matchDate: m.matchDate || "",
      matchTime: m.matchTime || "",
    };
  },

  // 解析 AI 预测结果，映射到各玩法对应的展示标签
  buildAiMatches(m) {
    const HAD_LABELS = ["主胜", "平局", "客胜"];
    const HAFU_LABELS = [
      "胜胜", "胜平", "胜负", "平胜", "平平", "平负", "负胜", "负平", "负负",
    ];
    const TTG_LABELS = [
      "0球", "1球", "2球", "3球", "4球", "5球", "6球", "7+球",
    ];

    // 胜平负：直接对比
    const had = HAD_LABELS.includes(m.aiResult) ? m.aiResult : null;

    // 让球胜平负：AI 返回可能是 "让胜/让平/让负" 或简写 "胜/平/负/客"，完整 "主胜/平局/客胜"
    // 让胜=主胜、让平=平、让负/让客=客胜
    const aiLetRaw = String(m.aiLetResult || "").replace(/^让/, "");
    const HHAD_MAP = { 胜: "主胜", 平: "平局", 负: "客胜", 客: "客胜" };
    const hhadLabel = HAD_LABELS.includes(aiLetRaw) ? aiLetRaw : HHAD_MAP[aiLetRaw];
    const hhad = hhadLabel || null;

    // 总进球：AI 返回数字（7 表示 7+球）
    const tgRaw = String(m.aiTotalGoals || "");
    let ttg = null;
    if (tgRaw === "7") ttg = "7+球";
    else if (/^\d$/.test(tgRaw)) {
      const label = `${tgRaw}球`;
      if (TTG_LABELS.includes(label)) ttg = label;
    }

    // 半全场
    const hafu = HAFU_LABELS.includes(m.aiHalfFull) ? m.aiHalfFull : null;

    // 比分（直接是 "2:1" 这种比分字符串；兼容 "5+:1" 这类带 + 的写法）
    const score = String(m.aiScore || "").trim() || null;

    return { had, hhad, ttg, hafu, score };
  },

  // 根据 locked 状态生成 sections，未解锁时不带高亮
  buildSections(m, locked) {
    const ai = locked
      ? { had: null, hhad: null, ttg: null, hafu: null, score: null }
      : this.buildAiMatches(m);
    const sections = [];

    // 胜平负
    sections.push({
      title: "胜平负",
      cols: 3,
      updateTime: this.formatUpdate(m.hadUpdateDate, m.hadUpdateTime),
      items: [
        { label: "主胜", value: fmt(m.hadH), highlight: ai.had === "主胜" },
        { label: "平局", value: fmt(m.hadD), highlight: ai.had === "平局" },
        { label: "客胜", value: fmt(m.hadA), highlight: ai.had === "客胜" },
      ],
    });

    // 让球胜平负
    const goalLine = fmt(m.hhadGoalLine);
    sections.push({
      title: `让球胜平负${goalLine !== "-" ? `（让${goalLine}）` : ""}`,
      cols: 3,
      updateTime: this.formatUpdate(m.hhadUpdateDate, m.hhadUpdateTime),
      items: [
        { label: "主胜", value: fmt(m.hhadH), highlight: ai.hhad === "主胜" },
        { label: "平局", value: fmt(m.hhadD), highlight: ai.hhad === "平局" },
        { label: "客胜", value: fmt(m.hhadA), highlight: ai.hhad === "客胜" },
      ],
    });

    // 总进球
    sections.push({
      title: "总进球",
      cols: 4,
      updateTime: this.formatUpdate(m.ttgUpdateDate, m.ttgUpdateTime),
      items: [
        { label: "0球", value: fmt(m.ttgS0), highlight: ai.ttg === "0球" },
        { label: "1球", value: fmt(m.ttgS1), highlight: ai.ttg === "1球" },
        { label: "2球", value: fmt(m.ttgS2), highlight: ai.ttg === "2球" },
        { label: "3球", value: fmt(m.ttgS3), highlight: ai.ttg === "3球" },
        { label: "4球", value: fmt(m.ttgS4), highlight: ai.ttg === "4球" },
        { label: "5球", value: fmt(m.ttgS5), highlight: ai.ttg === "5球" },
        { label: "6球", value: fmt(m.ttgS6), highlight: ai.ttg === "6球" },
        { label: "7+球", value: fmt(m.ttgS7), highlight: ai.ttg === "7+球" },
      ],
    });

    // 半全场
    sections.push({
      title: "半全场",
      cols: 3,
      updateTime: this.formatUpdate(m.hafuUpdateDate, m.hafuUpdateTime),
      items: [
        { label: "胜胜", value: fmt(m.hafuHh), highlight: ai.hafu === "胜胜" },
        { label: "胜平", value: fmt(m.hafuHd), highlight: ai.hafu === "胜平" },
        { label: "胜负", value: fmt(m.hafuHa), highlight: ai.hafu === "胜负" },
        { label: "平胜", value: fmt(m.hafuDh), highlight: ai.hafu === "平胜" },
        { label: "平平", value: fmt(m.hafuDd), highlight: ai.hafu === "平平" },
        { label: "平负", value: fmt(m.hafuDa), highlight: ai.hafu === "平负" },
        { label: "负胜", value: fmt(m.hafuAh), highlight: ai.hafu === "负胜" },
        { label: "负平", value: fmt(m.hafuAd), highlight: ai.hafu === "负平" },
        { label: "负负", value: fmt(m.hafuAa), highlight: ai.hafu === "负负" },
      ],
    });

    // 比分：合并为一个区域，内部按 主胜 / 平局 / 客胜 分行展示
    const crsGroups = CRS_GROUPS.map((g) => ({
      label: g.group,
      items: g.items.map(([key, label]) => ({
        label,
        value: fmt(m[key]),
        highlight:
          !locked && !!ai.score && label === ai.score.replace("+", ""),
      })),
    }));
    sections.push({
      title: "比分",
      cols: 5,
      updateTime: this.formatUpdate(m.crsUpdateDate, m.crsUpdateTime),
      groups: crsGroups,
    });

    return sections;
  },

  formatUpdate(date, time) {
    const text = `${date || ""} ${time || ""}`.trim();
    return text || "";
  },

  onRetry() {
    this.loadData();
  },

  // 关闭弹窗，直接返回上一页
  onCloseMask() {
    wx.navigateBack({ delta: 1, fail: () => {} });
  },

  // 拦截遮罩层触摸滑动，防止弹窗下方的页面滚动
  preventTouchMove() {},

  // Page 销毁时销毁广告实例，避免跨 Page 残留导致 show() 失败
  onUnload() {
    try {
      this.videoAd && this.videoAd.destroy();
    } catch (e) {}
    this.videoAd = null;
  },
});