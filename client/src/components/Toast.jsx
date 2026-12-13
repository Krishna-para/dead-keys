import { useEffect, useState } from 'react';

export default function Toast() {
  const [msg, setMsg] = useState('');
  useEffect(() => {
    let timer;
    const onToast = (e) => {
      setMsg(e.detail);
      clearTimeout(timer);
      timer = setTimeout(() => setMsg(''), 2800);
    };
    window.addEventListener('tn-toast', onToast);
    return () => {
      window.removeEventListener('tn-toast', onToast);
      clearTimeout(timer);
    };
  }, []);
  return (
    <div className={`toast ${msg ? 'show' : ''}`} role="status">
      {msg}
    </div>
  );
}
