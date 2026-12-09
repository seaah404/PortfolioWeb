const portfolioNav = document.querySelector('.portfolio-nav');
if (portfolioNav) {
  const updateNavOffset = () => {
    document.documentElement.style.setProperty('--portfolio-nav-height', portfolioNav.offsetHeight + 'px');
  };
  updateNavOffset();
  new ResizeObserver(updateNavOffset).observe(portfolioNav);

  const menuButton = portfolioNav.querySelector('.portfolio-menu-toggle');
  const mobileNav = matchMedia('(max-width: 760px)');
  const setMenuOpen = (open) => {
    portfolioNav.dataset.menuOpen = String(open);
    menuButton.setAttribute('aria-expanded', String(open));
  };

  portfolioNav.dataset.menuReady = 'true';
  menuButton.hidden = false;
  menuButton.addEventListener('click', () => setMenuOpen(portfolioNav.dataset.menuOpen !== 'true'));
  mobileNav.addEventListener('change', () => setMenuOpen(false));
  portfolioNav.querySelectorAll('.portfolio-nav-links a').forEach((link) => {
    link.addEventListener('click', () => {
      if (!mobileNav.matches) return;
      setMenuOpen(false);
      if (document.activeElement === link || document.activeElement === document.body) menuButton.focus({ preventScroll: true });
    });
  });
  document.addEventListener('click', (event) => {
    if (!portfolioNav.contains(event.target)) setMenuOpen(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && portfolioNav.dataset.menuOpen === 'true') {
      setMenuOpen(false);
      menuButton.focus({ preventScroll: true });
    }
  });
}

const themeToggle = document.querySelector('[data-theme-toggle]');

if (themeToggle) {
  const page = document.documentElement;
  const themeColor = document.querySelector('meta[name="theme-color"]');

  const applyTheme = (theme) => {
    page.dataset.theme = theme;
    themeToggle.setAttribute('aria-label', theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode');
    themeColor.content = theme === 'light' ? '#f7f7f7' : '#171717';
  };

  applyTheme(page.dataset.theme === 'light' ? 'light' : 'dark');
  themeToggle.hidden = false;
  let themeTransition;
  const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  themeToggle.addEventListener('click', (event) => {
    if (themeTransition) return;
    const next = page.dataset.theme === 'light' ? 'dark' : 'light';
    const update = () => {
      applyTheme(next);
      try {
        localStorage.setItem('portfolio-theme', next);
      } catch {}
    };

    if (!document.startViewTransition || prefersReducedMotion.matches) {
      update();
      return;
    }

    const button = themeToggle.getBoundingClientRect();
    const x = event.detail ? event.clientX : button.left + button.width / 2;
    const y = event.detail ? event.clientY : button.top + button.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

    page.dataset.themeTransition = '';
    themeTransition = document.startViewTransition(update);
    themeTransition.ready.then(() => {
      page.animate(
        { clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + radius + 'px at ' + x + 'px ' + y + 'px)'] },
        { duration: 540, easing: 'cubic-bezier(.4, 0, .2, 1)', pseudoElement: '::view-transition-new(root)' }
      );
    }).catch(() => {});
    const finish = () => {
      delete page.dataset.themeTransition;
      themeTransition = undefined;
    };
    themeTransition.finished.then(finish, finish);
  });
}

const showcase = document.querySelector('.showcase-section');

document.querySelectorAll('.timeline-logo img').forEach((logo) => {
  logo.addEventListener('error', () => logo.remove(), { once: true });
});

const contactForm = document.querySelector('[data-contact-form]');
if (contactForm) {
  contactForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const formData = new FormData(contactForm);
    const name = String(formData.get('name') || '').trim();
    const email = String(formData.get('email') || '').trim();
    const message = String(formData.get('message') || '').trim();
    const params = new URLSearchParams({
      view: 'cm',
      fs: '1',
      to: 'elijahgumapos@gmail.com',
      su: `Portfolio message from ${name}`,
      body: `Name: ${name}\nEmail: ${email}\n\n${message}`
    });
    window.open(`https://mail.google.com/mail/?${params.toString()}`, '_blank', 'noopener,noreferrer');
    const status = contactForm.querySelector('[data-contact-status]');
    if (status) status.textContent = 'Gmail opened with your message. Review it there, then press Send.';
  });
}

