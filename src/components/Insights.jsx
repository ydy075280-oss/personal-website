import { useEffect, useRef, useState } from 'react'
import { getAllPosts } from '../lib/posts'

// 数据来自 src/content/*.md（import.meta.glob 扫描），保存即发布
// 首页只展示最新的 5 篇，其余通过导航「洞察」进入完整列表
const HOME_POST_LIMIT = 5
const insights = getAllPosts().slice(0, HOME_POST_LIMIT)

export default function Insights() {
  const [visible, setVisible] = useState(false)
  const sectionRef = useRef(null)

  // 标题随区块进入视口出现；文章条目逐条触发，JS 失效时内容照常显示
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

    const items = Array.from(section.querySelectorAll('.insights-long-item'))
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
  }, [])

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
        <h2>洞察画廊</h2>
        <p>这里是我关于社会/设计/政治哲学的观察与思考</p>
      </div>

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
    </div>
  )
}
