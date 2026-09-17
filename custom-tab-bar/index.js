// custom-tab-bar/index.js
Component({
  data: {
    selectedPath: '/pages/index/index',
    color: '#999999',
    selectedColor: '#1890ff',
    list: [
      {
        pagePath: '/pages/index/index',
        text: '比赛',
        iconPath: '/images/tabbar/match.png',
        selectedIconPath: '/images/tabbar/match-active.png'
      },
      {
        pagePath: '/pages/match-result/index',
        text: '赛果',
        iconPath: '/images/tabbar/match.png',
        selectedIconPath: '/images/tabbar/match-active.png'
      },
      {
        pagePath: '/pages/profile/index',
        text: '我的',
        iconPath: '/images/tabbar/match.png',
        selectedIconPath: '/images/tabbar/match-active.png'
      }
    ]
  },

  lifetimes: {
    attached() {
      const pages = getCurrentPages();
      if (pages.length > 0) {
        const route = '/' + pages[pages.length - 1].route;
        if (this.data.list.some(item => item.pagePath === route)) {
          this.setData({ selectedPath: route });
        }
      }
    }
  },

  pageLifetimes: {
    show() {
      const pages = getCurrentPages();
      if (pages.length > 0) {
        const route = '/' + pages[pages.length - 1].route;
        const list = this.data.list;
        if (list.some(item => item.pagePath === route) && this.data.selectedPath !== route) {
          this.setData({ selectedPath: route });
        }
      }
    }
  },

  methods: {
    switchTab(e) {
      const data = e.currentTarget.dataset
      const url = data.path
      wx.switchTab({ url })
    }
  }
})