if (showcase) {
  const tabs = Array.from(showcase.querySelectorAll('.showcase-tab'));
  const panels = Array.from(showcase.querySelectorAll('[data-showcase-panel]'));

  const activateShowcaseTab = (name, moveFocus = false) => {
    const selectedTab = tabs.find((tab) => tab.dataset.showcaseTab === name);
    if (!selectedTab) return;

    tabs.forEach((tab) => {
      const selected = tab === selectedTab;
      tab.classList.toggle('is-active', selected);
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });

    panels.forEach((panel) => {
      panel.hidden = panel.dataset.showcasePanel !== name;
    });

    if (moveFocus) selectedTab.focus();
  };

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activateShowcaseTab(tab.dataset.showcaseTab));
    tab.addEventListener('keydown', (event) => {
      let nextIndex = index;
      if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') nextIndex = 0;
      else if (event.key === 'End') nextIndex = tabs.length - 1;
      else return;

      event.preventDefault();
      activateShowcaseTab(tabs[nextIndex].dataset.showcaseTab, true);
    });
  });

  document.querySelectorAll('a[data-showcase-tab]').forEach((link) => {
    link.addEventListener('click', () => {
      activateShowcaseTab(link.dataset.showcaseTab);
    });
  });

  activateShowcaseTab('projects');
}

// React Bits Masonry-inspired gallery for the static portfolio.
document.querySelectorAll('[data-life-masonry]').forEach((gallery) => {
  const dialog = gallery.nextElementSibling;
  const photo = dialog.querySelector('img');
  const tiles = Array.from(gallery.children);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let positions = [];
  let tileWidth = 0;
  let activeTile;
  let drag;

  const move = (tile, x, y) => {
    tile.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  };

  const pack = (order) => {
    const width = gallery.clientWidth;
    const gap = 12;
    const columns = width >= 1050 && order.length === 10 ? 5 : width >= 880 && order.length !== 10 ? 4 : width >= 300 ? 2 : 1;
    const columnWidth = (width - gap * (columns - 1)) / columns;
    const tileHeight = columnWidth * 1.25;
    const slots = order.map((_, index) => ({
      x: (index % columns) * (columnWidth + gap),
      y: Math.floor(index / columns) * (tileHeight + gap),
      height: tileHeight
    }));
    const rows = Math.ceil(order.length / columns);
    return { slots, columnWidth, height: rows * (tileHeight + gap) - gap };
  };

  const layout = () => {
    if (!gallery.clientWidth) return;
    const { slots, columnWidth, height } = pack(tiles);
    positions = slots;
    tileWidth = columnWidth;
    gallery.style.height = `${height}px`;
    gallery.classList.add('is-packed');
    tiles.forEach((tile, index) => {
      const slot = slots[index];
      tile.style.width = `${columnWidth}px`;
      tile.style.height = `${slot.height}px`;
      if (tile !== drag?.tile || !drag.moved) move(tile, slot.x, slot.y);
    });
  };

  const showPhoto = (tile) => {
    const image = tile.querySelector('img');
    photo.src = image.src;
    photo.alt = image.alt;
    activeTile = tile;
  };

  const stepPhoto = (step) => {
    const available = tiles.filter((tile) => tile.matches('button:enabled'));
    const index = available.indexOf(activeTile);
    showPhoto(available[(index + step + available.length) % available.length]);
  };

  dialog.querySelector('.life-lightbox-close').addEventListener('click', () => dialog.close());
  dialog.querySelectorAll('[data-photo-step]').forEach((button) => {
    button.addEventListener('click', () => stepPhoto(Number(button.dataset.photoStep)));
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    stepPhoto(event.key === 'ArrowLeft' ? -1 : 1);
  });

  const reveal = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => {
      if (!isIntersecting) return;
      reveal.unobserve(target);
      if (reducedMotion.matches) return;
      target.animate([
        { translate: '0 16px', opacity: .4, filter: 'blur(5px)' },
        { translate: 'none', opacity: 1, filter: 'none' }
      ], { duration: 520, delay: tiles.indexOf(target) * 35, easing: 'cubic-bezier(.2,.9,.2,1)' });
    });
  }, { threshold: .15 });

  tiles.forEach((tile) => {
    const image = tile.querySelector('img');
    if (!image) return;
    const markMissing = () => {
      tile.classList.add('is-missing');
      tile.disabled = true;
      image.hidden = true;
    };
    image.addEventListener('error', markMissing);
    if (image.complete && !image.naturalWidth) markMissing();
    reveal.observe(tile);

    tile.addEventListener('click', () => {
      showPhoto(tile);
      const multiple = tiles.some((other) => other !== tile && other.matches('button:enabled'));
      dialog.querySelectorAll('[data-photo-step]').forEach((button) => { button.disabled = !multiple; });
      dialog.showModal();
    });

    tile.addEventListener('pointerdown', (event) => {
      if (event.pointerType !== 'mouse' || event.button !== 0 || drag) return;
      const slot = positions[tiles.indexOf(tile)];
      drag = { tile, slot, id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    });
  });

  window.addEventListener('pointermove', (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 7) return;
    if (!drag.moved) {
      drag.moved = true;
      drag.tile.classList.add('is-dragging');
      drag.tile.setPointerCapture(event.pointerId);
    }
    const x = drag.slot.x + dx;
    const y = drag.slot.y + dy;
    move(drag.tile, x, y);
    const centerX = x + drag.tile.offsetWidth / 2;
    const centerY = y + drag.tile.offsetHeight / 2;
    let nearest = tiles.indexOf(drag.tile);
    let distance = Infinity;
    for (let index = 0; index < tiles.length; index++) {
      const slot = positions[index];
      const offset = Math.hypot(slot.x + tileWidth / 2 - centerX, slot.y + slot.height / 2 - centerY);
      if (offset < distance) {
        nearest = index;
        distance = offset;
      }
    }
    if (tiles[nearest] !== drag.tile) {
      tiles.splice(tiles.indexOf(drag.tile), 1);
      tiles.splice(nearest, 0, drag.tile);
      layout();
    }
  });

  const finishDrag = (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const { tile, moved } = drag;
    drag = undefined;
    if (!moved) return;
    tile.classList.remove('is-dragging');
    const suppressClick = (click) => click.stopImmediatePropagation();
    tile.addEventListener('click', suppressClick, true);
    setTimeout(() => tile.removeEventListener('click', suppressClick, true), 0);
    const next = tiles[tiles.indexOf(tile) + 1] ?? null;
    gallery.insertBefore(tile, next);
    layout();
  };
  window.addEventListener('pointerup', finishDrag);
  window.addEventListener('pointercancel', finishDrag);

  new ResizeObserver(layout).observe(gallery);
  layout();
});

