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

/* Cross-page "book a call" engagement nudge.
   Arun asked for logic beyond a single video's watch-% — something that
   looks at the whole visit: browsing into more than one service area,
   overall time on site, and real interactions (a video played, a filter
   used), not just scrolling past. Reuses the exact popup markup/CSS/CTA
   already built for the homepage's own proactive popup (meeting-popup.js,
   assets/css/site.css's .meet-popup rules) so it reads as one consistent
   feature sitewide, not two different nudges — and shares that popup's
   dismiss-forever localStorage key, so dismissing either suppresses both.

   This is a v1 scoring model with reasoned starting weights, not a
   calibrated one — there is no real visit data yet to tune against. Once
   this has been live a few weeks, these weights/threshold are the first
   place to revisit, using GA4 session data on how many points visitors
   who actually book tend to rack up versus those who bounce.

   Score sources (session-only — sessionStorage, not identity/CRM
   tracking — each capped so no single one alone can trigger it):
     +2  the 2nd distinct site "section" visited this session (e.g.
         explainer-video-company -> corporate-video-productions), +1 each
         further distinct section after that (cap +5) — browsing across
         services is the single strongest signal of real comparison
     +1  each additional distinct PAGE visited beyond the first
     +1  per ~45s of active (tab-visible) time on site, added up across
         pages this session (cap +4) — only counted while the tab is
         actually the visible one, so a backgrounded tab racks up nothing
     +2  the first video played this session, +1 each further video
         (cap +5)
     +1  first use of the Industries filter (a deliberate click, not idle
         scrolling)
   Threshold to show the nudge: 7 points — reachable only by combining
   signals (e.g. 2 sections + 1 video, or 3 sections + a bit of time),
   never by one action alone. Shown once per browser, ever. */
(function(){
  var STORE_KEY='pw_engagement_v1';
  var DISMISS_KEY='pw_meeting_popup_v1'; // shared with meeting-popup.js
  var THRESHOLD=7;
  var SECTION_FIRST_BONUS=2,SECTION_EXTRA=1,SECTION_CAP=5;
  var PAGE_EXTRA=1;
  var TIME_UNIT_MS=45000,TIME_POINT=1,TIME_CAP=4;
  var VIDEO_FIRST=2,VIDEO_EXTRA=1,VIDEO_CAP=5;
  var FILTER_POINT=1;

  function dismissedBefore(){
    try{return localStorage.getItem(DISMISS_KEY)==='1';}catch(e){return false;}
  }
  function rememberDismissed(){
    try{localStorage.setItem(DISMISS_KEY,'1');}catch(e){/* private mode / blocked storage — worst case it just asks again next visit */}
  }
  function freshState(){
    return {pages:[],sections:[],sectionScore:0,videoScore:0,videoPlays:0,filterScore:0,timeMs:0,shown:false};
  }
  function load(){
    try{
      var raw=sessionStorage.getItem(STORE_KEY);
      return raw?JSON.parse(raw):freshState();
    }catch(e){return freshState();}
  }
  function save(state){
    try{sessionStorage.setItem(STORE_KEY,JSON.stringify(state));}catch(e){/* storage unavailable — nudge just won't fire this visit */}
  }
  function totalScore(state){
    var pageScore=Math.max(0,state.pages.length-1)*PAGE_EXTRA;
    var timeScore=Math.min(TIME_CAP,Math.floor(state.timeMs/TIME_UNIT_MS)*TIME_POINT);
    return state.sectionScore+pageScore+timeScore+state.videoScore+state.filterScore;
  }
  function sectionOf(pathname){
    var seg=pathname.replace(/^\/+|\/+$/g,'').split('/')[0];
    return seg||'home';
  }

  // Record this pageview against the running session state straight away.
  var state=load();
  if(state.pages.indexOf(location.pathname)===-1)state.pages.push(location.pathname);
  var section=sectionOf(location.pathname);
  if(state.sections.indexOf(section)===-1){
    state.sections.push(section);
    var sectionsBeyondFirst=state.sections.length-1;
    if(sectionsBeyondFirst===1)state.sectionScore+=SECTION_FIRST_BONUS;
    else if(sectionsBeyondFirst>1)state.sectionScore=Math.min(SECTION_CAP,state.sectionScore+SECTION_EXTRA);
  }
  save(state);

  function showPopup(){
    window.__meetPopupShown=true;
    var el=document.createElement('div');
    el.className='meet-popup is-visible';
    el.setAttribute('role','complementary');
    el.setAttribute('aria-label','Book a call with Pathway Productions');
    el.innerHTML=
      '<button type="button" class="meet-popup-close" aria-label="Dismiss">×</button>'+
      '<div class="meet-popup-icon">'+
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h1V3a1 1 0 0 1 1-1Zm13 8H4v10h16V10ZM7 13h3v3H7v-3Z"/></svg>'+
      '</div>'+
      '<p class="meet-popup-title">Looking into a few things?</p>'+
      '<p class="meet-popup-text">Happy to walk you through it directly — book a free 15-minute call whenever suits you.</p>'+
      '<button type="button" class="meet-popup-cta">Book a call</button>';
    document.body.appendChild(el);
    function closePopup(remember){
      el.classList.remove('is-visible');
      if(remember)rememberDismissed();
      setTimeout(function(){if(el.parentNode)el.parentNode.removeChild(el);},350);
    }
    el.querySelector('.meet-popup-close').addEventListener('click',function(){closePopup(true);});
    el.querySelector('.meet-popup-cta').addEventListener('click',function(){
      window.PathwayMeetings.open();
      closePopup(true);
    });
  }

  function consentBannerShowing(){
    // Both this popup and the cookie-consent banner are bottom-fixed; the
    // banner is legally the one that must win, so don't stack this popup
    // on top of (or behind) it — wait it out. Not marking `shown` here
    // means the very next check (5s interval tick, or the next qualifying
    // click) tries again, so a visitor who dismisses the banner quickly
    // still gets the nudge almost immediately after, just not at the same
    // instant.
    var banner=document.getElementById('pw-consent');
    return !!(banner&&banner.classList.contains('is-visible'));
  }

  function maybeShowNudge(){
    var s=load();
    if(dismissedBefore()||s.shown||window.__meetPopupShown)return;
    if(totalScore(s)<THRESHOLD)return;
    if(!window.PathwayMeetings)return; // meeting-widget.js not loaded on this page
    if(consentBannerShowing())return;
    s.shown=true;save(s);
    showPopup();
  }

  // Active (tab-visible) time accrual, checked every 5s — only counted
  // while this tab is the one actually on screen, so a minimised or
  // backgrounded tab doesn't rack up "time on site" for nobody reading it.
  var lastTick=Date.now();
  setInterval(function(){
    var now=Date.now();
    if(document.visibilityState==='visible'){
      var s=load();
      s.timeMs=(s.timeMs||0)+(now-lastTick);
      save(s);
      maybeShowNudge();
    }
    lastTick=now;
  },5000);

  // Video plays: a delegated click listener fires after the click-to-embed
  // handler above has already added .is-playing, so a 0ms timeout is
  // enough to read the settled state without duplicating that logic here.
  document.addEventListener('click',function(e){
    var link=e.target.closest&&e.target.closest('.video-card__link[data-yt-id]');
    if(!link)return;
    setTimeout(function(){
      if(!link.classList.contains('is-playing'))return;
      var s=load();
      s.videoPlays=(s.videoPlays||0)+1;
      s.videoScore=s.videoPlays===1?VIDEO_FIRST:Math.min(VIDEO_CAP,s.videoScore+VIDEO_EXTRA);
      save(s);
      maybeShowNudge();
    },0);
  });

  document.addEventListener('click',function(e){
    var btn=e.target.closest&&e.target.closest('[data-industry-filter]');
    if(!btn)return;
    var s=load();
    if(!s.filterScore){
      s.filterScore=FILTER_POINT;
      save(s);
      maybeShowNudge();
    }
  });

  // Covers a returning page within the same session whose sessionStorage
  // already carries enough score from earlier pages to fire immediately.
  maybeShowNudge();
})();

