// app.js - Valorant小助手全局应用逻辑
const { authUtils } = require('./utils/auth.js')
const { storageUtils } = require('./utils/storage.js')

App({
  // 全局数据
  globalData: {
    userInfo: null,
    isLogin: false,
    isGuest: false,
    token: null,
    systemInfo: null,
    
    // API配置
    apiConfig: {
      baseUrl: 'http://4af08d69.r32.cpolar.top/api',
      timeout: 10000
    },
    
    // 主题配置
    theme: {
      mode: 'dark', // 默认深色主题
      primaryColor: '#FF4654',
      backgroundColor: '#0F1419'
    },
    
    // 缓存配置
    cache: {
      heroList: null,
      mapList: null,
      weaponList: null,
      lastUpdateTime: null
    }
  },

  // 应用启动
  onLaunch() {
    console.log('🎮 Valorant小助手启动中...')
    
    // 初始化系统信息
    this.initSystemInfo()
    
    // 检查登录状态
    this.checkLoginStatus()
    
    // 初始化主题
    this.initTheme()
    
    // 预加载基础数据
    this.preloadBasicData()
    
    console.log('✅ Valorant小助手启动完成')
  },

  // 应用激活
  onShow() {
    console.log('📱 应用激活')
    
    // 检查token是否过期
    this.checkTokenExpiry()
  },

  // 应用隐藏
  onHide() {
    console.log('📱 应用隐藏')
    
    // 保存用户数据
    this.saveUserData()
  },

  // 初始化系统信息
  initSystemInfo() {
    try {
      const systemInfo = wx.getSystemInfoSync()
      this.globalData.systemInfo = systemInfo
      
      console.log('📊 系统信息:', {
        platform: systemInfo.platform,
        version: systemInfo.version,
        screenWidth: systemInfo.screenWidth,
        screenHeight: systemInfo.screenHeight
      })
      
      // 设置状态栏高度等样式变量
      this.setSystemStyle(systemInfo)
      
    } catch (error) {
      console.error('❌ 获取系统信息失败:', error)
    }
  },

  // 设置系统样式变量
  setSystemStyle(systemInfo) {
    const { statusBarHeight, platform } = systemInfo
    
    // 计算导航栏高度
    const navBarHeight = platform === 'ios' ? 44 : 48
    const totalNavHeight = statusBarHeight + navBarHeight
    
    // 将样式信息存储到全局
    this.globalData.systemStyle = {
      statusBarHeight,
      navBarHeight,
      totalNavHeight,
      platform
    }
  },

  // 检查登录状态
  async checkLoginStatus() {
    try {
      const token = storageUtils.getToken()
      const userInfo = storageUtils.getUserInfo()
      
      if (token && userInfo) {
        // 验证token有效性
        const isValid = await authUtils.validateToken(token)
        
        if (isValid) {
          this.globalData.token = token
          this.globalData.userInfo = userInfo
          this.globalData.isLogin = true
          this.globalData.isGuest = userInfo.isGuest || false
          
          console.log('✅ 用户已登录:', userInfo.username || '游客')
        } else {
          // token无效，清除本地数据
          this.clearUserData()
          console.log('⚠️ Token已失效，已清除登录状态')
        }
      } else {
        console.log('ℹ️ 用户未登录')
      }
    } catch (error) {
      console.error('❌ 检查登录状态失败:', error)
      this.clearUserData()
    }
  },

  // 检查token过期
  async checkTokenExpiry() {
    if (!this.globalData.token) return
    
    try {
      const isValid = await authUtils.validateToken(this.globalData.token)
      
      if (!isValid) {
        this.clearUserData()
        
        // 提示用户重新登录
        wx.showModal({
          title: '登录过期',
          content: '您的登录状态已过期，请重新登录',
          showCancel: false,
          success: () => {
            // 跳转到个人中心进行登录
            wx.switchTab({
              url: '/pages/profile/profile'
            })
          }
        })
      }
    } catch (error) {
      console.error('❌ 检查token过期失败:', error)
    }
  },

  // 初始化主题
  initTheme() {
    try {
      const savedTheme = storageUtils.getTheme()
      
      if (savedTheme) {
        this.globalData.theme = { ...this.globalData.theme, ...savedTheme }
      }
      
      // 应用主题样式
      this.applyTheme()
      
      console.log('🎨 主题初始化完成:', this.globalData.theme.mode)
    } catch (error) {
      console.error('❌ 初始化主题失败:', error)
    }
  },

  // 应用主题
  applyTheme() {
    const { mode } = this.globalData.theme
    
    // 设置状态栏样式
    wx.setNavigationBarColor({
      frontColor: mode === 'dark' ? '#ffffff' : '#000000',
      backgroundColor: mode === 'dark' ? '#0F1419' : '#ffffff'
    })
    
    // 设置tabBar样式
    wx.setTabBarStyle({
      color: mode === 'dark' ? '#ECECEC' : '#666666',
      selectedColor: '#FF4654',
      backgroundColor: mode === 'dark' ? '#1E2328' : '#ffffff',
      borderStyle: mode === 'dark' ? 'white' : 'black'
    })
  },

  // 预加载基础数据
  async preloadBasicData() {
    try {
      // 检查缓存是否有效（1小时内）
      const lastUpdate = this.globalData.cache.lastUpdateTime
      const now = Date.now()
      
      if (lastUpdate && (now - lastUpdate < 60 * 60 * 1000)) {
        console.log('✅ 使用缓存的基础数据')
        return
      }
      
      console.log('🔄 开始预加载基础数据...')
      
      // 预加载英雄数据（优先级最高）
      this.preloadHeroData()
      
      // 延迟加载其他数据，避免启动时网络拥堵
      setTimeout(() => {
        this.preloadMapData()
        this.preloadWeaponData()
      }, 2000)
      
    } catch (error) {
      console.error('❌ 预加载基础数据失败:', error)
    }
  },

  // 预加载英雄数据
  async preloadHeroData() {
    try {
      const { apiRequest } = require('./utils/api.js')
      const result = await apiRequest('/hero/list', 'GET')
      
      if (result.success && result.data) {
        this.globalData.cache.heroList = result.data
        console.log('✅ 英雄数据预加载完成:', result.data.length + '个英雄')
      }
    } catch (error) {
      console.error('❌ 预加载英雄数据失败:', error)
    }
  },

  // 预加载地图数据
  async preloadMapData() {
    try {
      const { apiRequest } = require('./utils/api.js')
      const result = await apiRequest('/map/list', 'GET')
      
      if (result.success && result.data) {
        this.globalData.cache.mapList = result.data
        console.log('✅ 地图数据预加载完成:', result.data.length + '个地图')
      }
    } catch (error) {
      console.error('❌ 预加载地图数据失败:', error)
    }
  },

  // 预加载武器数据
  async preloadWeaponData() {
    try {
      const { apiRequest } = require('./utils/api.js')
      const result = await apiRequest('/weapon/list', 'GET')
      
      if (result.success && result.data) {
        this.globalData.cache.weaponList = result.data
        console.log('✅ 武器数据预加载完成:', result.data.length + '个武器')
      }
    } catch (error) {
      console.error('❌ 预加载武器数据失败:', error)
    }
  },

  // 用户登录成功
  onUserLogin(userInfo, token) {
    this.globalData.userInfo = userInfo
    this.globalData.token = token
    this.globalData.isLogin = true
    this.globalData.isGuest = userInfo.isGuest || false
    
    // 保存到本地存储
    storageUtils.setToken(token)
    storageUtils.setUserInfo(userInfo)
    
    console.log('✅ 用户登录成功:', userInfo.username || '游客')
    
    // 触发登录成功事件
    this.triggerEvent('onUserLogin', userInfo)
  },

  // 用户登出
  onUserLogout() {
    this.clearUserData()
    
    console.log('👋 用户已登出')
    
    // 触发登出事件
    this.triggerEvent('onUserLogout')
    
    // 提示用户
    wx.showToast({
      title: '已退出登录',
      icon: 'success'
    })
  },

  // 清除用户数据
  clearUserData() {
    this.globalData.userInfo = null
    this.globalData.token = null
    this.globalData.isLogin = false
    this.globalData.isGuest = false
    
    // 清除本地存储
    storageUtils.clearAuth()
  },

  // 保存用户数据
  saveUserData() {
    if (this.globalData.isLogin && this.globalData.userInfo) {
      storageUtils.setUserInfo(this.globalData.userInfo)
    }
    
    // 保存主题设置
    storageUtils.setTheme(this.globalData.theme)
    
    // 更新缓存时间
    this.globalData.cache.lastUpdateTime = Date.now()
  },

  // 切换主题
  switchTheme(mode) {
    this.globalData.theme.mode = mode
    this.applyTheme()
    storageUtils.setTheme(this.globalData.theme)
    
    console.log('🎨 主题已切换:', mode)
    
    // 触发主题切换事件
    this.triggerEvent('onThemeChange', mode)
  },

  // 触发全局事件
  triggerEvent(eventName, data) {
    // 这里可以实现全局事件系统
    console.log('📡 全局事件:', eventName, data)
  },

  // 获取用户信息
  getUserInfo() {
    return this.globalData.userInfo
  },

  // 检查是否登录
  checkLogin() {
    return this.globalData.isLogin
  },

  // 检查是否游客
  checkGuest() {
    return this.globalData.isGuest
  },

  // 获取系统信息
  getSystemInfo() {
    return this.globalData.systemInfo
  },

  // 获取系统样式
  getSystemStyle() {
    return this.globalData.systemStyle
  },

  // 获取API配置
  getApiConfig() {
    return this.globalData.apiConfig
  },

  // 获取主题配置
  getTheme() {
    return this.globalData.theme
  },

  // 获取缓存数据
  getCacheData(key) {
    return this.globalData.cache[key]
  },

  // 设置缓存数据
  setCacheData(key, data) {
    this.globalData.cache[key] = data
    this.globalData.cache.lastUpdateTime = Date.now()
  },

  // 清除缓存
  clearCache() {
    this.globalData.cache = {
      heroList: null,
      mapList: null,
      weaponList: null,
      lastUpdateTime: null
    }
    
    console.log('🗑️ 缓存已清除')
  },

  // 错误处理
  handleError(error, context = '') {
    console.error(`❌ ${context}错误:`, error)
    
    // 根据错误类型进行处理
    if (error.message && error.message.includes('网络')) {
      wx.showToast({
        title: '网络连接失败',
        icon: 'none'
      })
    } else if (error.message && error.message.includes('token')) {
      this.clearUserData()
    } else {
      wx.showToast({
        title: context || '操作失败',
        icon: 'none'
      })
    }
  }
})