const contributionGrid = document.querySelector('[data-contribution-user]');
if (contributionGrid) {
  const status = contributionGrid.nextElementSibling;
  const username = encodeURIComponent(contributionGrid.dataset.contributionUser);
  status.textContent = 'Loading contribution activity…';

  fetch('https://github-contributions-api.jogruber.de/v4/' + username + '?y=last')
    .then((response) => {
      if (!response.ok) throw new Error('Contribution request failed');
      return response.json();
    })
    .then(({ contributions }) => {
      if (!Array.isArray(contributions) || !contributions.length) throw new Error('No calendar data');
      const days = [...contributions].sort((first, second) => first.date.localeCompare(second.date));
      const start = new Date(days[0].date + 'T00:00:00Z');
      const end = new Date(days.at(-1).date + 'T00:00:00Z');
      const weeks = Math.floor(((end - start) / 86400000 + start.getUTCDay()) / 7) + 1;
      const fragment = document.createDocumentFragment();
      let total = 0;

      days.forEach(({ date, count, level }) => {
        const day = new Date(date + 'T00:00:00Z');
        const offset = Math.round((day - start) / 86400000) + start.getUTCDay();
        const square = document.createElement('span');
        square.className = 'contribution-day';
        square.dataset.level = level;
        square.style.gridColumn = Math.floor(offset / 7) + 1;
        square.style.gridRow = (offset % 7) + 1;
        square.title = date + ' · ' + count + (count === 1 ? ' contribution' : ' contributions');
        fragment.append(square);
        total += count;
      });

      contributionGrid.style.setProperty('--contribution-weeks', weeks);
      contributionGrid.append(fragment);
      contributionGrid.setAttribute('aria-label', total + ' GitHub contributions in the past year');
      contributionGrid.hidden = false;
      status.hidden = true;
    })
    .catch(() => {
      status.textContent = 'Calendar unavailable. View contributions using the GitHub profile link above.';
    });
}

const pilaballDetails = document.querySelector('[data-pilaball-details]');
const pilaballDialog = document.getElementById('pilaball-dialog');

if (pilaballDetails && pilaballDialog) {
  pilaballDetails.addEventListener('click', () => pilaballDialog.showModal());
  pilaballDialog.addEventListener('click', (event) => {
    if (event.target !== pilaballDialog) return;
    const bounds = pilaballDialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) pilaballDialog.close();
  });
}

document.querySelectorAll('.logo-loop').forEach((strip) => {
  strip.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    strip.setPointerCapture(event.pointerId);
    strip.classList.add('is-pressed');
  });
  const resume = () => strip.classList.remove('is-pressed');
  strip.addEventListener('pointerup', resume);
  strip.addEventListener('pointercancel', resume);
  strip.addEventListener('lostpointercapture', resume);
  strip.addEventListener('dragstart', (event) => event.preventDefault());
});

const portraitButton = document.querySelector('.hero-portrait');
const portraitViewer = document.getElementById('portrait-viewer');
if (portraitButton && portraitViewer) {
  portraitButton.addEventListener('click', () => portraitViewer.showModal());
  portraitViewer.addEventListener('click', (event) => {
    if (event.target === portraitViewer) {
      const bounds = portraitViewer.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) portraitViewer.close();
    }
  });
}
