(function(){
  var toggle = document.getElementById('toggle');
  var links = document.getElementById('links');
  if (toggle && links) {
    toggle.addEventListener('click', function () {
      var open = links.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    });
    links.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () {
        links.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // Header dropdown (mega menu): click-to-open on every breakpoint, via the
  // chevron toggle button. Also closes any other open menu first, and
  // dismisses on outside click or Escape.
  var navdrops = document.querySelectorAll('.navdrop');
  navdrops.forEach(function (drop) {
    var btn = drop.querySelector('.navdrop-toggle');
    if (!btn) return;
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      var isOpen = drop.classList.contains('open');
      navdrops.forEach(function (d) {
        d.classList.remove('open');
        var b = d.querySelector('.navdrop-toggle');
        if (b) b.setAttribute('aria-expanded', 'false');
      });
      if (!isOpen) {
        drop.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
      }
    });
  });
  document.addEventListener('click', function (e) {
    navdrops.forEach(function (d) {
      if (!d.contains(e.target)) {
        d.classList.remove('open');
        var b = d.querySelector('.navdrop-toggle');
        if (b) b.setAttribute('aria-expanded', 'false');
      }
    });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      navdrops.forEach(function (d) {
        d.classList.remove('open');
        var b = d.querySelector('.navdrop-toggle');
        if (b) b.setAttribute('aria-expanded', 'false');
      });
    }
  });

  // Internal-review-build pending-link interception.
  // Any link marked data-pending points to a page/asset that does not exist
  // yet in this milestone. Intercept the click and show a dismissible note
  // instead of a broken navigation or a fake destination.
  var banner = document.querySelector('.pending-banner');
  function showBanner(label) {
    if (!banner) return;
    var text = banner.querySelector('[data-pending-text]');
    if (text) text.textContent = label || 'This link is not part of this review milestone yet.';
    banner.classList.add('show');
  }
  document.querySelectorAll('[data-pending]').forEach(function (el) {
    el.addEventListener('click', function (e) {
      e.preventDefault();
      showBanner(el.getAttribute('data-pending') || undefined);
    });
  });
  var dismiss = document.querySelector('[data-dismiss-banner]');
  if (dismiss && banner) {
    dismiss.addEventListener('click', function () { banner.classList.remove('show'); });
  }
})();

/* Video portfolio navigation; native swipe/keyboard scrolling also supported. */
document.querySelectorAll('[data-video-carousel]').forEach(carousel=>{
  const track=carousel.querySelector('.video-carousel__track');
  const prev=carousel.querySelector('[data-video-prev]');
  const next=carousel.querySelector('[data-video-next]');
  if(!track||!prev||!next)return;
  const move=direction=>{const card=track.querySelector('.video-card');if(!card)return;const gap=parseFloat(getComputedStyle(track).columnGap)||0;track.scrollBy({left:direction*(card.getBoundingClientRect().width+gap),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});};
  prev.addEventListener('click',()=>move(-1));next.addEventListener('click',()=>move(1));
  const update=()=>{prev.disabled=track.scrollLeft<3;next.disabled=track.scrollLeft+track.clientWidth>=track.scrollWidth-3;};
  track.addEventListener('scroll',update,{passive:true});window.addEventListener('resize',update);update();
});

/* Click-to-embed video cards: a plain left-click swaps the thumbnail/play
   button for a real YouTube iframe that plays in place, instead of
   navigating away — this is what makes the videos actual on-page content
   (for the VideoObject schema each video-section page now carries) rather
   than just outbound links. The <a href> stays in the markup untouched, so
   a middle-click, a right-click "open in new tab", a screen reader, or a
   visitor with JS off all still get the plain YouTube link as a working
   fallback — only an ordinary left-click is intercepted. youtube-nocookie.com
   is used for the embed to avoid setting YouTube cookies before playback is
   actually requested. */
