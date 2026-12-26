import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, ChevronLeft, ChevronRight, Maximize2, Minimize2 } from 'lucide-react';
import bookmarkMigrations from '../data/comic-bookmark-migrations.json';
import { readComicBookmark, validPage } from '../lib/comicBookmarks';
import { getComicVolumeShelf, isPublicComicScene, shouldPlayComicVolumeOpening, VOLUME_XIII_OPENING_PAGE } from '../lib/comicReleaseEligibility';
import ComicMusicBar from '../components/ComicMusicBar';
import './TechOpsComic.css';
import './LatestComicReader.css';

type Hotspot = { page: number; rect: number[] };
type Section = { start: number; end: number; label: string; title: string; kind: string };
type Book = { id: string; label: string; title: string; pageCount: number; revision: string; pdfUrl: string; imageBase: string; mediaCommit?: string; publisherRelease?: string; width: number; height: number; pageDimensions?: Record<string, readonly number[]>; sections: Section[]; scenes: {page:number; title:string}[]; links: Record<string, Hotspot[]> };
const base = import.meta.env.BASE_URL + 'techops-comic/';
function imageUrl(book: Book, page: number) {
  return `${book.imageBase}${String(page).padStart(3, '0')}.webp`;
}
function bookmark(book: Book) {
  try { return readComicBookmark(book, bookmarkMigrations, localStorage); }
  catch { return 0; }
}

let advisorySeen = false;
const compactLayout = '(max-width: 1040px), (max-height: 540px)';
const landscapeLayout = '(orientation: landscape) and (max-height: 540px)';

function readerLayout() {
  if (window.matchMedia(landscapeLayout).matches) return 'landscape';
  return window.matchMedia(compactLayout).matches ? 'compact' : 'desktop';
}

export default function LatestComicReader({ book }: {book: Book}) {
  const [ready, setReady] = useState(() => {
    try { return advisorySeen || sessionStorage.getItem('techops:comic-advisory:v1') === '1'; }
    catch { return advisorySeen; }
  });
  const warning = useRef<HTMLDialogElement>(null);
  const [fallback, setFallback] = useState(false);
  useEffect(() => {
    if (ready || !warning.current) return;
    const node = warning.current;
    if (typeof node.showModal !== 'function') { setFallback(true); return; }
    try { node.showModal(); } catch { setFallback(true); }
    return () => { if (node.open) node.close(); };
  }, [ready]);
  function continueReading() {
    advisorySeen = true;
    try { sessionStorage.setItem('techops:comic-advisory:v1', '1'); } catch { /* In-memory fallback. */ }
    setReady(true);
  }
  if (!ready) {
    const content = <><h1 id="content-advisory-title">Parental advisory</h1>
      <p id="content-advisory-text">Contains violence, mature language, and mature themes.</p>
      <button type="button" autoFocus onClick={continueReading}>Continue to comic</button></>;
    return fallback
      ? <main id="content-advisory" aria-labelledby="content-advisory-title">{content}</main>
      : <dialog id="content-advisory" ref={warning} aria-labelledby="content-advisory-title"
          aria-describedby="content-advisory-text" onCancel={e=>e.preventDefault()}>{content}</dialog>;
  }
  return <ComicReader book={book} />;
}

