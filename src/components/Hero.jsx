export default function Hero() {
  return (
    <section id="home" className="hero-section">
      <div className="hero-inner">
        {/* 左侧：身份标签 + 主标题 */}
        <div className="hero-main">
          <p className="hero-label">设计研究者 · 跨学科创作者</p>
          <h1 className="hero-title">
            <span>做让人</span>
            <span className="hero-title-accent">真正喜欢</span>
            <span>用的东西</span>
          </h1>
        </div>

        {/* 右侧：自我介绍 */}
        <div className="hero-side">
          <p className="hero-lede">
            我是 YANGZHI，一位以工业设计为根基的设计研究者与跨学科创作者。
            习惯用当代艺术的眼光解读产品，也在人文社科与底层思维里，
            追问设计之外的架构原理。
          </p>
          <p className="hero-lede">
            这里收录我的作品与思考：一边打通“产品造型如何呈现感觉与语义”的底层逻辑，
            一边通过实体设计与 AI 小项目，把思考落成可触摸、能使用的东西。
          </p>
        </div>
      </div>

      {/* 底部：滚动提示 */}
      <div className="hero-foot">
        <span>向下滚动探索</span>
        <span className="hero-foot-arrow">↓</span>
      </div>
    </section>
  )
}
