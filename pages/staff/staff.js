const { BASE_URL, apiRequest } = require('../../utils/config');

Page({
  data: { staff: [], username: '', password: '', saving: false },

  onShow() {
    this.loadStaff();
  },

  request(path, method, data) {
    const token = wx.getStorageSync('merchantToken') || '';
    return new Promise((resolve, reject) => apiRequest({
      url: BASE_URL + '/api/merchant/staff' + path,
      method,
      data,
      header: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      success: res => {
        if (res.statusCode === 401) {
          ['merchantToken', 'merchantLoggedIn', 'merchantUsername', 'merchantRole'].forEach(
            key => wx.removeStorageSync(key)
          );
          wx.reLaunch({ url: '/pages/merchant-login/merchant-login' });
        }
        if (res.statusCode === 200 && res.data?.code === 0) resolve(res.data.data);
        else reject(new Error(res.data?.message || '操作失败'));
      },
      fail: () => reject(new Error('无法连接后端'))
    }));
  },

  async loadStaff() {
    try {
      this.setData({ staff: await this.request('', 'GET') });
    } catch (error) {
      this.setData({ staff: [] });
      wx.showToast({ title: error.message, icon: 'none' });
    }
  },

  onUsername(event) {
    this.setData({ username: event.detail.value });
  },

  onPassword(event) {
    this.setData({ password: event.detail.value });
  },

  async createStaff() {
    if (this.data.saving) return;
    const username = this.data.username.trim();
    const password = this.data.password;
    if (!username || password.length < 12) {
      wx.showToast({ title: '请填写账号及至少 12 位密码', icon: 'none' });
      return;
    }
    this.setData({ saving: true });
    try {
      await this.request('', 'POST', { username, password });
      this.setData({ username: '', password: '' });
      wx.showToast({ title: '店员已添加', icon: 'success' });
      await this.loadStaff();
    } catch (error) {
      wx.showToast({ title: error.message, icon: 'none' });
    } finally {
      this.setData({ saving: false });
    }
  },

  toggleStaff(event) {
    const id = Number(event.currentTarget.dataset.id);
    const member = this.data.staff.find(item => item.id === id);
    if (!member) return;
    const enabled = !member.enabled;
    wx.showModal({
      title: enabled ? '启用店员' : '停用店员',
      content: enabled ? '启用后，该店员需要重新登录。' : '停用后，该店员的登录会立即失效。',
      success: async answer => {
        if (!answer.confirm) return;
        try {
          await this.request('/' + id + '/enabled', 'PATCH', { enabled });
          await this.loadStaff();
        } catch (error) {
          wx.showToast({ title: error.message, icon: 'none' });
        }
      }
    });
  }
});
