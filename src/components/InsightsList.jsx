import { useEffect, useRef, useState } from 'react'
import { usePosts } from '../lib/posts'
import SubscribeBox from './SubscribeBox'

const PAGE_SIZE = 18

export default function InsightsList() {
  const { posts: insights, loading, error, refresh } = usePosts()
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const [visible, setVisible] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const pageRef = useRef(null)

  const displayedInsights = insights.slice(0, visibleCount)
  const remaining = Math.max(0, insights.length - visibleCount)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 120)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // 标题进入视口时显示；每篇文章各自滚入视口时才弹出
  // （逐条触发，已显示过的卡片不再重复隐藏）
  useEffect(() => {
    const page = pageRef.current

    if (!page || typeof IntersectionObserver === 'undefined') {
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
      { threshold: 0.05 }
    )
    blockIo.observe(page)

    const items = Array.from(page.querySelectorAll('.insight-card'))
    const viewportH = window.innerHeight

    items.forEach((el) => {
      if (el.classList.contains('in-view')) return
      if (el.getBoundingClientRect().top > viewportH) {
        el.classList.add('pop-pending')
      } else {
        el.classList.remove('pop-pending')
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
          { threshold: 0.15, rootMargin: '0px 0px -60px 0px' }
        )
      : null

    if (itemIo) pending.forEach((el) => itemIo.observe(el))

    return () => {
      blockIo.disconnect()
      if (itemIo) itemIo.disconnect()
    }
  }, [displayedInsights.length])

  const openPost = (slug) => {
    window.location.hash = `#/post/${encodeURIComponent(slug)}`
  }

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className={`insights-list-page ${visible ? 'is-visible' : ''}`} ref={pageRef}>
      <button
        type="button"
        className={`back-to-top-btn ${scrolled ? 'is-scrolled' : ''}`}
        onClick={scrollToTop}
        aria-label="回到顶部"
        title="回到顶部"
      >
        <span aria-hidden="true">↑</span>
        <span>回到顶部</span>
      </button>

      <div className="section-header">
        <h2>洞察画廊</h2>
        <p>这里是我关于社会/设计/政治哲学的观察与思考</p>
      </div>

      {loading && insights.length === 0 ? (
        <div style={{ padding: '48px 0', color: '#8d877c' }}>正在从独立博客加载文章…</div>
      ) : error && insights.length === 0 ? (
        <div style={{ padding: '48px 0', color: '#8d877c' }}>
          <p style={{ marginBottom: '12px' }}>{error}</p>
          <button className="article-read-more" onClick={() => refresh(true)}>
            重新加载
          </button>
        </div>
      ) : (
        <>
          <div className="insight-card-grid">
            {displayedInsights.map((item, idx) => (
              <article
                key={item.slug}
                className="insight-card"
                onClick={() => openPost(item.slug)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter') openPost(item.slug) }}
              >
                <div className="insight-card-top">
                  <span className="insight-card-index">{String(idx + 1).padStart(2, '0')}</span>
                  <span className="insight-card-arrow">↗</span>
                </div>
                <h3 className="insight-card-title">{item.title}</h3>
                <p className="insight-card-excerpt">{item.excerpt}</p>
                <div className="insight-card-foot">
                  <span className="insight-card-tag">{item.tag}</span>
                  <span className="insight-card-date">{item.date}</span>
                </div>
              </article>
            ))}
          </div>

          {remaining > 0 && (
            <div className="insights-load-more-wrap">
              <button
                type="button"
                className="insights-load-more-btn"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
              >
                加载更多（剩余 {remaining} 篇）
              </button>
            </div>
          )}
        </>
      )}

      <SubscribeBox />
    </div>
  )
}
