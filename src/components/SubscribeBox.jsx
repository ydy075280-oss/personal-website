import { BLOG_BASE_URL } from '../lib/posts'

const FOLLOW_IT_ACTION =
  'https://api.follow.it/subscription-form/j1.eyJhbGciOiJkaXIiLCJlbmMiOiJBMjU2R0NNIiwia2lkIjoiazEifQ..ldCO3M-iGs-2U0tl.sc-9vaYsYjQxEnfvZhcGRnUi7u-N88VdAPtFnmGiHRd_XGDKbWf2w5nTdGvSt7BxBF_hE5FF5Q_Ph-w8.cSZEfBnZLHCLlpmpS_OBYg/8'

export default function SubscribeBox({ compact = false }) {
  const rssUrl = `${BLOG_BASE_URL}/feed.xml`

  if (compact) {
    return (
      <section className="subscribe-box subscribe-box--compact" aria-label="订阅新文章">
        <div className="subscribe-box-head">
          <h3 className="subscribe-box-title">邮件订阅新文章</h3>
          <a
            href={rssUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="subscribe-box-rss"
          >
            RSS ↗
          </a>
        </div>

        <form
          className="subscribe-box-form"
          action={FOLLOW_IT_ACTION}
          method="post"
          target="_blank"
        >
          <input
            type="email"
            name="email"
            required
            placeholder="请输入您的邮箱"
            spellCheck={false}
            aria-label="电子邮箱"
          />
          <button type="submit">订阅</button>
        </form>
      </section>
    )
  }

  return (
    <section className="subscribe-box" aria-label="订阅新文章">
      <div className="subscribe-box-copy">
        <h3 className="subscribe-box-title">通过电子邮件获取新文章</h3>
        <p className="subscribe-box-desc">
          有新思考发布时自动发送到你的邮箱，不打扰、可随时退订。
        </p>
      </div>

      <form
        className="subscribe-box-form"
        action={FOLLOW_IT_ACTION}
        method="post"
        target="_blank"
      >
        <input
          type="email"
          name="email"
          required
          placeholder="请输入您的邮箱"
          spellCheck={false}
          aria-label="电子邮箱"
        />
        <button type="submit">订阅</button>
      </form>

      <div className="subscribe-box-meta">
        <a href={rssUrl} target="_blank" rel="noopener noreferrer">
          RSS 订阅 ↗
        </a>
        <span className="subscribe-box-sep">·</span>
        <a
          href="https://follow.it"
          target="_blank"
          rel="noopener noreferrer"
          className="subscribe-box-powered"
        >
          Powered by follow.it
        </a>
      </div>
    </section>
  )
}
