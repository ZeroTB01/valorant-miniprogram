// pages/map/detail/detail.js
const app = getApp()
const { mapAPI, positionAPI } = require('../../../utils/api')
const { 
  handleMapImages, 
  handlePositionList, 
  handleImageUrl,
  getDefaultImage 
} = require('../../../utils/image')

Page({
  data: {
    mapId: null,
    mapInfo: null,
    positionStats: null,
    popularHeroes: [],
    
    // 点位相关
    positions: [],
    filteredPositions: [],
    
    // 筛选条件
    currentSide: 'attack', // attack, defense, both
    currentSite: 'all', // all, A, B, C
    currentHero: 'all', // all, 或具体heroId
    
    // 筛选选项
    sides: [
      { key: 'attack', name: '进攻方', icon: '⚔️', color: '#FF4654' },
      { key: 'defense', name: '防守方', icon: '🛡️', color: '#4ECDC4' },
      { key: 'both', name: '通用', icon: '🔄', color: '#FFA07A' }
    ],
    sites: [], // 动态生成，根据地图的sites字段
    heroes: [], // 该地图有点位的英雄列表
    
    // 交互状态
    loading: true,
    loadingPositions: false,
    showFilter: false,
    selectedPosition: null,
    
    // 地图交互
    mapScale: 1,
    mapX: 0,
    mapY: 0,
    
    // 系统信息
    systemInfo: {},
    
    // 错误状态
    error: false,
    errorMessage: ''
  },

  onLoad(options) {
    // 获取系统信息
    this.setData({
      systemInfo: app.getSystemInfo()
    })
    
    // 获取地图ID
    const mapId = options.id
    if (!mapId) {
      this.showError('地图ID参数缺失')
      return
    }
    
    this.setData({ mapId })
    
    // 加载地图详情
    this.loadMapDetail()
  },

  // 加载地图详情
  async loadMapDetail() {
    this.setData({ loading: true, error: false })
    
    try {
      // 调用API获取地图详情
      const res = await mapAPI.getMapDetail(this.data.mapId)
      
      console.log('地图详情API返回:', res)
      
      if (res.success && res.data) {
        console.log('API返回的完整数据结构:', res.data)
        
        // 根据实际API返回的数据结构调整
        const { map, positionCount, positionStats, popularHeroes } = res.data
        
        // 处理地图信息（使用图片处理工具）
        const processedMap = handleMapImages(map)
        
        // 处理统计信息 - 如果API没有返回positionStats，则构造一个
        const stats = positionStats || {
          total: positionCount || 0,
          attack: Math.floor((positionCount || 0) / 2),
          defense: Math.ceil((positionCount || 0) / 2),
          bySite: {}
        }
        
        // 处理热门英雄列表 - 如果API没有返回，则设为空数组
        const processedHeroes = popularHeroes ? popularHeroes.map(hero => ({
          ...hero,
          avatar: handleImageUrl(hero.avatar, getDefaultImage('hero'))
        })) : []
        
        // 生成站点选项
        const sites = this.generateSiteOptions(map.sites)
        
        // 生成英雄选项 - 如果没有热门英雄数据，先用空数组
        const heroes = this.generateHeroOptions(processedHeroes)
        
        this.setData({
          mapInfo: processedMap,
          positionStats: stats,
          popularHeroes: processedHeroes,
          sites,
          heroes
        })
        
        console.log('处理后的地图信息:', processedMap)
        console.log('处理后的统计信息:', stats)
        
        // 更新页面标题
        wx.setNavigationBarTitle({
          title: processedMap.mapName || '地图详情'
        })
        
        // 加载点位数据
        await this.loadPositions()
        
        // 添加到最近查看
        this.addToRecentViews(processedMap)
        
      } else {
        this.showError(res.message || '获取地图详情失败')
      }
    } catch (error) {
      console.error('加载地图详情失败:', error)
      this.showError('网络请求失败，请稍后重试')
    } finally {
      this.setData({ loading: false })
    }
  },

  // 加载点位数据
  async loadPositions() {
    this.setData({ loadingPositions: true })
    
    try {
      const { mapId, currentSide, currentHero } = this.data
      
      console.log('加载点位参数:', { mapId, currentSide, currentHero })
      
      // 构建请求参数
      const params = {
        mapId,
        side: currentSide === 'both' ? undefined : currentSide
      }
      
      if (currentHero !== 'all') {
        params.heroId = currentHero
      }
      
      console.log('点位请求参数:', params)
      
      const res = await positionAPI.filterPositions(params)
      
      console.log('点位API返回:', res)
      
      if (res.success && res.data) {
        // 处理点位数据（使用图片处理工具）
        const processedPositions = handlePositionList(res.data).map(position => ({
          ...position,
          typeColor: this.getPositionTypeColor(position.positionType),
          difficultyStars: this.generateStars(position.difficulty || 1)
        }))
        
        console.log('处理后的点位数据:', processedPositions)
        
        this.setData({
          positions: processedPositions
        })
        
        // 应用当前筛选条件
        this.filterPositions()
      } else {
        console.warn('点位API返回失败:', res)
        // 如果API失败，设置空数组避免错误
        this.setData({
          positions: []
        })
        this.filterPositions()
      }
    } catch (error) {
      console.error('加载点位数据失败:', error)
      
      // 设置空数组避免页面崩溃
      this.setData({
        positions: []
      })
      this.filterPositions()
      
      wx.showToast({
        title: '加载点位失败',
        icon: 'none'
      })
    } finally {
      this.setData({ loadingPositions: false })
    }
  },

  // 切换攻防方
  switchSide(e) {
    const side = e.currentTarget.dataset.side
    if (side === this.data.currentSide) return
    
    this.setData({ currentSide: side })
    this.loadPositions()
    
    // 触发振动反馈
    wx.vibrateShort({ type: 'light' })
  },

  // 切换站点
  switchSite(e) {
    const site = e.currentTarget.dataset.site
    if (site === this.data.currentSite) return
    
    this.setData({ currentSite: site })
    this.filterPositions()
    
    // 触发振动反馈
    wx.vibrateShort({ type: 'light' })
  },

  // 切换英雄
  switchHero(e) {
    const hero = e.currentTarget.dataset.hero
    if (hero === this.data.currentHero) return
    
    this.setData({ currentHero: hero })
    this.loadPositions()
    
    // 触发振动反馈
    wx.vibrateShort({ type: 'light' })
  },

  // 筛选点位
  filterPositions() {
    const { positions, currentSite } = this.data
    
    if (currentSite === 'all') {
      this.setData({ filteredPositions: positions })
    } else {
      const filtered = positions.filter(position => 
        position.site === currentSite
      )
      this.setData({ filteredPositions: filtered })
    }
  },

  // 显示/隐藏筛选器
  toggleFilter() {
    this.setData({ showFilter: !this.data.showFilter })
  },

  // 查看点位详情
  viewPositionDetail(e) {
    const positionId = e.currentTarget.dataset.id
    const position = e.currentTarget.dataset.position
    
    // 跳转到点位详情页（如果有的话）
    // wx.navigateTo({
    //   url: `/pages/position/detail/detail?id=${positionId}`
    // })
    
    // 或者显示在当前页面的弹窗中
    this.setData({ selectedPosition: position })
  },

  // 关闭点位详情
  closePositionDetail() {
    this.setData({ selectedPosition: null })
  },

  // 地图缩放
  onMapScale(e) {
    const { scale } = e.detail
    this.setData({ mapScale: scale })
  },

  // 地图移动
  onMapMove(e) {
    const { x, y } = e.detail
    this.setData({ mapX: x, mapY: y })
  },

  // 重置地图视图
  resetMapView() {
    this.setData({
      mapScale: 1,
      mapX: 0,
      mapY: 0
    })
  },

  // 添加到收藏
  addToFavorites() {
    // TODO: 实现收藏功能
    wx.showToast({
      title: '收藏成功',
      icon: 'success'
    })
  },

  // 分享地图
  shareMap() {
    const { mapInfo } = this.data
    return {
      title: `${mapInfo.mapName} - 地图详情`,
      path: `/pages/map/detail/detail?id=${mapInfo.id}`,
      imageUrl: mapInfo.overview || mapInfo.minimap
    }
  },

  // 添加到最近查看
  addToRecentViews(mapInfo) {
    try {
      let recentViews = wx.getStorageSync('recentViews') || []
      
      const newView = {
        type: 'map',
        id: mapInfo.id,
        name: mapInfo.mapName,
        image: mapInfo.minimap,
        time: Date.now()
      }
      
      // 移除已存在的相同记录
      recentViews = recentViews.filter(item => 
        !(item.type === 'map' && item.id === mapInfo.id)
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

  // 显示错误信息
  showError(message) {
    this.setData({
      error: true,
      errorMessage: message,
      loading: false
    })
  },

  // 重新加载
  retryLoad() {
    this.loadMapDetail()
  },

  // 返回上一页
  goBack() {
    wx.navigateBack()
  },

  // 工具方法：生成站点选项
  generateSiteOptions(sitesString) {
    console.log('生成站点选项，输入:', sitesString)
    
    if (!sitesString) {
      console.log('站点字符串为空，返回默认选项')
      return [{ key: 'all', name: '全部站点', color: '#999' }]
    }
    
    const allOption = { key: 'all', name: '全部站点', color: '#999' }
    const siteOptions = sitesString.split(',').map(site => ({
      key: site.trim(),
      name: `${site.trim()}点`,
      color: this.getSiteColor(site.trim())
    }))
    
    const result = [allOption, ...siteOptions]
    console.log('生成的站点选项:', result)
    return result
  },

  // 工具方法：生成英雄选项
  generateHeroOptions(popularHeroes) {
    console.log('生成英雄选项，输入:', popularHeroes)
    
    const allOption = { 
      key: 'all', 
      name: '全部英雄', 
      avatar: getDefaultImage('hero') 
    }
    
    if (!popularHeroes || popularHeroes.length === 0) {
      console.log('热门英雄为空，只返回全部选项')
      return [allOption]
    }
    
    const heroOptions = popularHeroes.map(hero => ({
      key: hero.heroId ? hero.heroId.toString() : hero.id ? hero.id.toString() : 'unknown',
      name: hero.heroName || hero.name || '未知英雄',
      avatar: handleImageUrl(hero.avatar, getDefaultImage('hero'))
    }))
    
    const result = [allOption, ...heroOptions]
    console.log('生成的英雄选项:', result)
    return result
  },

  // 工具方法：获取站点颜色
  getSiteColor(site) {
    const colorMap = {
      'A': '#FF6B6B',
      'B': '#4ECDC4', 
      'C': '#45B7D1'
    }
    return colorMap[site] || '#999'
  },

  // 工具方法：获取点位类型颜色
  getPositionTypeColor(type) {
    const colorMap = {
      'smoke': '#9E9E9E',
      'flash': '#FFC107',
      'molly': '#FF5722',
      'wall': '#2196F3',
      'orb': '#9C27B0',
      'trap': '#795548',
      'general': '#607D8B'
    }
    return colorMap[type] || '#999'
  },

  // 工具方法：生成难度星级
  generateStars(difficulty) {
    const stars = []
    for (let i = 1; i <= 5; i++) {
      stars.push({
        filled: i <= difficulty,
        index: i
      })
    }
    return stars
  },

  // 页面分享
  onShareAppMessage() {
    return this.shareMap()
  },

  // 分享到朋友圈
  onShareTimeline() {
    const { mapInfo } = this.data
    return {
      title: `${mapInfo.mapName} - Valorant地图攻略`,
      query: `id=${mapInfo.id}&source=timeline`
    }
  }
})