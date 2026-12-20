const origins = require('./api-origins');

function detectEnvironment() {
  try {
    return wx.getAccountInfoSync().miniProgram.envVersion;
  } catch (_) {
    return 'unknown';
  }
}

const environment = detectEnvironment();
const configuredOrigin = origins[environment];
const origin = typeof configuredOrigin === 'string' ? configuredOrigin.trim().replace(/\/+$/, '') : '';
const localOrigin = /^https?:\/\/(?:[\w.-]+|\[[\da-f:]+\])(?::\d{1,5})?$/i;
const publicOrigin = /^https:\/\/(?:[a-z\d-]+\.)+[a-z][a-z\d-]*(?::\d{1,5})?$/i;
const BASE_URL = (environment === 'develop' ? localOrigin : publicOrigin).test(origin) ? origin : '';
const CONFIG_ERROR = '当前小程序版本尚未配置可用的服务地址';

function showConfigurationNotice() {
  if (!BASE_URL) {
    wx.showModal({ title: '服务地址未配置', content: CONFIG_ERROR, showCancel: false });
  }
}

function send(method, options) {
  if (BASE_URL && typeof options.url === 'string' && options.url.startsWith(BASE_URL + '/')) {
    return wx[method](options);
  }
  const error = { errMsg: CONFIG_ERROR, code: 'SHOP_API_NOT_CONFIGURED' };
  options.fail?.(error);
  options.complete?.(error);
}

function productImageReference(value) {
  if (typeof value !== 'string') return '';
  const reference = value.trim().replace(
    /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?(?=\/uploads\/products\/)/i, ''
  );
  return reference;
}

function resolveProductImage(value) {
  const reference = productImageReference(value);
  if (reference.startsWith('/uploads/products/')) {
    return BASE_URL ? BASE_URL + reference : '';
  }
  if (reference.startsWith('/images/') || /^https:\/\//i.test(reference) ||
      (environment === 'develop' && /^http:\/\//i.test(reference))) {
    return reference;
  }
  return '';
}

module.exports = {
  BASE_URL,
  showConfigurationNotice,
  productImageReference,
  resolveProductImage,
  apiRequest: options => send('request', options),
  apiUpload: options => send('uploadFile', options)
};
