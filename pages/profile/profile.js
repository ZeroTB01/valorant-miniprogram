// pages/profile/profile.js
const app = getApp()
const { authAPI, userAPI, favoriteAPI } = require('../../utils/api')

Page({
  data: {
    // 用户信息
    userInfo: null,
    isLogin: false,
    isGuest: true,
    
    // 统计数据
    statistics: {
      favoriteCount: 0,
      historyCount: 0,
      todayViews: 0
    },
    
    // 收藏夹
    favoriteFolders: [],
    
    // 功能菜单
    menuItems: [
      {
        icon: '/assets/icons/favorite.png',
        title: '我的收藏',
        desc: '查看收藏的内容',
        url: '/pages/favorite/list/list',
        needLogin: true
      },
      {
        icon: '/assets/icons/history.png',
        title: '浏览历史',
        desc: '查看最近浏览',
        url: '/pages/history/list/list',
        needLogin: true
      },
      {
        icon: '/assets/icons/share.png',
        title: '分享好友',
        desc: '推荐给朋友',
        action: 'share',
        needLogin: false
      },
      {
        icon: '/assets/icons/feedback.png',
        title: '意见反馈',
        desc: '帮助我们改进',
        url: '/pages/feedback/index/index',
        needLogin: false
      },
      {
        icon: '/assets/icons/about.png',
        title: '关于我们',
        desc: '了解更多信息',
        url: '/pages/about/index/index',
        needLogin: false
      }
    ],
    
    // 设置项
    settings: {
      enableNotification: true,
      autoPlayVideo: false,
      imageQuality: 'high'
    },
    
    // 加载状态
    loading: false
  },

  onLoad() {
    // 检查登录状态
    this.checkLoginStatus()
  },

  onShow() {
    // 如果已登录，刷新用户数据
    if (this.data.isLogin) {
      this.refreshUserData()
    }
  },

  // 检查登录状态
  async checkLoginStatus() {
    const userInfo = app.getUserInfo()
    const isLogin = app.checkLogin()
    const isGuest = app.checkGuest()
    
    this.setData({
      userInfo,
      isLogin,
      isGuest
    })
    
    // 如果已登录，加载用户数据
    if (isLogin && !isGuest) {
      await this.loadUserData()
    }
  },

  // 微信登录
  async wxLogin() {
    if (this.data.loading) return
    
    this.setData({ loading: true })
    
    try {
      // 1. 获取微信用户信息
      const wxUserInfo = await this.getWxUserInfo()
      
      if (!wxUserInfo) {
        wx.showToast({
          title: '需要授权才能登录',
          icon: 'none'
        })
        return
      }
      
      // 2. 获取微信登录凭证
      const loginRes = await wx.login()
      
      if (!loginRes.code) {
        throw new Error('获取登录凭证失败')
      }
      
      // 3. 调用后端接口进行登录
      const res = await authAPI.wxLogin({
        code: loginRes.code,
        userInfo: wxUserInfo
      })
      
      if (res.success && res.data) {
        // 4. 保存用户信息
        app.setUserData(res.data)
        
        // 5. 更新页面状态
        this.setData({
          userInfo: res.data,
          isLogin: true,
          isGuest: false
        })
        
        // 6. 加载用户数据
        await this.loadUserData()
        
        wx.showToast({
          title: '登录成功',
          icon: 'success'
        })
      }
    } catch (error) {
      console.error('登录失败:', error)
      wx.showToast({
        title: error.message || '登录失败',
        icon: 'none'
      })
    } finally {
      this.setData({ loading: false })
    }
  },

  // 获取微信用户信息
  getWxUserInfo() {
    return new Promise((resolve) => {
      // 先尝试获取用户信息
      wx.getUserProfile({
        desc: '用于完善用户资料',
        success: (res) => {
          resolve(res.userInfo)
        },
        fail: () => {
          // 如果失败，尝试获取基础信息
          wx.getUserInfo({
            success: (res) => {
              resolve(res.userInfo)
            },
            fail: () => {
              resolve(null)
            }
          })
        }
      })
    })
  },

  // 游客模式
  async guestLogin() {
    if (this.data.loading) return
    
    this.setData({ loading: true })
    
    try {
      const res = await authAPI.guestLogin()
      
      if (res.success && res.data) {
        // 保存游客信息
        app.setUserData({
          ...res.data,
          isGuest: true
        })
        
        // 更新页面状态
        this.setData({
          userInfo: res.data,
          isLogin: true,
          isGuest: true
        })
        
        wx.showToast({
          title: '已进入游客模式',
          icon: 'success'
        })
      }
    } catch (error) {
      console.error('游客登录失败:', error)
      wx.showToast({
        title: '进入游客模式失败',
        icon: 'none'
      })
    } finally {
      this.setData({ loading: false })
    }
  },

  // 加载用户数据
  async loadUserData() {
    try {
      // 并行加载多个数据
      const promises = [
        this.loadStatistics(),
        this.loadFavoriteFolders()
      ]
      
      await Promise.all(promises)
    } catch (error) {
      console.error('加载用户数据失败:', error)
    }
  },

  // 加载统计数据
  async loadStatistics() {
    try {
      const res = await userAPI.getStatistics()
      
      if (res.success && res.data) {
        this.setData({ statistics: res.data })
      }
    } catch (error) {
      console.error('加载统计数据失败:', error)
    }
  },

  // 加载收藏夹
  async loadFavoriteFolders() {
    try {
      const res = await favoriteAPI.getFolderList()
      
      if (res.success && res.data) {
        this.setData({ favoriteFolders: res.data })
      }
    } catch (error) {
      console.error('加载收藏夹失败:', error)
    }
  },

  // 刷新用户数据
  async refreshUserData() {
    // 获取最新的用户信息
    try {
      const res = await userAPI.getUserProfile()
      
      if (res.success && res.data) {
        app.setUserData(res.data)
        this.setData({ userInfo: res.data })
      }
    } catch (error) {
      console.error('刷新用户信息失败:', error)
    }
    
    // 重新加载其他数据
    await this.loadUserData()
  },

  // 菜单点击
  onMenuTap(e) {
    const item = e.currentTarget.dataset.item
    
    // 检查是否需要登录
    if (item.needLogin && !this.data.isLogin) {
      wx.showModal({
        title: '提示',
        content: '请先登录后使用此功能',
        confirmText: '去登录',
        success: (res) => {
          if (res.confirm) {
            // 滚动到顶部显示登录按钮
            wx.pageScrollTo({
              scrollTop: 0,
              duration: 300
            })
          }
        }
      })
      return
    }
    
    // 游客限制
    if (item.needLogin && this.data.isGuest) {
      wx.showModal({
        title: '提示',
        content: '游客模式下无法使用此功能，请使用微信登录',
        confirmText: '微信登录',
        success: (res) => {
          if (res.confirm) {
            this.wxLogin()
          }
        }
      })
      return
    }
    
    // 执行对应操作
    if (item.action === 'share') {
      // 触发分享
      wx.showShareMenu({
        withShareTicket: true,
        menus: ['shareAppMessage', 'shareTimeline']
      })
    } else if (item.url) {
      // 跳转页面
      wx.navigateTo({
        url: item.url
      })
    }
  },

  // 设置开关切换
  onSettingChange(e) {
    const { key } = e.currentTarget.dataset
    const value = e.detail.value
    
    this.setData({
      [`settings.${key}`]: value
    })
    
    // 保存到本地
    wx.setStorageSync(`setting_${key}`, value)
    
    // 根据不同设置执行操作
    switch (key) {
      case 'enableNotification':
        if (value) {
          // 请求通知权限
          wx.requestSubscribeMessage({
            tmplIds: ['your-template-id'],
            success: (res) => {
              console.log('订阅成功', res)
            }
          })
        }
        break
      case 'autoPlayVideo':
        // 更新全局设置
        app.globalData.settings.autoPlayVideo = value
        break
    }
  },

  // 退出登录
  logout() {
    wx.showModal({
      title: '提示',
      content: '确定要退出登录吗？',
      success: (res) => {
        if (res.confirm) {
          // 清除用户数据
          app.clearUserData()
          
          // 重置页面状态
          this.setData({
            userInfo: null,
            isLogin: false,
            isGuest: true,
            statistics: {
              favoriteCount: 0,
              historyCount: 0,
              todayViews: 0
            },
            favoriteFolders: []
          })
          
          wx.showToast({
            title: '已退出登录',
            icon: 'success'
          })
        }
      }
    })
  },

  // 编辑资料
  editProfile() {
    wx.navigateTo({
      url: '/pages/profile/edit/edit'
    })
  },

  // 分享
  onShareAppMessage() {
    return {
      title: 'Valorant小助手 - 您的游戏攻略专家',
      path: '/pages/index/index',
      imageUrl: '/assets/images/share-cover.png'
    }
  },

  // 分享到朋友圈
  onShareTimeline() {
    return {
      title: 'Valorant小助手 - 游戏攻略大全',
      query: 'source=timeline'
    }
  }
})