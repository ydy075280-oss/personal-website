import { useState, useEffect, useRef } from 'react'
import { usePosts } from '../lib/posts'

// 数据来自独立 Jekyll 博客的 posts.json，发新文章无需重建主站
// 首页只展示最新的 6 篇，其余通过「更多」进入洞察列表页查看
const HOME_POST_LIMIT = 6

export default function Insights() {
  const { posts, loading, error, refresh } = usePosts()
  const insights = posts.slice(0, HOME_POST_LIMIT)
  const [activeIndex, setActiveIndex] = useState(0)
  const [direction, setDirection] = useState('down')
  const [visible, setVisible] = useState(false)
  const articlesRef = useRef(null)
  const sectionRef = useRef(null)
  const safeIndex = insights.length > 0 ? Math.min(activeIndex, insights.length - 1) : 0
  const active = insights[safeIndex]

  // 标题在区块进入视口时显示；文章条目逐条监听：
  // 已在视口内（含上方）的直接显示，位于下方还没滚到的等滚进来时再弹出。
  // 这样即使 JS 出问题也不会出现「内容被永久隐藏」的情况。
  useEffect(() => {
    const section = sectionRef.current

    if (!section || typeof IntersectionObserver === 'undefined') {
      setVisible(true)
      return
    }

    const blockIo = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true)
          blockIo.disconnect()
        }
      },
      { threshold: 0.1 }
    )
    blockIo.observe(section)

    const items = Array.from(section.querySelectorAll('.toc-item'))
    const viewportH = window.innerHeight

    items.forEach((el) => {
      if (el.getBoundingClientRect().top > viewportH) {
        el.classList.add('pop-pending')
      } else {
        el.classList.add('in-view')
      }
    })

    const pending = items.filter((el) => el.classList.contains('pop-pending'))
    const itemIo = pending.length
      ? new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                entry.target.classList.remove('pop-pending')
                entry.target.classList.add('in-view')
                itemIo.unobserve(entry.target)
              }
            })
          },
          // 底部内收，让条目再往上滚一点才出现，动效更容易被看到
          { threshold: 0.15, rootMargin: '0px 0px -60px 0px' }
        )
      : null

    if (itemIo) pending.forEach((el) => itemIo.observe(el))

    return () => {
      blockIo.disconnect()
      if (itemIo) itemIo.disconnect()
    }
  }, [insights.length])

  useEffect(() => {
    const el = articlesRef.current
    if (!el || insights.length === 0) return

    let lastWheelTime = 0
    const onWheel = (e) => {
      if (window.innerWidth <= 900) return
      const now = Date.now()
      if (now - lastWheelTime < 180) return
      lastWheelTime = now

      const dir = e.deltaY > 0 ? 1 : -1
      const atStart = safeIndex === 0
      const atEnd = safeIndex === insights.length - 1

      if ((dir === -1 && atStart) || (dir === 1 && atEnd)) return

      e.preventDefault()
      const next = safeIndex + dir
      if (next >= 0 && next < insights.length) {
        setDirection(dir > 0 ? 'down' : 'up')
        setActiveIndex(next)
      }
    }

    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [safeIndex, insights.length])

  const handleTocClick = (idx) => {
    if (idx === safeIndex) return
    setDirection(idx > safeIndex ? 'down' : 'up')
    setActiveIndex(idx)
  }

  const openPost = (slug) => {
    window.location.hash = `#/post/${encodeURIComponent(slug)}`
  }

  return (
    <div
      className={`home-insights ${visible ? 'is-visible' : ''}`}
      id="home-insights"
      ref={sectionRef}
    >
      <div className="section-header">
        <div className="section-header-row">
          <div>
            <h2>洞察画廊</h2>
            <p>这里是我关于社会/设计/政治哲学的观察与思考。点击左侧目录，或在右侧区域滚动鼠标切换，点击文章可进入全文阅读。</p>
          </div>
          <a className="section-more" href="#/insights">更多 →</a>
        </div>
      </div>

      {loading && insights.length === 0 ? (
        <div className="works-reader">
          <div className="works-articles" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '48px 0', color: '#8d877c' }}>
            正在从独立博客加载最新文章…
          </div>
        </div>
      ) : error && insights.length === 0 ? (
        <div className="works-reader">
          <div className="works-articles" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '48px 0', color: '#8d877c' }}>
            <p style={{ marginBottom: '12px' }}>{error}</p>
            <button className="article-read-more" onClick={() => refresh(true)}>
              重新加载
            </button>
          </div>
        </div>
      ) : active ? (
        <div className="works-reader">
          {/* 左侧目录 */}
          <div className="works-toc">
            {insights.map((item, idx) => (
              <div
                key={item.slug}
                className={`toc-item ${safeIndex === idx ? 'active' : ''}`}
                onClick={() => handleTocClick(idx)}
              >
                <div className="toc-title">{item.title}</div>
                <div className="toc-meta">
                  <span>{item.tag}</span>
                  <span>{item.date}</span>
                </div>
              </div>
            ))}
          </div>

          {/* 右侧文章 */}
          <div className="works-articles" ref={articlesRef}>
            <article
              className={`work-article slide-${direction}`}
              key={active.slug}
            >
              <div className="article-header">
                <h3 className="article-title">{active.title}</h3>
                <div className="article-meta">
                  <span>{active.tag}</span>
                  <span>·</span>
                  <span>{active.date}</span>
                </div>
              </div>
              <div className="article-body">
                <p>{active.excerpt}</p>
              </div>
              <div className="article-tags">
                <span className="article-tag">{active.tag}</span>
                <button
                  className="article-read-more"
                  onClick={() => openPost(active.slug)}
                >
                  阅读全文 →
                </button>
              </div>

              {/* 滚动提示 */}
              <div className="scroll-hint">
                {safeIndex < insights.length - 1 ? (
                  <span>↓ 滚动查看下一篇：{insights[safeIndex + 1].title}</span>
                ) : (
                  <span>↑ 已是最后一篇，向上滚动返回</span>
                )}
              </div>
            </article>
          </div>
        </div>
      ) : null}
    </div>
  )
}