// Only one video plays at a time, sitewide. Without this, playing a second
// card while a first was still embedded caused two problems Arun flagged:
// (1) a newly-expanded card (see the "expand on play" CSS) could land half
// off-screen in a horizontally-scrolling carousel, because the still-open
// first video was still occupying its own expanded slot in the same row;
// (2) two YouTube embeds playing audio at once. Tracking just one "close
// the currently playing video" function, shared across every card on the
// page, lets a new click clean up whatever was playing before — regardless
// of which carousel or grid it was in.
let activeVideoClose=null;

document.querySelectorAll('.video-card__link[data-yt-id]').forEach(link=>{
  const visual=link.querySelector('.video-card__visual');
  if(!visual)return;
  // Saved once, before any click: the original thumbnail + play-button
  // markup, so a later close restores exactly what was there rather than
  // rebuilding it from scratch (and so the "expand on play" CSS, which
  // keys off .is-playing, reverts the card to its normal size too).
  const thumbnail=visual.innerHTML;
  function closeThis(){
    visual.innerHTML=thumbnail;
    link.classList.remove('is-playing');
    if(activeVideoClose===closeThis)activeVideoClose=null;
  }
  link.addEventListener('click',e=>{
    e.preventDefault();
    if(link.classList.contains('is-playing'))return;
    if(activeVideoClose)activeVideoClose();
    const id=link.dataset.ytId;
    const title=link.querySelector('.video-card__title');
    const iframe=document.createElement('iframe');
    iframe.src='https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&rel=0';
    iframe.title=title?title.textContent:'YouTube video player';
    iframe.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
    iframe.allowFullscreen=true;
    iframe.loading='lazy';
    const closeBtn=document.createElement('button');
    closeBtn.type='button';
    closeBtn.className='video-card__close';
    closeBtn.setAttribute('aria-label','Close video');
    closeBtn.textContent='✕';
    closeBtn.addEventListener('click',ev=>{
      // Stop this from also reaching the <a>'s own click handler (it's a
      // descendant of the link) and stop the browser from then following
      // the link's href — either would undo the restore below or navigate
      // away instead of simply closing the player.
      ev.preventDefault();
      ev.stopPropagation();
      closeThis();
    });
    visual.replaceChildren(iframe,closeBtn);
    link.classList.add('is-playing');
    activeVideoClose=closeThis;
    // The card just grew (see the "expand on play" CSS) — on the next
    // frame, once that new size has actually been laid out, scroll it
    // fully into view. This is what fixes the "half on-screen, half
    // hidden" complaint: wherever the clicked card sits in the carousel's
    // horizontal scroll, or however far down the page an Industries-grid
    // card sits, it ends up fully visible rather than clipped at an edge.
    requestAnimationFrame(()=>{
      const card=link.closest('.video-card');
      if(!card)return;
      card.scrollIntoView({
        behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',
        block:'nearest',
        inline:'center'
      });
    });
  });
});

/* Industry filter (Our Work page): nothing is shown until an industry is
   picked, so the grid doesn't dump every video on the visitor at once.
   Clicking a button shows only the video cards tagged with that industry
   (data-industries, space-separated for a card that fits more than one)
   and hides the rest; clicking the active button again returns to the
   empty state. Cards start hidden in the markup itself (no "all industries"
   view exists), so there's no flash of the full grid before this runs.
   Plain show/hide, no page reload — same spirit as the video-carousel
   wiring above. */
document.querySelectorAll('[data-industry-grid]').forEach(grid=>{
  const filterBar=grid.parentElement.querySelector('.industry-filter');
  if(!filterBar)return;
  const buttons=[...filterBar.querySelectorAll('[data-industry-filter]')];
  const cards=[...grid.querySelectorAll('.video-card')];
  const emptyNote=grid.parentElement.querySelector('[data-industry-empty]');
  buttons.forEach(btn=>{
    btn.addEventListener('click',()=>{
      const turningOn=!btn.classList.contains('is-active');
      buttons.forEach(b=>b.classList.remove('is-active'));
      if(turningOn)btn.classList.add('is-active');
      const value=turningOn?btn.dataset.industryFilter:null;
      cards.forEach(card=>{
        const tags=(card.dataset.industries||'').split(' ');
        card.hidden=value===null||!tags.includes(value);
      });
      if(emptyNote)emptyNote.hidden=value!==null;
    });
  });
});

