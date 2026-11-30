import { useEffect, useRef, useState } from 'react';
import { useKMusic } from '../sections/AsciiCityWorld';
import type { ComicReaderMotion as Motion } from '../data/comic-reader-motion.mjs';

export default function ComicReaderMotion({ clip, base }: { clip: Motion; base: string }) {
  const { audio, sendCommand } = useKMusic();
  const video = useRef<HTMLVideoElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const lastMusic = useRef({ status: audio.status, url: audio.current?.url });
  useEffect(() => {
    const previous = lastMusic.current;
    lastMusic.current = { status: audio.status, url: audio.current?.url };
    if (audio.status === 'playing' && (previous.status !== 'playing' || previous.url !== audio.current?.url)) {
      video.current?.pause();
    }
  }, [audio.status, audio.current?.url]);
  const start = () => {
    const player = video.current;
    if (!player) return;
    setFailed(false);
    setOpen(true);
    player.src = base + clip.file;
    void player.play().catch(() => { /* Native controls remain available if autoplay policy rejects play. */ });
  };
  const close = () => {
    const player = video.current;
    if (player) {
      player.pause();
      player.removeAttribute('src');
      player.load();
    }
    setOpen(false);
    setFailed(false);
    requestAnimationFrame(() => trigger.current?.focus());
  };
  return <section className="comic-current-continue" aria-label={clip.title}
    onKeyDown={event => { if (event.key === 'Escape' && open) { event.stopPropagation(); close(); } }}>
    <p>{clip.detail}</p>
    {!open && <button ref={trigger} className="comic-primary" type="button" onClick={start}>Play animation: {clip.title}</button>}
    {open && <button className="comic-primary" type="button" onClick={close}>Close animation</button>}
    {failed && <p role="status">Animation unavailable. You can still read the original page.</p>}
    <video ref={video} hidden={!open || failed} aria-label={clip.title} controls playsInline preload="none"
      style={{ maxWidth: '100%', maxHeight: '65vh' }}
      onPlay={() => { if (audio.status === 'playing') sendCommand('pause'); }}
      onError={event => { if (event.currentTarget.getAttribute('src')) setFailed(true); }} />
  </section>;
}