/**
 * Footer sitemap — mobile accordion.
 *
 * The 4 footer groups (Creative Productions / Digital Marketing / Strategy
 * & Consulting / Company) are a static always-visible grid on tablet and
 * desktop (assets/css/base.css handles that with plain CSS, no JS needed).
 * On narrow phones (<=480px) each group instead becomes its own
 * independently collapsible heading, closed by default, to keep the
 * footer from being one long wall of links.
 *
 * This runs on every page (footer markup is identical sitewide) and wraps
 * each .footer-col's link list in .footer-col__links > __links-inner (an
 * animatable grid-rows wrapper) and appends a .footer-col__toggle button
 * to its heading — so no per-page markup edit was needed. The CSS keeps
 * the toggle button display:none outside the <=480px tier, so this
 * wrapping is inert everywhere else; it only changes behaviour at phone
 * widths.
 *
 * Two of the four headings (Creative Productions, Digital Marketing) are
 * themselves links to their category page. That link must keep navigating
 * normally — only the toggle button, or a tap on empty space in the
 * heading row, opens/closes the list.
 */
(function () {
  'use strict';

  var cols = document.querySelectorAll('.footer-sitemap > .footer-col');
  cols.forEach(function (col) {
    var heading = col.querySelector('h4');
    if (!heading) return;
    var linkEls = Array.prototype.slice.call(col.children).filter(function (el) {
      return el.tagName === 'A';
    });
    if (!linkEls.length) return;

    var headingLabel = heading.textContent.trim(); // captured before any wrapping below

    var inner = document.createElement('div');
    inner.className = 'footer-col__links-inner';
    linkEls.forEach(function (a) { inner.appendChild(a); });

    var wrap = document.createElement('div');
    wrap.className = 'footer-col__links';
    wrap.appendChild(inner);
    col.appendChild(wrap);

    // Group the heading's original content (plain text, or the Creative
    // Productions/Digital Marketing link) with a quiet link-count badge
    // inside one wrapper span, so the row still has exactly two flex
    // children — this label and the toggle button below — for the
    // space-between layout in base.css.
    var label = document.createElement('span');
    label.className = 'footer-col__label';
    while (heading.firstChild) label.appendChild(heading.firstChild);
    var count = document.createElement('span');
    count.className = 'footer-col__count';
    count.textContent = String(linkEls.length);
    label.appendChild(count);
    heading.appendChild(label);

    var toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'footer-col__toggle';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Show ' + headingLabel + ' links');
    heading.appendChild(toggle);

    function setOpen(open) {
      col.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
    }
    function toggleOpen() {
      setOpen(!col.classList.contains('is-open'));
    }

    toggle.addEventListener('click', function (e) {
      e.preventDefault();
      toggleOpen();
    });

    // A tap anywhere else on the heading row also opens/closes it — a
    // bigger, easier target on a phone — but not on the heading's own
    // link where one exists (that must navigate, not toggle).
    heading.addEventListener('click', function (e) {
      if (e.target === toggle || toggle.contains(e.target)) return; // own handler above
      if (e.target.closest('a')) return; // real nav link (Creative Productions / Digital Marketing)
      toggleOpen();
    });
  });
})();
