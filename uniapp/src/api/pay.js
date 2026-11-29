// api/pay.js - 支付接口
import { post } from './index'

export function createNativePayment(data) {
  return post('/api/pay/native', data)
}

// 微信Native支付（扫码支付）
export function createWxNativePay(data) {
  return post('/api/pay/wx/native/create', data)
}

// 微信JSAPI支付（小程序内支付）
// data: { skuId, amount(分), code, userId }
export function createWxJsapiPay(data) {
  return post('/api/pay/wx/jsapi/create', data)
}

// 微信小程序虚拟支付（道具直购）：创建订单
// data: { skuId, code(wx.login凭证), userId, buyQuantity?, attach?, amount?, productId?, env? }
export function createVirtualPay(data) {
  return post('/api/pay/wx/virtual/create', data)
}

/**
 * 调起虚拟支付
 * 注意：signData 必须是后端返回的原始字符串，不可 JSON.parse 后再 stringify
 */
export function requestVirtualPayment(order) {
  return new Promise((resolve, reject) => {
    if (typeof wx === 'undefined' || !wx.requestVirtualPayment) {
      reject({ errCode: -1, errMsg: '当前环境不支持虚拟支付' })
      return
    }
    wx.requestVirtualPayment({
      mode: order.mode,
      signData: order.signData,
      paySig: order.paySig,
      signature: order.signature,
      success: resolve,
      fail: reject
    })
  })
}

/**
 * 虚拟支付兼容性检查：基础库 >= 2.19.2
 * iOS 已全面支持虚拟支付（自动路由到 Apple IAP），无需单独拦截；
 * 仅当后端未开启"苹果 IAP 支付"开关时 iOS 调起会失败，由 catch 分支兜底提示
 */
export function checkVirtualPaySupport() {
  if (typeof wx === 'undefined' || !wx.canIUse || !wx.canIUse('requestVirtualPayment')) {
    return { supported: false, reason: '当前微信版本过低，请升级微信后再试' }
  }
  return { supported: true, reason: '' }
}

// 客服微信号（iOS 用户人工充值引导），请替换为实际微信号
export const CUSTOMER_SERVICE_WECHAT = ''

/**
 * 虚拟支付不可用时的引导弹窗
 * iOS 用户可一键复制客服微信进行人工充值
 */
export function showVirtualPayUnsupportedModal(reason) {
  const hasService = !!CUSTOMER_SERVICE_WECHAT
  uni.showModal({
    title: '暂不支持支付',
    content: reason,
    confirmText: hasService ? '复制客服微信' : '知道了',
    showCancel: hasService,
    cancelText: '知道了',
    success: (res) => {
      if (res.confirm && hasService) {
        uni.setClipboardData({
          data: CUSTOMER_SERVICE_WECHAT,
          success: () => uni.showToast({ title: '客服微信已复制', icon: 'success' })
        })
      }
    }
  })
}
