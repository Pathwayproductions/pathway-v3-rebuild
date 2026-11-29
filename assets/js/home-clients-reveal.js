/* Home page only: the "Meet Our Clients" button is visible as soon as
   the page loads — it no longer waits for the "Raise the Curtain" stats
   reveal above it to be opened first (Arun asked for it to show
   irrespective of whether that's clicked). The curtain keeps its own
   separate count-up reveal; this script just no longer watches it.
   Clicking "Meet Our Clients" still expands/collapses the "Our clients"
   section below it on its own, same as before.

   No-JS fallback: without this script, #clients-open-btn stays hidden
   (it inherits the site-wide .pi-reveal-btn{display:none} rule, same as
   every other reveal trigger, and only ever gets enhanced into view by
   script), and the "Our clients" section is never collapsed in the
   first place — a no-JS visitor just sees it as a normal section. */
(function () {
  var openBtn = document.getElementById('clients-open-btn');
  var clientsSection = document.getElementById('clients');
  var clientsGrid = document.getElementById('clients-reveal');
  if (!openBtn || !clientsSection || !clientsGrid) return;

  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var label = openBtn.querySelector('[data-label]');

  openBtn.classList.add('is-enhanced');

  // Collapse the clients section the moment JS is enhancing the page.
  clientsSection.classList.add('clients-collapsed');
  clientsSection.setAttribute('aria-hidden', 'true');
  clientsSection.inert = true;

  var expanded = false;

  function setLabel() {
    if (!label) return;
    label.textContent = expanded
      ? (openBtn.dataset.labelOn || 'Take a Bow')
      : (openBtn.dataset.labelOff || 'Meet Our Clients');
  }

  function onOpenEnd(e) {
    if (e.target !== clientsSection || e.propertyName !== 'max-height') return;
    clientsSection.removeEventListener('transitionend', onOpenEnd);
    clientsSection.style.maxHeight = 'none';
    clientsSection.classList.remove('clients-expanding');
    clientsSection.classList.add('clients-open');
    clientsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function onCloseEnd(e) {
    if (e.target !== clientsSection || e.propertyName !== 'max-height') return;
    clientsSection.removeEventListener('transitionend', onCloseEnd);
    clientsSection.classList.remove('clients-collapsing');
    clientsSection.classList.add('clients-collapsed');
    clientsSection.setAttribute('aria-hidden', 'true');
    clientsSection.inert = true;
  }

  openBtn.addEventListener('click', function () {
    expanded = !expanded;
    openBtn.setAttribute('aria-expanded', String(expanded));
    setLabel();

    if (expanded) {
      clientsSection.removeAttribute('aria-hidden');
      clientsSection.inert = false;
      clientsGrid.setAttribute('data-state', 'revealed');

      if (reduced) {
        clientsSection.classList.remove('clients-collapsed');
        clientsSection.classList.add('clients-open');
        return;
      }
      // scrollHeight ignores the overflow:hidden clipping, so this reads
      // the section's true full content height while it's still
      // collapsed — no need to remove .clients-collapsed first to
      // measure it. Then pin the starting point at an explicit 0px and
      // force a reflow before setting the target: removing the class and
      // setting the target height in the same tick, with nothing forcing
      // the browser to commit the "0" state first, collapses into one
      // style recalc and the max-height jumps straight to its target
      // with no transition (and so no transitionend ever fires) — this
      // is what the collapse branch below already does correctly.
      var openTarget = clientsSection.scrollHeight;
      clientsSection.style.maxHeight = '0px';
      clientsSection.classList.remove('clients-collapsed');
      clientsSection.classList.add('clients-expanding');
      void clientsSection.offsetHeight; // force reflow before expanding
      clientsSection.style.maxHeight = openTarget + 'px';
      clientsSection.addEventListener('transitionend', onOpenEnd);
    } else {
      clientsGrid.setAttribute('data-state', 'hidden');
      clientsSection.classList.remove('clients-open');

      if (reduced) {
        clientsSection.classList.add('clients-collapsed');
        clientsSection.setAttribute('aria-hidden', 'true');
        clientsSection.inert = true;
        return;
      }
      var closeStart = clientsSection.scrollHeight;
      clientsSection.style.maxHeight = closeStart + 'px';
      void clientsSection.offsetHeight; // force reflow before collapsing
      clientsSection.classList.add('clients-collapsing');
      clientsSection.style.maxHeight = '0px';
      clientsSection.addEventListener('transitionend', onCloseEnd);
    }
  });
})();
