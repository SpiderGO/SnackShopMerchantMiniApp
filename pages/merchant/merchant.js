const { BASE_URL, apiRequest, resolveProductImage } = require('../../utils/config');
Page({
  data: {
    isOwner: false,
    orders: [],
    filteredOrders: [],
    currentStatusFilter: '全部',
  
    statusFilters: [
      '全部',
      '待处理',
      '待自提',
      '已完成',
      '已取消'
    ]
  },

  onShow() {
    const merchantLoggedIn = wx.getStorageSync('merchantLoggedIn') || false;
    const merchantToken = wx.getStorageSync('merchantToken') || '';

    if (!merchantLoggedIn || !merchantToken) {
      wx.reLaunch({
        url: '/pages/merchant-login/merchant-login'
      });
      return;
    }

    this.setData({ isOwner: wx.getStorageSync('merchantRole') === 'owner' });
    this.loadOrders();
  },

  loadOrders() {
    const token = wx.getStorageSync('merchantToken') || '';
    apiRequest({
      url: `${BASE_URL}/api/merchant/orders`,
      method: 'GET',
      header: {
        'Authorization': `Bearer ${token}`
      },
      success: res => {

        if (res.statusCode === 401) {
          this.handleUnauthorized();
          return;
        }

        if (res.data.code === 0) {
          this.setData({
            orders: res.data.data.map(order => ({
              ...order,
              items: order.items.map(item => ({
                ...item,
                displayImage: resolveProductImage(item.imageUrl)
              }))
            }))
          }, () => {
            this.filterOrders();
          });
        } else {
          wx.showToast({
            title: res.data.message || '订单加载失败',
            icon: 'none'
          });
        }
      },
      fail: err => {
        console.error('请求商家订单失败：', err);

        wx.showToast({
          title: '无法连接后端',
          icon: 'none'
        });
      }
    });
  },

  acceptOrder(event) {
    const orderId = event.currentTarget.dataset.id;
    this.updateOrderStatus(orderId, '已接单');
  },

  completeOrder(event) {
    const orderId = event.currentTarget.dataset.id;
    this.updateOrderStatus(orderId, '已完成');
  },

  updateOrderStatus(orderId, status) {
    const token = wx.getStorageSync('merchantToken') || '';
    apiRequest({
      url: `${BASE_URL}/api/orders/${orderId}/status`,
      method: 'PATCH',
      header: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      data: {
        status
      },
      success: res => {
        console.log('更新订单状态返回：', res.data);

        if (res.statusCode === 401) {
          this.handleUnauthorized();
          return;
        }

        if (res.data.code === 0) {
          wx.showToast({
            title: '状态已更新',
            icon: 'success'
          });

          this.loadOrders();
        } else {
          wx.showToast({
            title: res.data.message || '更新失败',
            icon: 'none'
          });
        }
      },
      fail: err => {
        console.error('更新订单状态失败：', err);

        wx.showToast({
          title: '无法连接后端',
          icon: 'none'
        });
      }
    });
  },

  handleUnauthorized() {
    wx.removeStorageSync('merchantLoggedIn');
    wx.removeStorageSync('merchantToken');

    wx.showToast({
      title: '登录已失效',
      icon: 'none'
    });

    setTimeout(() => {
      wx.reLaunch({
        url: '/pages/merchant-login/merchant-login'
      });
    }, 800);
  },

  cancelOrder(event) {
    if (!this.data.isOwner) return;
    const orderId = event.currentTarget.dataset.id;
    const token = wx.getStorageSync('merchantToken') || '';
  
    if (!orderId || !token) {
      wx.showToast({
        title: '订单信息异常',
        icon: 'none'
      });
      return;
    }
  
    wx.showModal({
      title: '确认取消订单',
      content: '商家取消后，订单状态将变为已取消，确定继续吗？',
      confirmText: '确认取消',
      confirmColor: '#d81e06',
      success: modalRes => {
        if (!modalRes.confirm) {
          return;
        }
  
        apiRequest({
          url: `${BASE_URL}/api/orders/${orderId}/status`,
          method: 'PATCH',
          header: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          data: {
            status: '已取消'
          },
          success: res => {
            if (res.statusCode === 401) {
              this.handleUnauthorized();
              return;
            }
            if (res.data.code === 0) {
              wx.showToast({
                title: '已取消',
                icon: 'success'
              });
  
              this.loadOrders();
            } else {
              wx.showToast({
                title: res.data.message || '取消失败',
                icon: 'none'
              });
            }
          },
          fail: () => {
            wx.showToast({
              title: '无法连接后端',
              icon: 'none'
            });
          }
        });
      }
    });
  },

  selectStatusFilter(event) {
    const status = event.currentTarget.dataset.status;
  
    this.setData({
      currentStatusFilter: status
    }, () => {
      this.filterOrders();
    });
  },
  
  filterOrders() {
    const { orders, currentStatusFilter } = this.data;
  
    let filteredOrders = orders;
  
    if (currentStatusFilter === '待处理') {
      filteredOrders = orders.filter(item => item.status === '待商家确认');
    } else if (currentStatusFilter === '待自提') {
      filteredOrders = orders.filter(item => {
        return item.status === '已接单' || item.status === '待自提';
      });
    } else if (currentStatusFilter === '已完成') {
      filteredOrders = orders.filter(item => item.status === '已完成');
    } else if (currentStatusFilter === '已取消') {
      filteredOrders = orders.filter(item => item.status === '已取消');
    }
  
    this.setData({
      filteredOrders
    });
  },

});