function ComicReader({ book }: {book: Book}) {
  const id = book.id;
  const volumes = getComicVolumeShelf(book.sections);
  const publicScenes = book.scenes.filter(scene => isPublicComicScene(scene.title)).map(scene =>
    scene.title === 'Iona / The World He Left Running / After Volume II' ? { ...scene, title: 'Iona’s Revenge' } : scene
  );
  const sectionLabel = (section: Section) => {
    const entry = volumes.find(volume => volume.start === section.start);
    return entry ? `${entry.label} · ${entry.title}` : `${section.label} · ${section.title}`;
  };
  const [params, setParams] = useSearchParams();
  const page = validPage(params.get('page'), book.pageCount);
  const dimensions = book.pageDimensions?.[String(page)];
  const nativePage = dimensions?.length === 2 ? dimensions : undefined;
  const [pageWidth, pageHeight] = nativePage ?? [book.width, book.height];
  const fromWorld = params.get('from') === 'world';
  const retired = params.get('retired') === '1';
  const section = book.sections.find(s => page>=s.start && page<=s.end) ?? book.sections[0];
  const saved = bookmark(book);
  const firstChapter = volumes[0];
  const startPage = firstChapter?.start ?? 1;
  const startLabel = firstChapter ? 'Start Chapter One' : `Read ${book.label}`;
  const hasSavedPage = saved > 0;
  const [layout, setLayout] = useState(readerLayout);
  const smallScreen = layout !== 'desktop';
  const compact = smallScreen && page > 0;
  const [jumpOpen, setJumpOpen] = useState(false);
  const jumpButton = useRef<HTMLButtonElement>(null);
  const [alternateFitPage, setAlternateFitPage] = useState('');
  const [failure, setFailure] = useState('');
  const [retry, setRetry] = useState(0);
  const [intro, setIntro] = useState(() => !page && !retired && !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [volumeOpening, setVolumeOpening] = useState(false);
  const showVolumeOpening = volumeOpening && page === VOLUME_XIII_OPENING_PAGE;
  const showIntro = (intro && !page) || showVolumeOpening;
  const closeIntro = () => { setIntro(false); setVolumeOpening(false); };
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const swipe = useRef<{x:number;y:number}|null>(null);
  const key = `${id}-${page}`;
  const landscape = layout === 'landscape';
  const zoom = landscape ? alternateFitPage !== key : alternateFitPage === key;
  const describe = (n:number) => {
    const selected = book.sections.find(s => n >= s.start && n <= s.end);
    return selected ? sectionLabel(selected) : `${book.label} · ${book.title}`;
  };
  const go = useCallback((target:number, fromShelfCard = false) => {
    setIntro(false);
    setVolumeOpening(shouldPlayComicVolumeOpening(
      id, target, fromShelfCard, retired, window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ));
    setFailure('');
    setRetry(0);
    setAlternateFitPage('');
    setJumpOpen(false);
    const q = new URLSearchParams({edition:id});
    if (fromWorld) q.set('from','world');
    if (target) q.set('page',String(target));
    setParams(q,{replace:page>0 && target>0});
  },[fromWorld,id,page,retired,setParams]);
  useEffect(() => {
    const layouts = [compactLayout, landscapeLayout].map(query => window.matchMedia(query));
    const update = () => {
      setLayout(readerLayout());
      setJumpOpen(false);
      setAlternateFitPage('');
      stage.current?.scrollTo(0, 0);
    };
    layouts.forEach(m => m.addEventListener('change', update));
    return () => layouts.forEach(m => m.removeEventListener('change', update));
  }, []);
  useEffect(() => {
    const modal = dialog.current;
    if (!showIntro || !modal) return;
    try { modal.showModal(); } catch { setIntro(false); setVolumeOpening(false); return; }
    // Let the video finish naturally. Keep the timeout only for the reel,
    // whose animation is CSS-driven and may not announce completion.
    const timer = showVolumeOpening ? undefined : window.setTimeout(() => setIntro(false), 8000);
    return () => {
      window.clearTimeout(timer);
      if (modal.open) modal.close();
    };
  }, [showIntro, showVolumeOpening]);
  useEffect(() => {
    if (page !== VOLUME_XIII_OPENING_PAGE) setVolumeOpening(false);
  }, [page]);
  useEffect(() => {
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    const stop=()=>{if(motion.matches){setIntro(false);setVolumeOpening(false);}}; motion.addEventListener('change',stop);
    return ()=>motion.removeEventListener('change',stop);
  },[]);
  useEffect(() => {
    const previous=document.title; document.title=page?`Page ${page} · ${book.label} · TechOps Hero`:'TechOps Hero · Full collection';
    return ()=>{document.title=previous;};
  },[book.label,page]);
  useEffect(() => {
    setAlternateFitPage('');
    setJumpOpen(false);
    stage.current?.scrollTo(0,0);
    if (!page || showIntro) return;
    const onKey=(e:KeyboardEvent)=>{
      if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||(e.target instanceof HTMLElement && e.target.closest('input,select,textarea,button,[contenteditable=true]')))return;
      if(e.key==='ArrowLeft' && page>1){e.preventDefault();go(page-1);}
      if(e.key==='ArrowRight' && page<book.pageCount){e.preventDefault();go(page+1);}
    };
    window.addEventListener('keydown',onKey);return ()=>window.removeEventListener('keydown',onKey);
  },[book,page,go,showIntro]);
  const onPageLoad = () => {
    try {
      localStorage.setItem(`techops-hero:${book.id}:${book.revision}:page`, String(page));
    } catch { /* Optional in private browsing. */ }
    if (zoom || page >= book.pageCount) return;
    const prefetch = new Image();
    prefetch.fetchPriority = 'low';
    prefetch.src = imageUrl(book, page + 1);
  };
  const onPageError = () => setFailure(key);
  const retryPage = () => {
    setFailure('');
    setRetry(attempt => attempt + 1);
  };
  const libraryButton = <button onClick={()=>go(0)}><BookOpen size={17}/> Library</button>;
  const zoomButton = <button aria-pressed={zoom} onClick={() => {
    setAlternateFitPage(alternateFitPage === key ? '' : key);
    stage.current?.scrollTo(0, 0);
  }}>
    {zoom?<Minimize2 size={16}/>:<Maximize2 size={16}/>} {zoom?'Fit page':'Enlarge'}
  </button>;
  const pdfLabel = `${book.label} · Complete ${book.pageCount}-page PDF`;
  return <main className={'comic-shell comic-current'+(page?' comic-reading':'')+(compact?' comic-compact':'')}>
    {showIntro && <dialog ref={dialog} className="comic-reel" aria-label={showVolumeOpening ? 'Volume XIII opening animation' : 'Tech Ops Hero introduction'} onCancel={closeIntro}>
      {showVolumeOpening ? <video
        aria-label="Volume XIII opening animation"
        src={`${base}volume-xiii-opening.mp4`}
        style={{ width: '100%', height: '100%', objectFit: 'contain' }}
        autoPlay muted playsInline controls
        onEnded={closeIntro}
        onError={closeIntro}
      /> : <div className="comic-reel-film" aria-hidden="true" style={{'--panel-sheet':`url("${base}intro-panels-hq.webp")`} as CSSProperties} onAnimationEnd={e=>{if(e.animationName==='comic-reel-out')setIntro(false);}}>
        <div className="comic-reel-gate"><img className="comic-panel-sheet" src={`${base}intro-panels-hq.webp`} alt="" fetchPriority="high" onLoad={e=>e.currentTarget.dataset.ready='true'} onError={()=>setIntro(false)}/></div>
        <div className="comic-reel-mask"><span>TECH OPS</span><span>HERO</span></div>
      </div>}<button className="comic-reel-toggle" onClick={closeIntro}>Skip intro</button>
    </dialog>}
    <header className="comic-mast">
      <Link to={fromWorld?'/k/terminal':'/terminal'}><ArrowLeft size={16}/> K Terminal</Link>
      {compact && libraryButton}
      {!smallScreen && <span className="comic-imprint">DEFIED STARS <i>/</i> COMICS</span>}
      <a href={`${import.meta.env.BASE_URL}privacy.html`}>Privacy</a>
      <nav className="comic-downloads" aria-label="PDF downloads">
        <a className="comic-download" aria-label={pdfLabel} href={book.pdfUrl} target="_blank" rel="noopener noreferrer">
          {smallScreen ? 'PDF' : <><BookOpen size={16}/> {pdfLabel}</>}
        </a>
      </nav>
      {compact && zoomButton}
    </header>
    <ComicMusicBar compact={compact} edition={id} page={failure===key || showVolumeOpening ? 0 : page} revision={book.revision}/>
    {!page ? <>
      {retired && <p className="comic-current-chapters" role="status">That older edition is no longer listed. Choose a volume in the current collection below.</p>}
      <section className="comic-hero" style={{'--dock':`url("${base}dock.webp")`} as CSSProperties}>
        <div className="comic-hero-art" aria-hidden="true"/>
        <button className="comic-reel-toggle" onClick={()=>setIntro(true)}>Replay intro</button>
        <div className="comic-hero-copy"><p className="comic-overline"><span/> {smallScreen ? 'DEFIED STARS' : 'THE FULL COLLECTION'}</p>
          <h1 aria-label="TECH OPS HERO">{['TECH OPS','HERO'].map((line,row)=><span className="comic-title-line" aria-hidden="true" key={line}>{[...line].map((c,i)=><b key={i} style={{'--i':row*7+i} as CSSProperties}>{c===' '?'\u00a0':c}</b>)}</span>)}</h1>
          <p className="comic-byline">By Mike Olivares</p>
          <div className="comic-actions">
            <button className="comic-primary" onClick={()=>go(hasSavedPage?saved:startPage)}>
              {hasSavedPage?`Resume · p. ${saved}`:startLabel} <ArrowRight size={18}/>
            </button>
            {hasSavedPage && firstChapter && saved!==startPage && <button className="comic-restart" onClick={()=>go(startPage)}>{startLabel}</button>}
            {startPage>1 && <button className="comic-restart" onClick={()=>go(1)}>Read guide</button>}
            <span>{book.pageCount} pages <i>/</i> {book.title}</span>
          </div>
        </div>
      </section>
      <section className="comic-library" aria-label="Comic library">
        <div className="comic-library-heading"><h2>The complete reading order</h2><span>VOLUMES I–XIV</span></div>
        <div className="comic-volumes comic-volumes-complete comic-current-books">{volumes.map(volume =>
          <article key={volume.start} className="comic-current-card"><button onClick={()=>go(volume.start, true)}>
            <img src={imageUrl(book, volume.start)} alt={`${volume.title} title page`} width={book.width} height={book.height} loading="lazy"/>
            <div className="comic-vol-meta">{volume.label}<span>p. {volume.start}</span></div>
            <div className="comic-vol-title">{volume.title}<ArrowRight size={18}/></div>
          </button></article>
        )}</div>
        <h2 className="comic-current-chapters">{book.label} · Contents</h2>
        <div className="comic-current-toc">{publicScenes.map((scene,i)=><button key={`${scene.page}-${i}`} onClick={()=>go(scene.page)}><span>{scene.title}</span><small>p. {scene.page}</small></button>)}</div>
      </section>
    </> : <>
      <div className={compact ? 'sr-only' : 'comic-reader-head'}>
        {!compact && libraryButton}
        <h1>Tech Ops Hero <span>/</span> <small>{sectionLabel(section)}</small></h1>
        {!compact && zoomButton}
      </div>
      <div className={'comic-stage'+(zoom?' is-enlarged':'')} ref={stage}
        onTouchStart={e=>{swipe.current=(!zoom || landscape) && e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null;}}
        onTouchCancel={()=>{swipe.current=null;}}
        onTouchEnd={e=>{const start=swipe.current;swipe.current=null;if(!start||e.touches.length||!e.changedTouches.length)return;const dx=e.changedTouches[0].clientX-start.x;const dy=e.changedTouches[0].clientY-start.y;if(Math.abs(dx)<55||Math.abs(dx)<1.6*Math.abs(dy))return;go(Math.min(book.pageCount,Math.max(1,page+(dx<0?1:-1))));}}>
        {failure===key?<div className="comic-current-error" role="alert"><p>This page could not load.</p><button onClick={retryPage}>Retry page</button> <a href={book.pdfUrl}>Open the complete PDF</a></div>:<div className="comic-sheet" data-native-page={nativePage ? 'true' : undefined} style={nativePage ? {'--native-page-ratio':pageWidth/pageHeight} as CSSProperties : undefined}>
          <img key={`${key}-${retry}`} className="comic-page-image"
            src={imageUrl(book, page) + (retry ? `?retry=${retry}` : '')}
            alt={`Page ${page} of ${book.pageCount}. ${describe(page)}`} width={pageWidth} height={pageHeight}
            onLoad={onPageLoad} onError={onPageError} fetchPriority="high"/>
          {book.links[String(page)]?.map((link,i)=><button key={i} className="comic-hotspot" aria-label={`Read page ${link.page}: ${describe(link.page)}`} onClick={()=>go(link.page)} style={{left:`${link.rect[0]}%`,top:`${link.rect[1]}%`,width:`${link.rect[2]-link.rect[0]}%`,height:`${link.rect[3]-link.rect[1]}%`}}/>)}
        </div>}
      </div>
      <nav className="comic-controls" aria-label="Reader navigation">
        <button className="comic-turn" aria-label="Previous page" disabled={page===1} onClick={()=>go(page-1)}><ChevronLeft/></button>
        <label>Page <select aria-label="Jump to page" value={page} onChange={e=>go(Number(e.target.value))}>{Array.from({length:book.pageCount},(_,i)=><option key={i+1} value={i+1}>{i+1}</option>)}</select> / {book.pageCount}</label>
        <button className="comic-turn" aria-label="Next page" disabled={page===book.pageCount} onClick={()=>go(page+1)}><ChevronRight/></button>
        {compact && <button className="comic-jump-toggle" ref={jumpButton} aria-controls="comic-jumps"
          aria-expanded={jumpOpen} onClick={() => setJumpOpen(open => !open)}>Jump</button>}
        <div id="comic-jumps" className="comic-jumps" hidden={compact && !jumpOpen}
          onKeyDown={e => { if (compact && e.key === 'Escape') { setJumpOpen(false); jumpButton.current?.focus(); } }}
          onChange={() => jumpButton.current?.focus()}>
          <select aria-label="Jump to scene" className="comic-scenes" value="" onChange={e=>go(Number(e.target.value))}><option value="" disabled>Jump to scene</option>{publicScenes.map((scene,i)=><option key={`${scene.page}-${i}`} value={scene.page}>{scene.page} · {scene.title}</option>)}</select>
          {volumes.length > 0 && <select aria-label="Jump to volume" value={section.kind === 'volume' ? section.start : ''} onChange={e => go(Number(e.target.value))}>
            <option value="" disabled>Jump to volume</option>
            {volumes.map(volume => <option key={volume.start} value={volume.start}>{volume.label} · {volume.title}</option>)}
          </select>}
        </div>
        <span className="sr-only" aria-live="polite">Page {page} of {book.pageCount}. {describe(page)}</span>
      </nav>
    </>}
  </main>;
}
