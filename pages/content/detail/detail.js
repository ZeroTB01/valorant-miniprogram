// pages/content/detail/detail.js
const app = getApp()
const { contentAPI, favoriteAPI, historyAPI } = require('../../../utils/api')
const { 
  handleContentImages, 
  handleImageUrl,
  getDefaultImage 
} = require('../../../utils/image')

Page({
  data: {
    contentId: null,
    contentInfo: null,
    author: null,
    relatedData: null,
    tags: [],
    relatedContents: [],
    
    // 视频播放相关
    videoContext: null,
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    playProgress: 0,
    isFullscreen: false,
    playbackRate: 1, // 播放速度
    
    // 用户交互状态
    isFavorited: false,
    isLiked: false,
    showComments: false,
    
    // 播放速度选项
    speedOptions: [0.5, 0.75, 1, 1.25, 1.5, 2],
    
    // 加载状态
    loading: true,
    loadingRelated: false,
    
    // 页面状态
    error: false,
    errorMessage: '',
    
    // 系统信息
    systemInfo: {}
  },

  onLoad(options) {
    // 获取系统信息
    this.setData({
      systemInfo: app.getSystemInfo()
    })
    
    // 获取内容ID
    const contentId = options.id
    if (!contentId) {
      this.showError('内容ID参数缺失')
      return
    }
    
    this.setData({ contentId })
    
    // 加载内容详情
    this.loadContentDetail()
  },

  onReady() {
    // 创建视频上下文
    this.data.videoContext = wx.createVideoContext('contentVideo')
  },

  onShow() {
    // 页面显示时恢复播放状态
    if (this.data.isPlaying && this.data.videoContext) {
      this.data.videoContext.play()
    }
  },

  onHide() {
    // 页面隐藏时暂停播放
    if (this.data.isPlaying && this.data.videoContext) {
      this.data.videoContext.pause()
    }
    
    // 记录播放进度
    this.recordViewHistory()
  },

  onUnload() {
    // 页面卸载时记录观看历史
    this.recordViewHistory()
  },

  // 加载内容详情
  async loadContentDetail() {
    this.setData({ loading: true, error: false })
    
    try {
      console.log('🔄 加载内容详情...', this.data.contentId)
      
      const res = await contentAPI.getContentDetail(this.data.contentId)
      
      console.log('内容详情API返回:', res)
      
      if (res.success && res.data) {
        const { content, author, relatedData, tags, relatedContents } = res.data
        
        // 处理内容信息
        const processedContent = handleContentImages(content)
        
        // 处理作者头像
        const processedAuthor = author ? {
          ...author,
          avatar: handleImageUrl(author.avatar, getDefaultImage('avatar'))
        } : null
        
        // 处理相关内容图片
        const processedRelated = relatedContents ? relatedContents.map(item => ({
          ...item,
          coverImage: handleImageUrl(item.coverImage, getDefaultImage('content'))
        })) : []
        
        this.setData({
          contentInfo: processedContent,
          author: processedAuthor,
          relatedData: relatedData || {},
          tags: tags || [],
          relatedContents: processedRelated
        })
        
        // 更新页面标题
        wx.setNavigationBarTitle({
          title: processedContent.title || '视频详情'
        })
        
        // 检查收藏和点赞状态
        this.checkUserInteractions()
        
        // 加载推荐内容
        this.loadRecommendedContents()
        
        // 添加到最近查看
        this.addToRecentViews(processedContent)
        
      } else {
        this.showError(res.message || '获取内容详情失败')
      }
    } catch (error) {
      console.error('❌ 加载内容详情失败:', error)
      this.showError('网络请求失败，请稍后重试')
    } finally {
      this.setData({ loading: false })
    }
  },

  // 检查用户交互状态
  async checkUserInteractions() {
    const userInfo = app.globalData.userInfo
    if (!userInfo || userInfo.isGuest) {
      console.log('游客用户，跳过交互状态检查')
      return
    }
    
    try {
      // 检查收藏状态
      const favoriteRes = await favoriteAPI.checkFavorite({
        targetType: 'content',
        targetId: this.data.contentId
      })
      
      if (favoriteRes.success) {
        this.setData({ isFavorited: favoriteRes.data })
      }
      
      // TODO: 检查点赞状态（如果有对应API）
      
    } catch (error) {
      console.error('检查用户交互状态失败:', error)
    }
  },

  // 加载推荐内容
  async loadRecommendedContents() {
    if (this.data.relatedContents.length > 0) {
      console.log('已有相关内容，跳过推荐加载')
      return
    }
    
    this.setData({ loadingRelated: true })
    
    try {
      const { contentInfo, relatedData } = this.data
      
      const params = {
        contentId: contentInfo.id,
        limit: 5
      }
      
      // 添加英雄和地图参数用于推荐
      if (relatedData.hero) {
        params.heroId = relatedData.hero.id
      }
      if (relatedData.map) {
        params.mapId = relatedData.map.id
      }
      
      const res = await contentAPI.getRecommendedContents(params)
      
      if (res.success && res.data) {
        const processedRecommended = res.data.map(item => ({
          ...item,
          coverImage: handleImageUrl(item.coverImage, getDefaultImage('content'))
        }))
        
        this.setData({
          relatedContents: processedRecommended
        })
        
        console.log('✅ 推荐内容加载成功:', processedRecommended.length + '个推荐')
      }
    } catch (error) {
      console.error('加载推荐内容失败:', error)
    } finally {
      this.setData({ loadingRelated: false })
    }
  },

  // ========== 视频播放控制 ==========

  // 视频播放事件
  onVideoPlay() {
    console.log('🎬 视频开始播放')
    this.setData({ isPlaying: true })
  },

  // 视频暂停事件
  onVideoPause() {
    console.log('⏸️ 视频暂停')
    this.setData({ isPlaying: false })
  },

  // 视频播放进度更新
  onVideoTimeUpdate(e) {
    const { currentTime, duration } = e.detail
    const progress = duration > 0 ? (currentTime / duration) * 100 : 0
    
    this.setData({
      currentTime,
      duration,
      playProgress: progress
    })
  },

  // 视频播放结束
  onVideoEnded() {
    console.log('✅ 视频播放结束')
    this.setData({ 
      isPlaying: false,
      playProgress: 100 
    })
    
    // 记录完整观看
    this.recordViewHistory()
  },

  // 视频加载完成
  onVideoLoadedData() {
    console.log('📹 视频加载完成')
  },

  // 视频加载失败
  onVideoError(e) {
    console.error('❌ 视频加载失败:', e)
    wx.showToast({
      title: '视频加载失败',
      icon: 'none'
    })
  },

  // 进入/退出全屏
  onVideoFullscreenChange(e) {
    this.setData({ 
      isFullscreen: e.detail.fullScreen 
    })
    console.log('全屏状态:', e.detail.fullScreen)
  },

  // 切换播放速度
  changePlaybackRate() {
    const { speedOptions, playbackRate } = this.data
    const currentIndex = speedOptions.indexOf(playbackRate)
    const nextIndex = (currentIndex + 1) % speedOptions.length
    const newRate = speedOptions[nextIndex]
    
    if (this.data.videoContext) {
      this.data.videoContext.playbackRate(newRate)
    }
    
    this.setData({ playbackRate: newRate })
    
    wx.showToast({
      title: `${newRate}x 倍速`,
      icon: 'none',
      duration: 1000
    })
  },

  // ========== 用户交互操作 ==========

  // 切换收藏
  async toggleFavorite() {
    const userInfo = app.globalData.userInfo
    if (!userInfo || userInfo.isGuest) {
      wx.showModal({
        title: '提示',
        content: '请先登录后再收藏',
        showCancel: false
      })
      return
    }
    
    try {
      const { isFavorited, contentId } = this.data
      
      if (isFavorited) {
        // 取消收藏
        const res = await favoriteAPI.removeFavorite({
          targetType: 'content',
          targetId: contentId
        })
        
        if (res.success) {
          this.setData({ isFavorited: false })
          wx.showToast({
            title: '已取消收藏',
            icon: 'success'
          })
        }
      } else {
        // 添加收藏
        const res = await favoriteAPI.addFavorite({
          targetType: 'content',
          targetId: contentId,
          folderName: '默认收藏夹'
        })
        
        if (res.success) {
          this.setData({ isFavorited: true })
          wx.showToast({
            title: '收藏成功',
            icon: 'success'
          })
        }
      }
    } catch (error) {
      console.error('收藏操作失败:', error)
      wx.showToast({
        title: '操作失败，请稍后重试',
        icon: 'none'
      })
    }
  },

  // 点赞操作
  toggleLike() {
    // TODO: 实现点赞功能
    const newLikeStatus = !this.data.isLiked
    this.setData({ isLiked: newLikeStatus })
    
    wx.showToast({
      title: newLikeStatus ? '已点赞' : '已取消点赞',
      icon: 'success'
    })
  },

  // 分享内容
  shareContent() {
    const { contentInfo } = this.data
    return {
      title: contentInfo.title,
      path: `/pages/content/detail/detail?id=${contentInfo.id}`,
      imageUrl: contentInfo.coverImage
    }
  },

  // ========== 导航操作 ==========

  // 查看相关内容
  viewRelatedContent(e) {
    const contentId = e.currentTarget.dataset.id
    
    wx.navigateTo({
      url: `/pages/content/detail/detail?id=${contentId}`
    })
  },

  // 查看作者
  viewAuthor() {
    if (!this.data.author) return
    
    // TODO: 跳转到作者页面
    wx.showToast({
      title: '作者页面开发中',
      icon: 'none'
    })
  },

  // 查看英雄详情
  viewHeroDetail() {
    const heroId = this.data.relatedData?.hero?.id
    if (!heroId) return
    
    wx.navigateTo({
      url: `/pages/hero/detail/detail?id=${heroId}`
    })
  },

  // 查看地图详情
  viewMapDetail() {
    const mapId = this.data.relatedData?.map?.id
    if (!mapId) return
    
    wx.navigateTo({
      url: `/pages/map/detail/detail?id=${mapId}`
    })
  },

  // ========== 工具方法 ==========

  // 记录观看历史
  async recordViewHistory() {
    const userInfo = app.globalData.userInfo
    if (!userInfo || userInfo.isGuest) {
      return
    }
    
    const { contentId, currentTime, duration } = this.data
    
    try {
      await historyAPI.recordHistory({
        targetType: 'content',
        targetId: contentId,
        duration: Math.floor(currentTime),
        progress: duration > 0 ? Math.floor((currentTime / duration) * 100) : 0
      })
      
      console.log('📝 观看历史记录成功')
    } catch (error) {
      console.error('记录观看历史失败:', error)
    }
  },

  // 添加到最近查看
  addToRecentViews(contentInfo) {
    try {
      let recentViews = wx.getStorageSync('recentViews') || []
      
      const newView = {
        type: 'content',
        id: contentInfo.id,
        name: contentInfo.title,
        image: contentInfo.coverImage,
        time: Date.now()
      }
      
      // 移除已存在的相同记录
      recentViews = recentViews.filter(item => 
        !(item.type === 'content' && item.id === contentInfo.id)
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
    this.loadContentDetail()
  },

  // 返回上一页
  goBack() {
    wx.navigateBack()
  },

  // 格式化时间
  formatTime(seconds) {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  },

  // 格式化数字
  formatNumber(num) {
    if (num >= 10000) {
      return (num / 10000).toFixed(1) + 'w'
    } else if (num >= 1000) {
      return (num / 1000).toFixed(1) + 'k'
    }
    return num.toString()
  },

  // ========== 页面生命周期 ==========

  // 页面分享
  onShareAppMessage() {
    return this.shareContent()
  },

  // 分享到朋友圈
  onShareTimeline() {
    const { contentInfo } = this.data
    return {
      title: `${contentInfo.title} - Valorant攻略视频`,
      query: `id=${contentInfo.id}&source=timeline`
    }
  }
})