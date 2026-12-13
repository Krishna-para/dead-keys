import { Link } from 'react-router-dom';

export default function PageHead({ title, right, back = '/' }) {
  return (
    <div className="page-head">
      <Link className="back" to={back}>← {back === '/' ? 'MENU' : 'BACK'}</Link>
      <h1 className="page-title">{title}</h1>
      <div className="mono muted" style={{ fontSize: 12, letterSpacing: '0.1em', minWidth: 80, textAlign: 'right' }}>{right}</div>
    </div>
  );
}
