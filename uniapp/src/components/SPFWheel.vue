<template>
  <view v-if="show" class="wheel-mask" @tap="onMaskTap">
    <view class="wheel-popup" @tap.stop>
      <!-- 头部 -->
      <view class="popup-header">
        <text class="popup-title">胜平负转盘</text>
        <view class="popup-close" @tap="onClose">
          <text class="close-icon">✕</text>
        </view>
      </view>
      <text class="popup-tip">点击选项可排除/恢复，至少保留一个</text>

      <!-- 选项 -->
      <view class="option-row">
        <view
          v-for="o in options"
          :key="o.key"
          class="option-chip"
          :class="[o.key, { off: !o.enabled }]"
          @tap="onToggleOption(o)"
        >
          <text class="opt-label">{{ o.label }}</text>
          <text class="opt-full">{{ o.full }}</text>
        </view>
      </view>

      <!-- 转盘 -->
      <view class="wheel-area">
        <view class="wheel-rotor" :style="rotorStyle">
          <canvas id="spfWheelCanvas" type="2d" class="wheel-canvas"></canvas>
        </view>
        <view class="wheel-pointer"></view>
      </view>

      <!-- 转动按钮 -->
      <view class="spin-btn" :class="{ disabled: spinning }" @tap="onSpin">
        <text class="spin-btn-text">{{ spinning ? '转动中...' : '开始转盘' }}</text>
      </view>
    </view>

    <!-- 结果弹层 -->
    <view v-if="result" class="result-mask" @tap="result = null">
      <view class="result-card" @tap.stop>
        <view class="result-ring" :style="{ borderColor: result.color }">
          <text class="result-char" :style="{ color: result.color }">{{ result.label }}</text>
        </view>
        <text class="result-mean">{{ result.full }}</text>
        <text class="result-sub">转盘随机结果，仅供参考</text>
        <view class="result-actions">
          <view class="result-btn ghost" @tap="result = null">
            <text>关闭</text>
          </view>
          <view class="result-btn primary" @tap="onSpin">
            <text>再来一次</text>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script>
import { ref, computed, watch, nextTick, getCurrentInstance } from 'vue'

