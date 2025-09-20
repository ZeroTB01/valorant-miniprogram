// pages/hero/detail/detail.js
const app = getApp()
const { heroAPI } = require('../../../utils/api')
const { 
  handleHeroAvatar, 
  handleSkillList, 
  handleImageUrl,
  getDefaultImage 
} = require('../../../utils/image')

Page({
  data: {
    heroId: null,
    heroInfo: null,
    skills: [],
    currentSkill: null,
    loading: true,
    loadingVideo: false,
    
    // 系统信息
    systemInfo: {},
    
    // 视频播放状态
    videoContext: null,
    
    // 错误状态
    error: false,
    errorMessage: ''
  },

  onLoad(options) {
    // 获取系统信息
    this.setData({
      systemInfo: app.getSystemInfo()
    })
    
    // 获取英雄ID
    const heroId = options.id
    if (!heroId) {
      this.showError('英雄ID参数缺失')
      return
    }
    
    this.setData({ heroId })
    
    // 加载英雄详情
    this.loadHeroDetail()
  },

  onReady() {
    // 创建视频上下文
    this.data.videoContext = wx.createVideoContext('heroVideo')
  },

  // 加载英雄详情
  async loadHeroDetail() {
    this.setData({ loading: true, error: false })
    
    try {
      // 调用API获取英雄详情
      const res = await heroAPI.getHeroDetail(this.data.heroId)
      
      console.log('英雄详情API返回:', res)
      
      if (res.success && res.data) {
        const { hero, skills } = res.data
        
        // 处理英雄信息（使用图片处理工具）
        const processedHero = handleHeroAvatar(hero)
        const heroInfo = {
          ...processedHero,
          typeLabel: this.getHeroTypeLabel(hero.heroType),
          typeClass: `hero-type-${hero.heroType}`,
          difficultyStars: this.generateStars(hero.difficulty || 3)
        }
        
        // 处理技能信息（使用图片处理工具）
        const processedSkills = handleSkillList(skills).map(skill => ({
          ...skill,
          iconClass: this.getSkillIcon(skill.skillKey),
          hotkey: this.getSkillHotkey(skill.skillKey),
          // 确保技能图标和视频地址正确处理
          skillIcon: handleImageUrl(skill.icon || skill.skillIcon, getDefaultImage('skill')),
          videoUrl: skill.videoUrl ? handleImageUrl(skill.videoUrl) : null,
          videoPoster: skill.videoPoster ? handleImageUrl(skill.videoPoster) : null
        }))
        
        this.setData({
          heroInfo,
          skills: processedSkills,
          currentSkill: processedSkills[0] || null // 默认选中第一个技能
        })
        
        // 更新页面标题
        wx.setNavigationBarTitle({
          title: heroInfo.heroName || '英雄详情'
        })
        
        // 添加到最近查看
        this.addToRecentViews(heroInfo)
        
      } else {
        this.showError(res.message || '获取英雄详情失败')
      }
    } catch (error) {
      console.error('加载英雄详情失败:', error)
      this.showError('网络请求失败，请稍后重试')
    } finally {
      this.setData({ loading: false })
    }
  },

  // 切换技能
  switchSkill(e) {
    const skillIndex = e.currentTarget.dataset.index
    const skill = this.data.skills[skillIndex]
    
    if (!skill || skill.id === this.data.currentSkill?.id) return
    
    this.setData({ 
      currentSkill: skill,
      loadingVideo: true 
    })
    
    // 触发振动反馈
    wx.vibrateShort({ type: 'light' })
    
    // 模拟视频加载延迟
    setTimeout(() => {
      this.setData({ loadingVideo: false })
    }, 800)
  },

  // 视频加载完成
  onVideoLoad() {
    this.setData({ loadingVideo: false })
  },

  // 视频加载错误
  onVideoError(e) {
    console.error('视频加载失败:', e)
    wx.showToast({
      title: '视频加载失败',
      icon: 'none'
    })
    this.setData({ loadingVideo: false })
  },

  // 播放视频
  playVideo() {
    if (this.data.videoContext) {
      this.data.videoContext.play()
    }
  },

  // 暂停视频
  pauseVideo() {
    if (this.data.videoContext) {
      this.data.videoContext.pause()
    }
  },

  // 添加到收藏
  addToFavorites() {
    // TODO: 实现收藏功能
    wx.showToast({
      title: '收藏成功',
      icon: 'success'
    })
  },

  // 分享功能
  shareHero() {
    const { heroInfo } = this.data
    return {
      title: `${heroInfo.heroName} - ${heroInfo.typeLabel}`,
      path: `/pages/hero/detail/detail?id=${heroInfo.id}`,
      imageUrl: heroInfo.avatar
    }
  },

  // 添加到最近查看
  addToRecentViews(heroInfo) {
    try {
      let recentViews = wx.getStorageSync('recentViews') || []
      
      const newView = {
        type: 'hero',
        id: heroInfo.id,
        name: heroInfo.heroName,
        image: heroInfo.avatar,
        time: Date.now()
      }
      
      // 移除已存在的相同记录
      recentViews = recentViews.filter(item => 
        !(item.type === 'hero' && item.id === heroInfo.id)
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
    this.loadHeroDetail()
  },

  // 返回上一页
  goBack() {
    wx.navigateBack()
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

  // 工具方法：获取技能图标样式
  getSkillIcon(skillKey) {
    const iconMap = {
      'c_skill': 'skill-c',
      'q_skill': 'skill-q', 
      'e_skill': 'skill-e',
      'x_ultimate': 'skill-x'
    }
    return iconMap[skillKey] || 'skill-default'
  },

  // 工具方法：获取技能快捷键
  getSkillHotkey(skillKey) {
    const hotkeyMap = {
      'c_skill': 'C',
      'q_skill': 'Q',
      'e_skill': 'E', 
      'x_ultimate': 'X'
    }
    return hotkeyMap[skillKey] || '?'
  },

  // 页面分享
  onShareAppMessage() {
    return this.shareHero()
  },

  // 分享到朋友圈
  onShareTimeline() {
    const { heroInfo } = this.data
    return {
      title: `${heroInfo.heroName} - Valorant英雄详情`,
      query: `id=${heroInfo.id}&source=timeline`
    }
  }
})