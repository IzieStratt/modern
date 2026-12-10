import './ambient.css'

/** Moody blurred-photo-style backdrop with film grain, echoing Retro's marketing art. */
export function Ambient({ tone = 'oxblood', image }: { tone?: 'oxblood' | 'teal' | 'olive' | 'night'; image?: string }) {
  return (
    <div className={`ambient ambient-${tone}`} aria-hidden="true">
      {image ? (
        <img className="ambient-img" src={image} alt="" />
      ) : (
        <>
          <span className="blob b1" />
          <span className="blob b2" />
          <span className="blob b3" />
          <span className="blob b4" />
        </>
      )}
      <span className="ambient-vignette" />
      <span className="ambient-grain" />
    </div>
  )
}