export default {
  name: 'SPFWheel',
  props: {
    show: { type: Boolean, default: false }
  },
  emits: ['close'],
  setup(props, { emit }) {
    const instance = getCurrentInstance()
    const spinning = ref(false)
    const rotation = ref(0)
    const result = ref(null)

    const options = ref([
      { key: 'win', label: '胜', full: '主胜', color: '#e06660', light: '#FFDAD3', band: '#EF7B72', text: '#A83A36', enabled: true },
      { key: 'draw', label: '平', full: '平局', color: '#5480c4', light: '#D8E7FF', band: '#6FA1E8', text: '#33609C', enabled: true },
      { key: 'lose', label: '负', full: '客胜', color: '#4e9d6c', light: '#CFEDD8', band: '#67BC85', text: '#2E7A4B', enabled: true }
    ])

    const enabledList = computed(() => options.value.filter(o => o.enabled))
    const rotorStyle = computed(() => ({
      transform: `rotate(${rotation.value}deg)`,
      transition: 'transform 3.4s cubic-bezier(0.12, 0.8, 0.22, 1)'
    }))

    watch(() => props.show, (v) => {
      if (v) {
        rotation.value = 0
        result.value = null
        nextTick(() => setTimeout(() => drawWheel(enabledList.value), 300))
      }
    })

    // 绘制转盘扇区（canvas 2d）
    function drawWheel(list) {
      if (!list.length) return
      uni.createSelectorQuery().in(instance?.proxy)
        .select('#spfWheelCanvas')
        .fields({ node: true, size: true })
        .exec((res) => {
          if (!res || !res[0] || !res[0].node) return
          const { node, width, height } = res[0]
          const dpr = (uni.getSystemInfoSync().pixelRatio) || 2
          node.width = width * dpr
          node.height = height * dpr
          const ctx = node.getContext('2d')
          ctx.scale(dpr, dpr)

          const cx = width / 2
          const cy = height / 2
          const r = width / 2 - 2
          const n = list.length
          const seg = (Math.PI * 2) / n
          // 第一个扇区中心对准正上方（指针位置）
          const start = -Math.PI / 2 - seg / 2

          // 1. 浅色扇面
          list.forEach((o, i) => {
            const a0 = start + i * seg
            const a1 = a0 + seg
            ctx.beginPath()
            ctx.moveTo(cx, cy)
            ctx.arc(cx, cy, r, a0, a1)
            ctx.closePath()
            ctx.fillStyle = o.light
            ctx.fill()
            // 外圈同色系色带
            ctx.beginPath()
            ctx.arc(cx, cy, r, a0, a1)
            ctx.arc(cx, cy, r * 0.74, a1, a0, true)
            ctx.closePath()
            ctx.fillStyle = o.band
            ctx.fill()
          })

          // 2. 白色分隔线
          list.forEach((o, i) => {
            const a = start + i * seg
            ctx.beginPath()
            ctx.moveTo(cx, cy)
            ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r)
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'
            ctx.lineWidth = 2
            ctx.stroke()
          })

          // 3. 色带上的白色装饰圆点
          list.forEach((o, i) => {
            const a = start + i * seg
            ctx.beginPath()
            ctx.arc(cx + Math.cos(a) * r * 0.87, cy + Math.sin(a) * r * 0.87, width * 0.016, 0, Math.PI * 2)
            ctx.fillStyle = '#fff'
            ctx.fill()
          })

          // 4. 外圈描边
          ctx.beginPath()
          ctx.arc(cx, cy, r - 1.5, 0, Math.PI * 2)
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)'
          ctx.lineWidth = 5
          ctx.stroke()

          // 5. 扇区文字（深色，落在浅色扇面上更清晰）
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          const fontSize = Math.max(14, width * 0.115)
          ctx.font = `bold ${fontSize}px sans-serif`
          list.forEach((o, i) => {
            const mid = start + (i + 0.5) * seg
            const lr = r * 0.44
            ctx.fillStyle = o.text
            ctx.fillText(o.label, cx + Math.cos(mid) * lr, cy + Math.sin(mid) * lr)
          })

          // 中心圆（紫色渐变 + 白描边）
          const hubGrad = ctx.createRadialGradient(
            cx - r * 0.06, cy - r * 0.06, r * 0.02,
            cx, cy, r * 0.2
          )
          hubGrad.addColorStop(0, '#a3aef0')
          hubGrad.addColorStop(1, '#8d6cc0')
          ctx.beginPath()
          ctx.arc(cx, cy, r * 0.18, 0, Math.PI * 2)
          ctx.fillStyle = hubGrad
          ctx.fill()
          ctx.beginPath()
          ctx.arc(cx, cy, r * 0.18, 0, Math.PI * 2)
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)'
          ctx.lineWidth = 3
          ctx.stroke()
        })
    }

    function onToggleOption(o) {
      if (spinning.value) return
      if (o.enabled && enabledList.value.length <= 1) {
        uni.showToast({ title: '至少保留一个选项', icon: 'none' })
        return
      }
      o.enabled = !o.enabled
      result.value = null
      drawWheel(enabledList.value)
    }

    function onSpin() {
      if (spinning.value) return
      const list = enabledList.value
      if (!list.length) {
        uni.showToast({ title: '请至少保留一个选项', icon: 'none' })
        return
      }
      result.value = null
      // 先按当前选项重绘，确保扇区与选项一致
      drawWheel(list)
      const pick = Math.floor(Math.random() * list.length)
      const segDeg = 360 / list.length
      // 扇区 i 中心初始在 -90 + i*segDeg，落针需旋转 R ≡ -i*segDeg (mod 360)
      const finalMod = ((-pick * segDeg) % 360 + 360) % 360
      const nextTurn = Math.ceil(rotation.value / 360) * 360
      // 加一点随机偏移让落点在扇区内部而非边缘
      const jitter = (Math.random() - 0.5) * segDeg * 0.5
      rotation.value = nextTurn + 360 * 4 + finalMod + jitter
      spinning.value = true
      setTimeout(() => {
        spinning.value = false
        result.value = list[pick]
      }, 3600)
    }

    function onClose() {
      if (spinning.value) {
        uni.showToast({ title: '转盘转动中', icon: 'none' })
        return
      }
      emit('close')
    }

    function onMaskTap() {
      if (!spinning.value) emit('close')
    }

    return {
      spinning, rotation, result, options, rotorStyle,
      onToggleOption, onSpin, onClose, onMaskTap
    }
  }
}
</script>

<style scoped>
.wheel-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(30, 30, 45, 0.45);
  z-index: 999;
  display: flex;
  align-items: center;
  justify-content: center;
}

