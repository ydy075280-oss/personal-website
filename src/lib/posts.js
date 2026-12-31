import { useEffect, useState, useCallback } from 'react'
import { marked } from 'marked'

// 独立 Jekyll 博客地址（默认 GitHub Pages，以后绑定独立域名时改为 https://blog.youngyy.me 或配置 VITE_BLOG_URL）
export const BLOG_BASE_URL = (
  import.meta.env.VITE_BLOG_URL || 'https://ydy075280-oss.github.io/blog'
).replace(/\/+$/, '')

export const BLOG_POSTS_URL = `${BLOG_BASE_URL}/posts.json`

const CACHE_KEY = 'youngyy_blog_posts_v1'

// 解析 Markdown 文件顶部的 YAML frontmatter（保留供 Studio 等工具使用）
export function parseFrontmatter(raw) {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/)
  if (!m) return { meta: {}, content: raw.trim() }

  const meta = {}
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([\w-]+):\s*(.*)$/)
    if (kv) meta[kv[1]] = kv[2].replace(/^['"]|['"]$/g, '').trim()
  }
  return { meta, content: m[2].trim() }
}

// 把日期统一成可比较的数字串：2026-10-02 11:48:13 → 20261002114813
// 兼容只有年月（2026-08）、点分（2026.08）等写法，缺位补 0
export function sortKey(value) {
  const digits = String(value || '').replace(/\D/g, '')
  if (!digits) return ''
  return digits.padEnd(14, '0').slice(0, 14)
}

// 将远程 HTML 中的相对图片路径（/images/xxx 或 images/xxx）补全为独立博客域名路径
function resolveBlogImages(html) {
  if (!html) return ''
  return String(html)
    .replace(/src=(["'])\/images\//gi, `src=$1${BLOG_BASE_URL}/images/`)
    .replace(/src=(["'])\.?\/?images\//gi, `src=$1${BLOG_BASE_URL}/images/`)
}

// 从 HTML 提取保留段落结构的纯文本摘要（前 200 字）
function htmlToExcerpt(html, maxLen = 200) {
  if (!html) return ''
  const withBreaks = String(html)
    .replace(/<\/(p|div|h[1-6]|li|blockquote|pre)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
  // 还原常见 HTML 实体
  const decoded = withBreaks
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
  const text = decoded
    .split(/\n+/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
    .trim()
  return text.slice(0, maxLen)
}

function normalizePosts(list) {
  if (!Array.isArray(list)) return []
  return list
    .map((item) => {
      const html = resolveBlogImages(item.html || '')
      const content = item.content || ''
      const slug = String(item.slug || '').trim()
      const excerpt =
        String(item.summary || item.excerpt || '').trim() ||
        htmlToExcerpt(html || renderMarkdown(content))
      return {
        slug,
        title: item.title || slug,
        date: item.date || '',
        posted: item.posted || '',
        tag: item.tag || '随笔',
        url: item.url || `${BLOG_BASE_URL}/posts/${encodeURIComponent(slug)}/`,
        excerpt,
        html,
        content,
      }
    })
    .filter((p) => p.slug)
    .sort((a, b) => {
      const ka = sortKey(a.posted) || sortKey(a.date)
      const kb = sortKey(b.posted) || sortKey(b.date)
      if (ka === kb) return String(a.title).localeCompare(String(b.title), 'zh')
      return kb.localeCompare(ka)
    })
}

function readSessionCache() {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed) && parsed.length > 0) return parsed
  } catch {
    /* ignore */
  }
  return null
}

function writeSessionCache(posts) {
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(posts))
  } catch {
    /* ignore */
  }
}

let cachedPosts = readSessionCache()
let inflightPromise = null
const listeners = new Set()

function notifyListeners(posts) {
  for (const fn of listeners) fn(posts)
}

export async function fetchPosts({ force = false } = {}) {
  if (!force && inflightPromise) return inflightPromise

  inflightPromise = fetch(BLOG_POSTS_URL, { cache: 'no-cache' })
    .then((res) => {
      if (!res.ok) throw new Error(`文章数据加载失败（HTTP ${res.status}）`)
      return res.json()
    })
    .then((data) => {
      const normalized = normalizePosts(data)
      cachedPosts = normalized
      writeSessionCache(normalized)
      notifyListeners(normalized)
      return normalized
    })
    .finally(() => {
      inflightPromise = null
    })

  return inflightPromise
}

// React Hook：支持缓存优先渲染 + 后台静默拉取最新 posts.json
export function usePosts() {
  const [posts, setPosts] = useState(() => cachedPosts || [])
  const [loading, setLoading] = useState(() => !cachedPosts)
  const [error, setError] = useState('')

  const refresh = useCallback((force = true) => {
    setError('')
    if (!cachedPosts || cachedPosts.length === 0) setLoading(true)
    return fetchPosts({ force })
      .then((list) => {
        setPosts(list)
        setLoading(false)
      })
      .catch((err) => {
        setError(err?.message || '文章加载失败，请稍后重试')
        setLoading(false)
      })
  }, [])

  useEffect(() => {
    const onUpdate = (next) => {
      setPosts(next)
      setLoading(false)
    }
    listeners.add(onUpdate)

    // 首次挂载时总是静默拉取一次最新数据（如果有 sessionStorage 缓存则不阻塞首屏）
    fetchPosts({ force: false })
      .then((list) => {
        setPosts(list)
        setLoading(false)
      })
      .catch((err) => {
        if (!cachedPosts || cachedPosts.length === 0) {
          setError(err?.message || '文章加载失败，请稍后重试')
        }
        setLoading(false)
      })

    return () => {
      listeners.delete(onUpdate)
    }
  }, [])

  return { posts, loading, error, refresh }
}

// 同步读取当前缓存（向后兼容）
export function getAllPosts() {
  return cachedPosts || []
}

export function getPost(slug) {
  return getAllPosts().find((p) => p.slug === slug)
}

// marked 渲染器：将相对图片路径统一指向独立博客的 /images/
const renderer = new marked.Renderer()
const originalImage = renderer.image.bind(renderer)
renderer.image = ({ href, title, text }) => {
  let src = href
  if (href && !/^(https?:|data:|\/|#)/i.test(href)) {
    src = `${BLOG_BASE_URL}/images/${href.replace(/^\.?\//, '')}`
  }
  return originalImage({ href: src, title, text })
}

marked.setOptions({ renderer, gfm: true, breaks: true })

// 渲染 Markdown 为 HTML（同步）
export function renderMarkdown(md) {
  return marked.parse(md || '')
}

// 渲染文章正文：优先使用 Jekyll 预渲染的 HTML，兼容纯 Markdown 内容
export function renderPostHtml(post) {
  if (!post) return ''
  if (post.html) return resolveBlogImages(post.html)
  return renderMarkdown(post.content || '')
}
