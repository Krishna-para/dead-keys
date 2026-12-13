/** Big centre text at the start of a run. The key restarts the animation each time. */
export default function Banner({ banner }) {
  if (!banner) return null;
  return (
    <div key={banner.id} className={`banner ${banner.small ? 'small' : ''} ${banner.warn ? 'warn' : ''}`}>
      <div className="t">{banner.title}</div>
      {banner.sub && <div className="s">{banner.sub}</div>}
    </div>
  );
}