.wheel-popup {
  width: 600rpx;
  background: linear-gradient(180deg, #fdfdff 0%, #f4f2fa 100%);
  border-radius: 32rpx;
  padding: 36rpx 32rpx 40rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  box-shadow: 0 20rpx 60rpx rgba(60, 50, 110, 0.18);
}

.popup-header {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.popup-title {
  font-size: 32rpx;
  font-weight: 700;
  color: #3a3550;
  letter-spacing: 2rpx;
}

.popup-close {
  width: 48rpx;
  height: 48rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: rgba(58, 53, 80, 0.06);
}

.close-icon {
  font-size: 24rpx;
  color: #8a86a0;
}

.popup-tip {
  font-size: 22rpx;
  color: #a09cb4;
  margin-top: 10rpx;
}

/* 选项 chips：浅色底 + 主题色文字 */
.option-row {
  display: flex;
  gap: 18rpx;
  margin-top: 26rpx;
}

.option-chip {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2rpx;
  padding: 12rpx 30rpx;
  border-radius: 18rpx;
  border: 2rpx solid transparent;
  background: #fff;
  transition: opacity 0.2s ease, border-color 0.2s ease;
  box-shadow: 0 2rpx 10rpx rgba(60, 50, 110, 0.06);
}

.option-chip .opt-label {
  font-size: 30rpx;
  font-weight: 700;
}

.option-chip .opt-full {
  font-size: 20rpx;
  color: #a09cb4;
}

.option-chip.win { border-color: rgba(224, 79, 79, 0.35); }
.option-chip.win .opt-label { color: #d64545; }
.option-chip.draw { border-color: rgba(59, 130, 196, 0.35); }
.option-chip.draw .opt-label { color: #2f7fd1; }
.option-chip.lose { border-color: rgba(74, 163, 104, 0.35); }
.option-chip.lose .opt-label { color: #3d9e5f; }

.option-chip.off {
  background: #f2f1f6;
  border-color: #e8e6ee;
  box-shadow: none;
}

.option-chip.off .opt-label,
.option-chip.off .opt-full {
  color: #c2bfd0;
  text-decoration: line-through;
}

/* 转盘 */
.wheel-area {
  position: relative;
  width: 420rpx;
  height: 420rpx;
  margin-top: 36rpx;
}

/* 转盘外圈装饰环 */
.wheel-area::before {
  content: ' ';
  position: absolute;
  top: -14rpx;
  left: -14rpx;
  right: -14rpx;
  bottom: -14rpx;
  border-radius: 50%;
  border: 2rpx dashed rgba(118, 95, 190, 0.25);
}

.wheel-rotor {
  width: 100%;
  height: 100%;
  will-change: transform;
}

.wheel-canvas {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  box-shadow: 0 10rpx 30rpx rgba(60, 50, 110, 0.15);
}

/* 指针 */
.wheel-pointer {
  position: absolute;
  top: -10rpx;
  left: 50%;
  margin-left: -14rpx;
  width: 0;
  height: 0;
  border-left: 14rpx solid transparent;
  border-right: 14rpx solid transparent;
  border-top: 26rpx solid #7b6bc4;
  z-index: 2;
}

/* 转动按钮 */
.spin-btn {
  margin-top: 44rpx;
  width: 100%;
  padding: 22rpx 0;
  background: linear-gradient(135deg, #8d9bef 0%, #9a6bc4 100%);
  border-radius: 44rpx;
  text-align: center;
  box-shadow: 0 10rpx 24rpx rgba(125, 105, 200, 0.3);
}

.spin-btn:active {
  opacity: 0.85;
  transform: scale(0.98);
}

.spin-btn.disabled {
  opacity: 0.55;
}

.spin-btn-text {
  font-size: 30rpx;
  color: #fff;
  font-weight: 600;
  letter-spacing: 2rpx;
}

/* 结果弹层 */
.result-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(30, 30, 45, 0.55);
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
}

.result-card {
  width: 460rpx;
  background: linear-gradient(180deg, #fdfdff 0%, #f4f2fa 100%);
  border-radius: 32rpx;
  padding: 48rpx 40rpx 40rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  box-shadow: 0 20rpx 60rpx rgba(60, 50, 110, 0.2);
}

.result-ring {
  width: 180rpx;
  height: 180rpx;
  border: 6rpx solid;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #fff;
  box-shadow: 0 8rpx 24rpx rgba(60, 50, 110, 0.1);
}

.result-char {
  font-size: 88rpx;
  font-weight: 800;
}

.result-mean {
  font-size: 32rpx;
  font-weight: 700;
  color: #3a3550;
  margin-top: 24rpx;
  letter-spacing: 2rpx;
}

.result-sub {
  font-size: 20rpx;
  color: #b7b4c6;
  margin-top: 12rpx;
}

.result-actions {
  display: flex;
  gap: 20rpx;
  margin-top: 32rpx;
  width: 100%;
}

.result-btn {
  flex: 1;
  padding: 16rpx 0;
  border-radius: 36rpx;
  text-align: center;
}

.result-btn text {
  font-size: 26rpx;
  font-weight: 600;
}

.result-btn.ghost {
  background: rgba(58, 53, 80, 0.06);
}

.result-btn.ghost text {
  color: #6d6982;
}

.result-btn.primary {
  background: linear-gradient(135deg, #8d9bef 0%, #9a6bc4 100%);
  box-shadow: 0 8rpx 20rpx rgba(125, 105, 200, 0.28);
}

.result-btn.primary text {
  color: #fff;
}
</style>
