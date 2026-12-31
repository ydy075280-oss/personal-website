import { useEffect, useRef, useState } from 'react'
import { fetchWorks, subscribeWorksUpdate, getWorkCover } from '../lib/works'
import WorkModal from './WorkModal'

const GAP_CODE_LINES = [
  { text: '// works-stage.jsx', dim: true },
  { text: 'track.x = -scrollX', dim: false },
  { text: 'card.y = rise(scrollX, 2 / 3)', dim: false },
  { text: 'gap.squeeze({ width: "0.24em" })', dim: false },
]

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v))
}

function padIndex(n) {
  return String(n).padStart(2, '0')
}

export default function Works() {
  const [works, setWorks] = useState([])
  const [selected, setSelected] = useState(null)
  const [activeIndex, setActiveIndex] = useState(1)
  const [isDesktopMotion, setIsDesktopMotion] = useState(true)

  const sectionRef = useRef(null)
  const stageRef = useRef(null)
  const trackRef = useRef(null)
  const canvasRef = useRef(null)
  const cardRefs = useRef([])
  const cellRefs = useRef([])
  const progressBarRef = useRef(null)
  const gapWinRef = useRef(null)
  const gapCardRef = useRef(null)
  const activeIdxRef = useRef(1)

  const motionRef = useRef({
    vw: 1440,
    vh: 900,
    maxX: 0,
    squeezeScroll: 0,
    totalScroll: 0,
    riseDistance: 680,
    gapBaseWidth: 260,
    currentScroll: 0,
    targetScroll: 0,
    visible: false,
    cellLefts: [],
    rafId: null,
    time: 0,
  })

  // 读取作品配置；后台改动后会自动重新拉取
  useEffect(() => {
    let alive = true
    const load = async () => {
      try {
        const list = await fetchWorks()
        if (alive) setWorks(list)
      } catch {
        if (alive) setWorks([])
      }
    }
    load()
    return subscribeWorksUpdate(load)
  }, [])

  // 检测桌面端与「减少动态效果」偏好
  useEffect(() => {
    if (typeof window === 'undefined') return
    const mqDesktop = window.matchMedia('(min-width: 901px)')
    const mqMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setIsDesktopMotion(mqDesktop.matches && !mqMotion.matches)
    update()
    mqDesktop.addEventListener('change', update)
    mqMotion.addEventListener('change', update)
    return () => {
      mqDesktop.removeEventListener('change', update)
      mqMotion.removeEventListener('change', update)
    }
  }, [])

  // 主滚动驱动 + 视口画布光影与跟随珠光球
  useEffect(() => {
    const section = sectionRef.current
    const stage = stageRef.current
    const track = trackRef.current
    const canvas = canvasRef.current
    if (!section || !stage || !track || works.length === 0) return

    // 移动端或减少动态效果：清除内联样式，回退为纵向排版
    if (!isDesktopMotion) {
      section.style.height = ''
      track.style.transform = ''
      cardRefs.current.forEach((el) => {
        if (el) el.style.transform = ''
      })
      if (gapWinRef.current) {
        gapWinRef.current.style.width = ''
        gapWinRef.current.style.opacity = ''
      }
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = ''
      }
      return
    }

    const m = motionRef.current
    const ctx = canvas ? canvas.getContext('2d') : null

    const resizeCanvas = () => {
      if (!canvas || !stage) return
      const rect = stage.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, Math.floor(rect.width * dpr))
      canvas.height = Math.max(1, Math.floor(rect.height * dpr))
      canvas.style.width = `${rect.width}px`
      canvas.style.height = `${rect.height}px`
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const measure = () => {
      const vw = stage.clientWidth || window.innerWidth
      const vh = stage.clientHeight || window.innerHeight
      m.vw = vw
      m.vh = vh
      m.riseDistance = Math.round(clamp(vh * 0.78, 420, 760))

      // 测量卡片自然宽度，确保结尾挤压动画不跳变
      if (gapCardRef.current) {
        m.gapBaseWidth = Math.max(180, gapCardRef.current.offsetWidth)
      }

      // 测量每个作品单元在横向轨道内的起点
      m.cellLefts = works.map((_, i) => {
        const cell = cellRefs.current[i]
        return cell ? cell.offsetLeft : 0
      })

      const trackWidth = track.scrollWidth
      m.maxX = Math.max(0, trackWidth - vw)
      m.squeezeScroll = Math.round(clamp(vw * 0.42, 320, 640))
      m.totalScroll = m.maxX + m.squeezeScroll

      section.style.height = `${vh + m.totalScroll}px`
      resizeCanvas()

      // 立即同步目标滚动量
      const rect = section.getBoundingClientRect()
      m.targetScroll = clamp(-rect.top, 0, m.totalScroll)
      m.currentScroll = m.targetScroll
      applyTransforms(m.currentScroll)
    }

    const applyTransforms = (scrollProgressPx) => {
      const x = clamp(scrollProgressPx, 0, m.maxX)
      track.style.transform = `translate3d(${-x}px, 0, 0)`

      // 卡片对角错落上浮：第 0 张与标题并排落位；后续卡片随进入视口按 2/3 斜率上浮
      const riseTravel = m.riseDistance * 1.5
      let nearestIdx = 1
      let bestDist = Infinity
      const viewportCenter = x + m.vw * 0.56

      for (let i = 0; i < works.length; i++) {
        const card = cardRefs.current[i]
        const cellLeft = m.cellLefts[i] ?? 0
        const cellWidth = cellRefs.current[i]?.offsetWidth || m.vw * 0.5

        if (card) {
          if (i === 0) {
            card.style.transform = 'translate3d(0, 0, 0)'
          } else {
            const startX = cellLeft - m.vw
            const p = clamp((x - startX) / riseTravel, 0, 1)
            const y = (1 - p) * m.riseDistance
            card.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`
          }
        }

        const cellCenter = cellLeft + cellWidth * 0.5
        const d = Math.abs(cellCenter - viewportCenter)
        if (d < bestDist) {
          bestDist = d
          nearestIdx = i + 1
        }
      }

      if (nearestIdx !== activeIdxRef.current) {
        activeIdxRef.current = nearestIdx
        setActiveIndex(nearestIdx)
      }

      // 顶部/底部细线进度条
      if (progressBarRef.current && m.totalScroll > 0) {
        const ratio = clamp(scrollProgressPx / m.totalScroll, 0, 1)
        progressBarRef.current.style.transform = `scaleX(${ratio.toFixed(4)})`
      }

      // 结尾过门挤压动画：代码窗口随最终滚动收拢至 0.24em 间距
      if (gapWinRef.current && gapCardRef.current) {
        const squeezeP =
          m.squeezeScroll > 0
            ? clamp((scrollProgressPx - m.maxX) / (m.squeezeScroll * 0.85), 0, 1)
            : 0
        const eased = squeezeP * squeezeP * (3 - 2 * squeezeP)
        const targetWidth = m.gapBaseWidth * (1 - eased) + 8 * eased
        gapWinRef.current.style.width = `${targetWidth.toFixed(1)}px`
        gapWinRef.current.style.opacity = `${(1 - eased * 0.98).toFixed(3)}`
        gapCardRef.current.style.transform = `scale(${(1 - eased * 0.06).toFixed(3)})`
      }
    }

    const drawCanvas = (scrollRatio) => {
      if (!ctx || !canvas) return
      const w = m.vw
      const h = m.vh
      const t = m.time

      ctx.clearRect(0, 0, w, h)

      // 柔缓移动的暖暗流光层（呼应参考站的沙影波纹，适配深色编辑底）
      const blobs = [
        {
          x: w * (0.22 + 0.14 * Math.sin(t * 0.28 + scrollRatio * 2.2)),
          y: h * (0.28 + 0.12 * Math.cos(t * 0.22)),
          r: Math.max(w, h) * 0.44,
          color: 'rgba(226, 117, 79, 0.055)',
        },
        {
          x: w * (0.76 + 0.12 * Math.cos(t * 0.24 - scrollRatio * 2.8)),
          y: h * (0.68 + 0.14 * Math.sin(t * 0.19 + scrollRatio * 1.4)),
          r: Math.max(w, h) * 0.48,
          color: 'rgba(200, 178, 148, 0.048)',
        },
        {
          x: w * (0.48 + 0.2 * Math.sin(t * 0.15 + scrollRatio * 4.0)),
          y: h * (0.5 + 0.1 * Math.cos(t * 0.27)),
          r: Math.max(w, h) * 0.36,
          color: 'rgba(236, 232, 226, 0.025)',
        },
      ]

      for (const b of blobs) {
        const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r)
        g.addColorStop(0, b.color)
        g.addColorStop(1, 'rgba(11, 10, 9, 0)')
        ctx.fillStyle = g
        ctx.fillRect(0, 0, w, h)
      }

      // 细微漂移的斜向流光线
      ctx.save()
      ctx.strokeStyle = 'rgba(236, 232, 226, 0.028)'
      ctx.lineWidth = 1
      for (let k = 0; k < 3; k++) {
        ctx.beginPath()
        const baseY = h * (0.28 + k * 0.22)
        const phase = t * (0.18 + k * 0.05) + scrollRatio * (3 + k * 1.2)
        for (let px = -40; px <= w + 40; px += 64) {
          const wave = Math.sin(px * 0.0042 + phase) * 26 + Math.cos(px * 0.002 + phase * 0.7) * 14
          if (px === -40) ctx.moveTo(px, baseY + wave)
          else ctx.lineTo(px, baseY + wave)
        }
        ctx.stroke()
      }
      ctx.restore()
    }

    const onScroll = () => {
      const rect = section.getBoundingClientRect()
      m.targetScroll = clamp(-rect.top, 0, m.totalScroll)
    }

    let lastFrame = performance.now()
    const tick = (now) => {
      const dt = Math.min((now - lastFrame) / 1000, 0.05)
      lastFrame = now
      m.time += dt

      // 平滑插值滚动进度，滚轮丝滑、拖拽滚动条依然跟手
      const diff = m.targetScroll - m.currentScroll
      if (Math.abs(diff) > 0.25) {
        m.currentScroll += diff * (1 - Math.exp(-dt * 12))
        applyTransforms(m.currentScroll)
      } else if (diff !== 0) {
        m.currentScroll = m.targetScroll
        applyTransforms(m.currentScroll)
      }

      if (m.visible) {
        const ratio = m.totalScroll > 0 ? m.currentScroll / m.totalScroll : 0
        drawCanvas(ratio)
      }

      m.rafId = requestAnimationFrame(tick)
    }

    const io = new IntersectionObserver(
      (entries) => {
        m.visible = entries.some((en) => en.isIntersecting)
      },
      { threshold: 0.01 }
    )
    io.observe(section)

    const ro = new ResizeObserver(() => measure())
    ro.observe(stage)

    measure()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', measure)
    m.rafId = requestAnimationFrame(tick)

    return () => {
      if (m.rafId) cancelAnimationFrame(m.rafId)
      io.disconnect()
      ro.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', measure)
    }
  }, [works, isDesktopMotion])

  const totalCount = works.length

  return (
    <section className="home-works" id="home-works" ref={sectionRef} aria-label="精选作品">
      <div className="works-stage" ref={stageRef}>
        {/* 背景流光波纹 */}
        <canvas className="works-ambient-canvas" ref={canvasRef} aria-hidden="true" />

        <div className="works-track" ref={trackRef}>
          {/* 起始导览单元（50vw，与首张作品并排呈现） */}
          <div className="works-cell works-lead-cell">
            <div className="works-lead-inner">
              <div className="works-lead-eyebrow">
                <span className="works-lead-dot" aria-hidden="true" />
                <span>SELECTED WORK</span>
              </div>
              <h2 className="works-lead-title">
                精选<em>作品.</em>
              </h2>
              <p className="works-lead-desc">
                从概念到落地的完整设计实践。
                <br />
                向下滚动，横向浏览全部案例。
              </p>

              <div className="works-lead-footer">
                <span className="works-lead-counter">
                  {padIndex(activeIndex)} / {padIndex(totalCount || 1)}
                </span>
                <a className="works-lead-more" href="#/works">
                  全部作品 <span aria-hidden="true">→</span>
                </a>
              </div>
            </div>
          </div>

          {/* 作品卡片单元（每张 50vw，第 0 张平齐落位，第 1+ 张沿 2/3 斜率错落上浮） */}
          {works.map((work, i) => {
            const cover = getWorkCover(work)
            const idxLabel = padIndex(i + 1)
            return (
              <div
                className="works-cell works-card-cell"
                key={work.id}
                ref={(el) => {
                  cellRefs.current[i] = el
                }}
              >
                <article
                  className="works-card"
                  ref={(el) => {
                    cardRefs.current[i] = el
                  }}
                >
                  <button
                    type="button"
                    className="works-card-plate"
                    onClick={() => setSelected(work)}
                    aria-label={`查看作品：${work.title}`}
                  >
                    {cover ? (
                      <img src={cover} alt={work.title} loading={i < 3 ? 'eager' : 'lazy'} />
                    ) : (
                      <div className="works-card-placeholder">{work.title?.[0] || 'W'}</div>
                    )}
                  </button>

                  <div className="works-card-foot">
                    <h3 className="works-card-title">{work.title}</h3>

                    <div className="works-card-row">
                      <span className="works-card-index-note">
                        CASE {idxLabel}
                        {work.status ? ` · ${work.status}` : ''}
                      </span>
                      <button
                        type="button"
                        className="works-card-cta"
                        onClick={() => setSelected(work)}
                      >
                        VIEW <span aria-hidden="true">→</span>
                      </button>
                    </div>

                    <div className="works-card-tags">
                      {work.meta?.map((m, mi) => (
                        <span className="works-card-tag" key={mi}>
                          {m}
                        </span>
                      ))}
                      {work.status && <span className="works-card-tag works-card-tag--accent">{work.status}</span>}
                    </div>
                  </div>
                </article>
              </div>
            )
          })}

          {/* 结尾收束单元（100vw：中间代码窗口随滚动挤压合拢） */}
          <div className="works-cell works-throughline-cell">
            <div className="works-throughline-inner">
              <div className="works-throughline-line">
                <span className="works-throughline-phrase">设计于形，</span>
                <span className="works-gap-win" ref={gapWinRef} aria-hidden="true">
                  <span className="works-gap-card" ref={gapCardRef}>
                    <span className="works-gap-chrome">
                      <i />
                      <i />
                      <i />
                      <span>motion.scroll</span>
                    </span>
                    <span className="works-gap-code">
                      {GAP_CODE_LINES.map((line, li) => (
                        <span
                          key={li}
                          className={`works-gap-line${line.dim ? ' is-dim' : ''}`}
                        >
                          {line.text}
                          {li === GAP_CODE_LINES.length - 1 && (
                            <span className="works-gap-caret" />
                          )}
                        </span>
                      ))}
                    </span>
                  </span>
                </span>
                <span className="works-throughline-phrase">落于器物。</span>
              </div>

              <a className="works-throughline-link" href="#/works">
                浏览全部 {totalCount} 件作品 <span aria-hidden="true">→</span>
              </a>
            </div>
          </div>
        </div>

        {/* 底部细线进度指示 */}
        <div className="works-stage-progress" aria-hidden="true">
          <div className="works-stage-progress-bar" ref={progressBarRef} />
        </div>
      </div>

      {/* 作品完整详情弹窗 */}
      {selected && <WorkModal work={selected} onClose={() => setSelected(null)} />}
    </section>
  )
}
