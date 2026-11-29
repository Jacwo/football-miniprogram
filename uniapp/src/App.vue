<script>
import { useUserStore } from '@/store/user'
import { useLeagueColorStore } from '@/store/leagueColor'

export default {
  globalData: {
    baseUrl: 'https://ai-football.cn/foot',
    showHistory: true,
    showCalculator: false,
    showInformation: false,
    statusBarHeight: 20,
    navBarHeight: 64
  },
  onLaunch() {
    this.initSystemInfo()
  },
  methods: {
    initSystemInfo() {
      try {
        const systemInfo = uni.getWindowInfo()
        const deviceInfo = uni.getDeviceInfo()
        this.globalData.statusBarHeight = systemInfo.statusBarHeight || 20
        this.globalData.navBarHeight = this.globalData.statusBarHeight + 44
      } catch (e) {
        console.error('获取系统信息失败:', e)
        this.globalData.statusBarHeight = 20
        this.globalData.navBarHeight = 64
      }
    }
  }
}
</script>

<style lang="scss">
@use '@/styles/variables.scss' as *;
@use '@/styles/common.scss' as *;

page {
  box-sizing: border-box;
  background-color: var(--bg-color);
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  font-size: 28rpx;
  color: var(--text-color);
  line-height: 1.5;
}

/* 安全区域适配 */
.safe-area-bottom {
  padding-bottom: constant(safe-area-inset-bottom);
  padding-bottom: env(safe-area-inset-bottom);
}

/* 滚动条隐藏 */
::-webkit-scrollbar {
  display: none;
  width: 0;
  height: 0;
  color: transparent;
}

/* 图片默认样式 */
image {
  vertical-align: middle;
}

/* 按钮重置 */
button {
  margin: 0;
  padding: 0;
  background-color: transparent;
  border: none;
  border-radius: 0;
  font-size: inherit;
  line-height: inherit;
}

button::after {
  border: none;
}

/* 输入框重置 */
input {
  font-size: inherit;
}
</style>
