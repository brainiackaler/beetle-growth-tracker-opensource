/**
 * 成长曲线图表组件
 * 使用 Canvas 2D API 手绘折线图
 */

const COLORS = {
  weight:      { line: '#5dbd8a', fill: 'rgba(93,189,138,0.15)', dot: '#8fe0b0' },
  length:      { line: '#64c8ff', fill: 'rgba(100,200,255,0.15)', dot: '#a0dcff' },
  temperature: { line: '#ffb060', fill: 'rgba(255,176,96,0.15)',  dot: '#ffd0a0' },
  humidity:    { line: '#c896ff', fill: 'rgba(200,150,255,0.15)', dot: '#dcbfff' }
}

const UNITS = {
  weight: 'g',
  length: 'mm',
  temperature: '℃',
  humidity: '%'
}

Component({
  properties: {
    records: {
      type: Array,
      value: [],
      observer: 'onRecordsChange'
    },
    i18n: {
      type: Object,
      value: {}
    }
  },

  data: {
    activeTab: 'weight',
    noData: false
  },

  lifetimes: {
    ready() {
      this._canvasReady = false
      this._light = wx.getAppBaseInfo?.().theme === 'light'
      this._onTheme = ({ theme }) => {
        this._light = theme === 'light'
        this.draw()
      }
      wx.onThemeChange?.(this._onTheme)
      this.initCanvas()
    },
    detached() {
      this._request = null
      this._canvasReady = false
      if (this._onTheme) wx.offThemeChange?.(this._onTheme)
      this._ctx = null
    }
  },

  pageLifetimes: {
    resize() {
      this.initCanvas()
    }
  },

  methods: {
    switchTab(e) {
      const tab = e.currentTarget.dataset.tab
      this.setData({ activeTab: tab })
      this.draw()
    },

    onRecordsChange() {
      if (this._canvasReady) {
        this.draw()
      }
    },

    initCanvas() {
      const request = {}
      this._request = request
      const query = this.createSelectorQuery()
      query.select('#growthCanvas')
        .fields({ node: true, size: true })
        .exec(res => {
          if (this._request !== request || !res?.[0]?.node || !res[0].width || !res[0].height) return
          const canvas = res[0].node
          const ctx = canvas.getContext('2d')
          const dpr = wx.getWindowInfo().pixelRatio || 2
          canvas.width = res[0].width * dpr
          canvas.height = res[0].height * dpr
          ctx.scale(dpr, dpr)
          this._canvas = canvas
          this._ctx = ctx
          this._width = res[0].width
          this._height = res[0].height
          this._canvasReady = true
          this.draw()
        })
    },

    draw() {
      if (!this._ctx) return
      const ctx = this._ctx
      const w = this._width
      const h = this._height
      const records = this.data.records || []
      const key = this.data.activeTab
      const accent = { weight: '#11643d', length: '#135b90', temperature: '#ae5000', humidity: '#653790' }[key]
      const color = this._light ? { ...COLORS[key], line: accent, dot: accent } : COLORS[key]
      const labelColor = this._light ? '#365343' : '#d0e1d6'
      const unit = UNITS[key]

      // 清空画布
      ctx.clearRect(0, 0, w, h)

      // 提取有效数据点（按日期升序）
      const points = records
        .filter(r => r && typeof r.recordDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.recordDate)
          && Number.isFinite(Date.parse(r.recordDate)) && new Date(r.recordDate).toISOString().slice(0, 10) === r.recordDate
          && r[key] != null && String(r[key]).trim() !== '')
        .map(r => ({ date: r.recordDate, value: Number(r[key]) }))
        .filter(p => Number.isFinite(p.value) && (key === 'temperature' || (key === 'humidity' ? p.value >= 0 && p.value <= 100 : p.value > 0)))
        .sort((a, b) => a.date.localeCompare(b.date))

      if (points.length < 2) {
        this.setData({ noData: true })
        return
      }
      this.setData({ noData: false })

      // 边距
      const padLeft = 60
      const padRight = 24
      const padTop = 30
      const padBottom = 40
      const chartW = w - padLeft - padRight
      const chartH = h - padTop - padBottom

      // 计算数据范围
      const values = points.map(p => p.value)
      let minVal = Math.min(...values)
      let maxVal = Math.max(...values)
      if (minVal === maxVal) {
        minVal = minVal - 1
        maxVal = maxVal + 1
      }
      const valRange = maxVal - minVal
      const padding = valRange * 0.15
      minVal -= padding
      maxVal += padding

      // --- 绘制网格线 ---
      const gridLines = 4
      ctx.strokeStyle = this._light ? '#cbdcd0' : '#52695a'
      ctx.lineWidth = 0.5
      ctx.font = '12px -apple-system, sans-serif'
      ctx.fillStyle = labelColor
      ctx.textAlign = 'right'
      ctx.textBaseline = 'middle'

      for (let i = 0; i <= gridLines; i++) {
        const y = padTop + (chartH / gridLines) * i
        const val = maxVal - ((maxVal - minVal) / gridLines) * i

        ctx.beginPath()
        ctx.moveTo(padLeft, y)
        ctx.lineTo(w - padRight, y)
        ctx.stroke()

        ctx.fillText(val.toFixed(1), padLeft - 8, y)
      }

      // --- 计算点位 ---
      const coords = points.map((p, i) => ({
        x: padLeft + (chartW / (points.length - 1)) * i,
        y: padTop + chartH - ((p.value - minVal) / (maxVal - minVal)) * chartH,
        date: p.date,
        value: p.value
      }))

      // --- 绘制填充区域 ---
      ctx.beginPath()
      ctx.moveTo(coords[0].x, padTop + chartH)
      coords.forEach(c => ctx.lineTo(c.x, c.y))
      ctx.lineTo(coords[coords.length - 1].x, padTop + chartH)
      ctx.closePath()

      const gradient = ctx.createLinearGradient(0, padTop, 0, padTop + chartH)
      gradient.addColorStop(0, color.fill)
      gradient.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = gradient
      ctx.fill()

      // --- 绘制折线 ---
      ctx.beginPath()
      ctx.strokeStyle = color.line
      ctx.lineWidth = 2
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      coords.forEach((c, i) => {
        if (i === 0) ctx.moveTo(c.x, c.y)
        else ctx.lineTo(c.x, c.y)
      })
      ctx.stroke()

      // --- 绘制数据点 ---
      coords.forEach(c => {
        // 外圈光晕
        ctx.beginPath()
        ctx.arc(c.x, c.y, 5, 0, Math.PI * 2)
        ctx.fillStyle = color.fill
        ctx.fill()

        // 实心点
        ctx.beginPath()
        ctx.arc(c.x, c.y, 3, 0, Math.PI * 2)
        ctx.fillStyle = color.dot
        ctx.fill()
      })

      // --- 绘制 X 轴日期标签 ---
      ctx.fillStyle = labelColor
      ctx.font = '12px -apple-system, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'top'

      // 优先保留首尾日期，跨年时留足年份宽度。
      const last = coords[coords.length - 1]
      const multiYear = coords[0].date.slice(0, 4) !== last.date.slice(0, 4)
      const gap = multiYear ? 82 : 48
      let previous = -Infinity
      let previousDate
      coords.forEach((c, i) => {
        if (c.date === previousDate || c.x - previous < gap) return
        if (i > 0 && c !== last && (c.date === last.date || last.x - c.x < gap)) return
        ctx.textAlign = multiYear && c === last ? 'right' : 'center'
        const x = multiYear && c === last ? w - 4 : c.x
        ctx.fillText(multiYear ? c.date : c.date.slice(5), x, padTop + chartH + 10)
        previous = c.x
        previousDate = c.date
      })

      // --- 单位标签 ---
      ctx.fillStyle = labelColor
      ctx.font = '12px -apple-system, sans-serif'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'bottom'
      ctx.fillText(unit, padLeft, padTop - 6)
    }
  }
})