/* Review-only hero treatment: reuse a genuine page-local image where one exists.
   If a page has no real image of its own, the hero stays plain text — it must
   never borrow another page's photo (that reads as one reused placeholder
   camera across unrelated pages) and must never guess a relative path depth. */
(function(){
  const hero=document.querySelector('main > .hero-light');
  if(!hero)return;
  const images=[...document.querySelectorAll('main img[src]')].filter(img=>!img.closest('.hero-light')&&!img.hasAttribute('data-no-hero-pick')&&!/ytimg\.com|youtube\.com/.test(img.getAttribute('src')||''));
  const chosen=images.find(img=>/concept-previews|assets\/images/.test(img.getAttribute('src')||''))||images[0];
  if(!chosen)return;
  const src=chosen.getAttribute('src');
  if(!src)return;
  hero.style.setProperty('--review-hero-image','url("'+src.replace(/["\\]/g,'')+'")');
  hero.classList.add('hero-image-review');
  hero.setAttribute('data-hero-status','existing-page-asset');
})();

/* Industry-insight stat reveal. Progressive enhancement: the answer is
   plain, fully-visible HTML until this script runs, so a no-JS visitor
   just sees the real number — nothing is ever hidden from them. Only
   once enhanced does the content hide behind its own per-page CSS
   transition (assigned via a pi-fx--* class, not here) and a button
   beside the question appear to trigger it.

   The 0-to-target count-up is OPT-IN per page (data-count-animate on the
   answer element), not automatic: it only plays where counting up is
   itself the real-world mechanism (a meter's level climbing, a render
   filling in). Everywhere else the number is simply whatever it always
   was, and the page's own CSS motion is the entire reveal. */
document.querySelectorAll('[data-reveal-trigger]').forEach(btn=>{
  const answer=document.getElementById(btn.getAttribute('aria-controls'));
  if(!answer)return;
  const countAnimate=answer.hasAttribute('data-count-animate');
  // Most insight cards count up a single figure; the curtain-reveal stats
  // block counts up several at once, so this collects every [data-count-to]
  // under the answer rather than just the first — a single-number page
  // keeps working exactly as before since the loop below is a no-op past
  // its one element.
  const nums=countAnimate?Array.from(answer.querySelectorAll('[data-count-to]')):[];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const label=btn.querySelector('[data-label]');

  if(reduced)answer.classList.add('cp-reduced-motion');
  answer.setAttribute('data-state','hidden');
  btn.classList.add('is-enhanced');

  function setFinal(num){
    const target=parseInt(num.getAttribute('data-count-to'),10);
    const suffix=num.getAttribute('data-suffix')||'';
    num.textContent=target.toLocaleString('en-US')+suffix;
  }

  function countUpOne(num){
    const target=parseInt(num.getAttribute('data-count-to'),10);
    const suffix=num.getAttribute('data-suffix')||'';
    num.textContent='0'+suffix;
    const duration=650;
    let start=null;
    function step(ts){
      if(start===null)start=ts;
      const progress=Math.min((ts-start)/duration,1);
      const eased=1-Math.pow(1-progress,3);
      num.textContent=Math.round(eased*target).toLocaleString('en-US')+suffix;
      if(progress<1)requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  let revealed=false;
  btn.addEventListener('click',()=>{
    revealed=!revealed;
    answer.setAttribute('data-state',revealed?'revealed':'hidden');
    btn.setAttribute('aria-expanded',String(revealed));
    if(label)label.textContent=revealed?(btn.dataset.labelOn||'In Focus'):(btn.dataset.labelOff||'Tap to Focus');
    if(countAnimate&&nums.length){
      if(revealed){
        nums.forEach(num=>reduced?setFinal(num):countUpOne(num));
      }else{
        nums.forEach(setFinal); // resetting: keep showing the real value
      }
    }
  });
});
