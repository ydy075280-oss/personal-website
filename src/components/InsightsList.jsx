import { useEffect, useRef, useState } from 'react'
import { usePosts } from '../lib/posts'
import SubscribeBox from './SubscribeBox'

export default function InsightsList() {
  const { posts: insights, loading, error, refresh } = usePosts()
  const [visible, setVisible] = useState(false)
  const pageRef = useRef(null)

  // 标题进入视口时显示；每篇文章各自滚入视口时才弹出
  // （逐条触发，往下滚动时能分辨哪些是刚出现的）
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

    const items = Array.from(page.querySelectorAll('.insights-long-item'))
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
          { threshold: 0.15, rootMargin: '0px 0px -60px 0px' }
        )
      : null

    if (itemIo) pending.forEach((el) => itemIo.observe(el))

    return () => {
      blockIo.disconnect()
      if (itemIo) itemIo.disconnect()
    }
  }, [insights.length])

  const openPost = (slug) => {
    window.location.hash = `#/post/${encodeURIComponent(slug)}`
  }

  return (
    <div className={`insights-list-page ${visible ? 'is-visible' : ''}`} ref={pageRef}>
      <div className="section-header">
        <h2>洞察画廊</h2>
        <p>这里是我关于社会/设计/政治哲学的观察与思考</p>
      </div>

      <SubscribeBox compact />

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
        <div className="insights-long-list">
          {insights.map((item) => (
            <div
              key={item.slug}
              className="insights-long-item"
              onClick={() => openPost(item.slug)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => { if (e.key === 'Enter') openPost(item.slug) }}
            >
              <div className="insights-long-main">
                <span className="insights-long-title">{item.title}</span>
                <p className="insights-long-excerpt">{item.excerpt}</p>
              </div>
              <span className="insights-long-sub">
                {item.tag} · {item.date}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
