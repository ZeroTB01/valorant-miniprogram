// pages/index/index.js
const app = getApp()
const { heroAPI, mapAPI, weaponAPI } = require('../../utils/api')
const { handleHeroList, handleMapList, handleWeaponList } = require('../../utils/image')

Page({
  data: {
    // 当前选中的分类
    currentCategory: 'hero',
    
    // 分类配置
    categories: [
      { key: 'hero', name: '英雄', icon: '/assets/icons/hero.png' },
      { key: 'map', name: '地图', icon: '/assets/icons/map.png' },
      { key: 'weapon', name: '武器', icon: '/assets/icons/weapon.png' }
    ],
    
    // 英雄类型筛选
    heroTypes: [
      { key: 'duelist', name: '决斗' },
      { key: 'sentinel', name: '哨卫' },
      { key: 'controller', name: '控场' },
      { key: 'initiator', name: '先锋' }
    ],
    currentHeroType: 'duelist', // 默认显示决斗者
    
    // 武器类型筛选
    weaponTypes: [
      { key: 'sidearm', name: '手枪' },
      { key: 'smg', name: '冲锋枪' },
      { key: 'rifle', name: '步枪' },
      { key: 'sniper', name: '狙击枪' },
      { key: 'heavy', name: '机枪' }
    ],
    currentWeaponType: 'sidearm', // 默认显示手枪
    
    // 数据列表
    heroList: [],
    mapList: [],
    weaponList: [],
    
    // 筛选后的数据
    filteredHeroList: [],
    filteredWeaponList: [],
    
    // 加载状态
    loading: {
      hero: false,
      map: false,
      weapon: false
    },
    
    // 骨架屏显示
    showSkeleton: true,
    
    // 最近查看
    recentViews: [],
    
    // 刷新状态
    isRefreshing: false,
    
    // 系统信息
    systemInfo: {}
  },

  onLoad() {
    // 获取系统信息
    this.setData({
      systemInfo: app.getSystemInfo()
    })
    
    // 初始化数据
    this.initData()
    
    // 获取最近查看
    this.loadRecentViews()

    console.log('英雄类型数据：', this.data.heroTypes)
  },

  onShow() {
    // 页面显示时刷新最近查看
    this.loadRecentViews()
  },

  // 初始化数据
  async initData() {
    // 优先从缓存加载
    this.loadFromCache()
    
    // 然后从服务器更新
    await this.loadAllData()
    
    // 隐藏骨架屏
    setTimeout(() => {
      this.setData({ showSkeleton: false })
    }, 500)
  },

  // 从缓存加载数据
  loadFromCache() {
    const heroCache = app.getCacheData('heroList')
    const mapCache = app.getCacheData('mapList')
    const weaponCache = app.getCacheData('weaponList')
    
    if (heroCache) {
      this.setData({ heroList: heroCache })
      // 立即筛选英雄
      this.filterHeroes()
    }
    if (mapCache) {
      this.setData({ mapList: mapCache })
    }
    if (weaponCache) {
      this.setData({ weaponList: weaponCache })
      // 立即筛选武器
      this.filterWeapons()
    }
  },

  // 加载所有数据
  async loadAllData() {
    // 并行加载三个分类的数据
    const promises = [
      this.loadHeroList(),
      this.loadMapList(),
      this.loadWeaponList()
    ]
    
    try {
      await Promise.all(promises)
    } catch (error) {
      console.error('加载数据失败:', error)
    }
  },

  // 加载英雄列表
  async loadHeroList() {
    if (this.data.loading.hero) return
    
    this.setData({ 'loading.hero': true })
    
    try {
      const res = await heroAPI.getHeroList()
      
      if (res.success && res.data) {
        // 处理图片地址
        const processedList = handleHeroList(res.data)
        
        // 处理英雄类型标签
        const heroList = processedList.map(hero => ({
          ...hero,
          typeLabel: this.getHeroTypeLabel(hero.heroType),
          typeClass: `hero-type-${hero.heroType}`
        }))
        
        this.setData({ heroList })
        
        // 更新缓存
        app.setCacheData('heroList', heroList)
        
        // 筛选当前类型的英雄
        this.filterHeroes()
      }
    } catch (error) {
      console.error('加载英雄列表失败:', error)
      wx.showToast({
        title: '加载英雄失败',
        icon: 'none'
      })
    } finally {
      this.setData({ 'loading.hero': false })
    }
  },

  // 加载地图列表
  async loadMapList() {
    if (this.data.loading.map) return
    
    this.setData({ 'loading.map': true })
    
    try {
      const res = await mapAPI.getMapList()
      
      if (res.success && res.data) {
        // 处理图片地址
        const mapList = handleMapList(res.data)
        
        this.setData({ mapList })
        
        // 更新缓存
        app.setCacheData('mapList', mapList)
      }
    } catch (error) {
      console.error('加载地图列表失败:', error)
      wx.showToast({
        title: '加载地图失败',
        icon: 'none'
      })
    } finally {
      this.setData({ 'loading.map': false })
    }
  },

  // 加载武器列表
  async loadWeaponList() {
    if (this.data.loading.weapon) return
    
    this.setData({ 'loading.weapon': true })
    
    try {
      const res = await weaponAPI.getWeaponList()
      
      if (res.success && res.data) {
        // 处理图片地址
        const processedWeapons = handleWeaponList(res.data)
        
        // 按武器类型分组
        const weaponsByType = this.groupWeaponsByType(processedWeapons)
        this.setData({ weaponList: weaponsByType })
        
        // 更新缓存
        app.setCacheData('weaponList', weaponsByType)
        
        // 筛选当前类型的武器
        this.filterWeapons()
      }
    } catch (error) {
      console.error('加载武器列表失败:', error)
      wx.showToast({
        title: '加载武器失败',
        icon: 'none'
      })
    } finally {
      this.setData({ 'loading.weapon': false })
    }
  },

  // 加载最近查看
  loadRecentViews() {
    try {
      const recentViews = wx.getStorageSync('recentViews') || []
      this.setData({ recentViews: recentViews.slice(0, 4) })
    } catch (error) {
      console.error('加载最近查看失败:', error)
    }
  },

  // 切换分类
  switchCategory(e) {
    const category = e.currentTarget.dataset.category
    
    if (category === this.data.currentCategory) return
    
    this.setData({ currentCategory: category })
    
    // 触发振动反馈
    wx.vibrateShort({ type: 'light' })
  },

  // 下拉刷新
  async onPullDownRefresh() {
    this.setData({ isRefreshing: true })
    
    // 重新加载当前分类数据
    try {
      switch (this.data.currentCategory) {
        case 'hero':
          await this.loadHeroList()
          break
        case 'map':
          await this.loadMapList()
          break
        case 'weapon':
          await this.loadWeaponList()
          break
      }
    } finally {
      wx.stopPullDownRefresh()
      this.setData({ isRefreshing: false })
    }
  },

  // 跳转到详情页
  goToDetail(e) {
    const { type, id, data } = e.currentTarget.dataset
    
    // 添加到最近查看
    this.addToRecentViews(type, data)
    
    // 跳转到对应详情页
    let url = ''
    switch (type) {
      case 'hero':
        url = `/pages/hero/detail/detail?id=${id}`
        break
      case 'map':
        url = `/pages/map/detail/detail?id=${id}`
        break
      case 'weapon':
        url = `/pages/weapon/detail/detail?id=${id}`
        break
    }
    
    if (url) {
      wx.navigateTo({ url })
    }
  },

  // 添加到最近查看
  addToRecentViews(type, data) {
    try {
      let recentViews = wx.getStorageSync('recentViews') || []
      
      // 创建新的查看记录
      const newView = {
        type,
        id: data.id,
        name: data.heroName || data.mapName || data.weaponName,
        image: data.avatar || data.thumbnail || data.image,
        time: Date.now()
      }
      
      // 移除已存在的相同记录
      recentViews = recentViews.filter(item => 
        !(item.type === type && item.id === data.id)
      )
      
      // 添加到开头
      recentViews.unshift(newView)
      
      // 最多保存20条
      recentViews = recentViews.slice(0, 20)
      
      // 保存到本地
      wx.setStorageSync('recentViews', recentViews)
    } catch (error) {
      console.error('保存最近查看失败:', error)
    }
  },

  // 查看全部
  viewAll(e) {
    const type = e.currentTarget.dataset.type
    
    let url = ''
    switch (type) {
      case 'hero':
        url = '/pages/hero/list/list'
        break
      case 'map':
        url = '/pages/map/list/list'
        break
      case 'weapon':
        url = '/pages/weapon/list/list'
        break
      case 'recent':
        url = '/pages/recent/list/list'
        break
    }
    
    if (url) {
      wx.navigateTo({ url })
    }
  },

  // 搜索
  goToSearch() {
    wx.switchTab({
      url: '/pages/search/search'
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
  },

  // 工具方法：获取英雄类型标签
  getHeroTypeLabel(type) {
    const typeMap = {
      'duelist': '决斗者',
      'sentinel': '哨卫',
      'controller': '控场者',
      'initiator': '先锋'
    }
    return typeMap[type] || type
  },

  // 工具方法：按类型分组武器
  groupWeaponsByType(weapons) {
    const groups = {
      'sidearm': { name: '手枪', items: [] },
      'smg': { name: '冲锋枪', items: [] },
      'rifle': { name: '步枪', items: [] },
      'sniper': { name: '狙击枪', items: [] },
      'heavy': { name: '重武器', items: [] },
      'melee': { name: '近战', items: [] }
    }
    
    weapons.forEach(weapon => {
      if (groups[weapon.weaponType]) {
        groups[weapon.weaponType].items.push(weapon)
      }
    })
    
    // 转换为数组格式
    return Object.entries(groups)
      .filter(([_, group]) => group.items.length > 0)
      .map(([type, group]) => ({
        type,
        name: group.name,
        items: group.items
      }))
  },
  
  // 切换英雄类型
  switchHeroType(e) {
    const type = e.currentTarget.dataset.type
    if (type === this.data.currentHeroType) return
    
    this.setData({ currentHeroType: type })
    this.filterHeroes()
    
    // 触发振动反馈
    wx.vibrateShort({ type: 'light' })
  },
  
  // 切换武器类型
  switchWeaponType(e) {
    const type = e.currentTarget.dataset.type
    if (type === this.data.currentWeaponType) return
    
    this.setData({ currentWeaponType: type })
    this.filterWeapons()
    
    // 触发振动反馈
    wx.vibrateShort({ type: 'light' })
  },
  
  // 筛选英雄
  filterHeroes() {
    const { heroList, currentHeroType } = this.data
    if (!heroList || heroList.length === 0) {
      console.log('英雄列表为空，无法筛选')
      return
    }
    const filtered = heroList.filter(hero => hero.heroType === currentHeroType)
    console.log(`筛选${currentHeroType}类型英雄，结果:`, filtered)
    this.setData({ filteredHeroList: filtered })
  },
  
  // 筛选武器
  filterWeapons() {
    const { weaponList, currentWeaponType } = this.data
    if (!weaponList || weaponList.length === 0) {
      console.log('武器列表为空，无法筛选')
      return
    }
    const currentGroup = weaponList.find(group => group.type === currentWeaponType)
    console.log(`筛选${currentWeaponType}类型武器，结果:`, currentGroup)
    this.setData({ filteredWeaponList: currentGroup ? currentGroup.items : [] })
  }
})