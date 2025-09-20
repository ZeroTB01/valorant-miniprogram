// pages/search/search.js
const app = getApp()
const { mapAPI, heroAPI, positionAPI } = require('../../utils/api')
const { 
  handleMapList, 
  handleHeroList, 
  handlePositionList,
  handleImageUrl,
  getDefaultImage 
} = require('../../utils/image')

Page({
  data: {
    // 当前步骤：map -> hero -> position
    currentStep: 'map', // map, hero, position
    
    // 选择的筛选条件
    selectedMap: null,
    selectedHero: null,
    selectedSide: null, // attack, defense, null(全部)
    
    // 各级数据
    mapList: [],
    heroList: [],
    positionList: [],
    
    // 加载状态
    loading: {
      map: false,
      hero: false,
      position: false
    },
    
    // 攻防选项
    sideOptions: [
      { key: 'attack', name: '进攻方', icon: '⚔️', color: '#FF4654' },
      { key: 'defense', name: '防守方', icon: '🛡️', color: '#4ECDC4' }
    ],
    
    // 页面状态
    showSkeleton: true,
    error: false,
    errorMessage: '',
    
    // 系统信息
    systemInfo: {}
  },

  onLoad() {
    // 获取系统信息
    this.setData({
      systemInfo: app.getSystemInfo()
    })
    
    // 初始化加载地图列表
    this.loadMapList()
  },

  onShow() {
    // 页面显示时可以刷新数据
    console.log('创建页面显示，当前步骤:', this.data.currentStep)
  },

  // ========== 数据加载方法 ==========

  // 加载地图列表
  async loadMapList() {
    if (this.data.loading.map) return
    
    this.setData({ 
      'loading.map': true,
      showSkeleton: true,
      error: false 
    })
    
    try {
      console.log('🔄 加载地图列表...')
      const res = await mapAPI.getMapList()
      
      if (res.success && res.data) {
        // 处理地图列表图片
        const processedMaps = handleMapList(res.data)
        
        this.setData({
          mapList: processedMaps,
          currentStep: 'map'
        })
        
        console.log('✅ 地图列表加载成功:', processedMaps.length + '个地图')
      } else {
        this.showError(res.message || '加载地图列表失败')
      }
    } catch (error) {
      console.error('❌ 加载地图列表失败:', error)
      this.showError('网络请求失败，请稍后重试')
    } finally {
      this.setData({ 
        'loading.map': false,
        showSkeleton: false 
      })
    }
  },

  // 加载英雄列表
  async loadHeroList() {
    if (this.data.loading.hero) return
    
    this.setData({ 'loading.hero': true })
    
    try {
      console.log('🔄 加载英雄列表...')
      const res = await heroAPI.getHeroList()
      
      if (res.success && res.data) {
        // 处理英雄列表图片
        const processedHeroes = handleHeroList(res.data).map(hero => ({
          ...hero,
          typeLabel: this.getHeroTypeLabel(hero.heroType),
          typeClass: `hero-type-${hero.heroType}`
        }))
        
        this.setData({
          heroList: processedHeroes,
          currentStep: 'hero'
        })
        
        console.log('✅ 英雄列表加载成功:', processedHeroes.length + '个英雄')
      } else {
        this.showError(res.message || '加载英雄列表失败')
      }
    } catch (error) {
      console.error('❌ 加载英雄列表失败:', error)
      this.showError('网络请求失败，请稍后重试')
    } finally {
      this.setData({ 'loading.hero': false })
    }
  },

  // 加载点位列表
  async loadPositionList() {
    if (this.data.loading.position) return
    
    this.setData({ 'loading.position': true })
    
    try {
      const { selectedMap, selectedHero, selectedSide } = this.data
      
      console.log('🔄 加载点位列表...', {
        mapId: selectedMap?.id,
        heroId: selectedHero?.id,
        side: selectedSide
      })
      
      // 构建请求参数
      const params = {
        mapId: selectedMap.id,
        heroId: selectedHero.id
      }
      
      // 如果选择了攻防方，添加到参数中
      if (selectedSide) {
        params.side = selectedSide
      }
      
      const res = await positionAPI.filterPositions(params)
      
      if (res.success && res.data) {
        // 处理点位列表图片
        const processedPositions = handlePositionList(res.data).map(position => ({
          ...position,
          typeColor: this.getPositionTypeColor(position.positionType),
          difficultyStars: this.generateStars(position.difficulty || 1),
          sideLabel: this.getSideLabel(position.side),
          sideColor: this.getSideColor(position.side)
        }))
        
        this.setData({
          positionList: processedPositions,
          currentStep: 'position'
        })
        
        console.log('✅ 点位列表加载成功:', processedPositions.length + '个点位')
      } else {
        // 如果没有数据，显示空列表而不是错误
        this.setData({
          positionList: [],
          currentStep: 'position'
        })
        console.log('⚠️ 暂无符合条件的点位')
      }
    } catch (error) {
      console.error('❌ 加载点位列表失败:', error)
      // 点位加载失败时显示空列表
      this.setData({
        positionList: [],
        currentStep: 'position'
      })
      wx.showToast({
        title: '加载点位失败',
        icon: 'none'
      })
    } finally {
      this.setData({ 'loading.position': false })
    }
  },

  // ========== 选择操作方法 ==========

  // 选择地图
  selectMap(e) {
    const mapIndex = e.currentTarget.dataset.index
    const map = this.data.mapList[mapIndex]
    
    if (!map) return
    
    console.log('📍 选择地图:', map.mapName)
    
    this.setData({
      selectedMap: map,
      selectedHero: null,
      selectedSide: null,
      heroList: [],
      positionList: []
    })
    
    // 触发振动反馈
    wx.vibrateShort({ type: 'light' })
    
    // 加载英雄列表
    this.loadHeroList()
  },

  // 选择英雄
  selectHero(e) {
    const heroIndex = e.currentTarget.dataset.index
    const hero = this.data.heroList[heroIndex]
    
    if (!hero) return
    
    console.log('🦸 选择英雄:', hero.heroName)
    
    this.setData({
      selectedHero: hero,
      selectedSide: null,
      positionList: []
    })
    
    // 触发振动反馈
    wx.vibrateShort({ type: 'light' })
    
    // 加载点位列表
    this.loadPositionList()
  },

  // 选择攻防方
  selectSide(e) {
    const side = e.currentTarget.dataset.side
    
    console.log('⚔️ 选择攻防方:', side)
    
    // 如果点击的是当前选中的攻防方，则取消选择
    const newSide = this.data.selectedSide === side ? null : side
    
    this.setData({
      selectedSide: newSide
    })
    
    // 触发振动反馈
    wx.vibrateShort({ type: 'light' })
    
    // 重新加载点位列表
    this.loadPositionList()
  },

  // ========== 导航操作方法 ==========

  // 返回上一步
  goBack() {
    const { currentStep } = this.data
    
    switch (currentStep) {
      case 'hero':
        // 从英雄选择返回地图选择
        this.setData({
          currentStep: 'map',
          selectedMap: null,
          selectedHero: null,
          selectedSide: null,
          heroList: [],
          positionList: []
        })
        break
        
      case 'position':
        // 从点位列表返回英雄选择
        this.setData({
          currentStep: 'hero',
          selectedHero: null,
          selectedSide: null,
          positionList: []
        })
        break
        
      default:
        // 从地图选择退出页面
        wx.navigateBack()
        break
    }
    
    // 触发振动反馈
    wx.vibrateShort({ type: 'light' })
  },

  // 重置筛选
  resetFilter() {
    this.setData({
      currentStep: 'map',
      selectedMap: null,
      selectedHero: null,
      selectedSide: null,
      heroList: [],
      positionList: []
    })
    
    // 触发振动反馈
    wx.vibrateShort({ type: 'medium' })
    
    console.log('🔄 重置筛选条件')
  },

  // ========== 页面跳转方法 ==========

  // 跳转到点位详情
  goToPositionDetail(e) {
    const positionIndex = e.currentTarget.dataset.index
    const position = this.data.positionList[positionIndex]
    
    if (!position) return
    
    console.log('📍 查看点位详情:', position.positionName)
    
    // 添加到最近查看
    this.addToRecentViews(position)
    
    // 跳转到点位详情页
    wx.navigateTo({
      url: `/pages/position/detail/detail?id=${position.id}`
    })
  },

  // ========== 工具方法 ==========

  // 显示错误信息
  showError(message) {
    this.setData({
      error: true,
      errorMessage: message
    })
  },

  // 隐藏错误信息
  hideError() {
    this.setData({
      error: false,
      errorMessage: ''
    })
  },

  // 添加到最近查看
  addToRecentViews(position) {
    try {
      let recentViews = wx.getStorageSync('recentViews') || []
      
      const newView = {
        type: 'position',
        id: position.id,
        name: position.positionName,
        image: position.setupImage,
        time: Date.now()
      }
      
      // 移除已存在的相同记录
      recentViews = recentViews.filter(item => 
        !(item.type === 'position' && item.id === position.id)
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

  // 获取英雄类型标签
  getHeroTypeLabel(type) {
    const typeMap = {
      'duelist': '决斗者',
      'sentinel': '哨卫',
      'controller': '控场者',
      'initiator': '先锋'
    }
    return typeMap[type] || type
  },

  // 获取点位类型颜色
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

  // 获取攻防方标签
  getSideLabel(side) {
    const sideMap = {
      'attack': '进攻',
      'defense': '防守',
      'both': '通用'
    }
    return sideMap[side] || side
  },

  // 获取攻防方颜色
  getSideColor(side) {
    const colorMap = {
      'attack': '#FF4654',
      'defense': '#4ECDC4',
      'both': '#FFA07A'
    }
    return colorMap[side] || '#999'
  },

  // 生成难度星级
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

  // ========== 页面生命周期 ==========

  // 下拉刷新
  async onPullDownRefresh() {
    console.log('🔄 下拉刷新')
    
    const { currentStep } = this.data
    
    try {
      switch (currentStep) {
        case 'map':
          await this.loadMapList()
          break
        case 'hero':
          await this.loadHeroList()
          break
        case 'position':
          await this.loadPositionList()
          break
      }
    } finally {
      wx.stopPullDownRefresh()
    }
  },

  // 页面分享
  onShareAppMessage() {
    const { selectedMap, selectedHero } = this.data
    
    let title = 'Valorant 点位创建工具'
    let path = '/pages/create/create'
    
    if (selectedMap && selectedHero) {
      title = `${selectedMap.mapName} - ${selectedHero.heroName} 点位攻略`
    } else if (selectedMap) {
      title = `${selectedMap.mapName} 地图攻略`
    }
    
    return {
      title,
      path,
      imageUrl: selectedMap?.minimap || '/assets/images/share-cover.png'
    }
  },

  // 分享到朋友圈
  onShareTimeline() {
    return {
      title: 'Valorant 点位创建工具 - 三级筛选找点位',
      query: 'source=timeline'
    }
  }
})