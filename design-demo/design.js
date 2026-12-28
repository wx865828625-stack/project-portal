'use strict';

const filters = document.querySelectorAll('#industries .fbtn');
const cards = document.querySelectorAll('#industries .ind-card');
for (const filter of filters) {
  filter.addEventListener('click', () => {
    const selected = filter.dataset.k;
    for (const item of filters) {
      item.classList.toggle('on', item === filter);
      item.setAttribute('aria-pressed', String(item === filter));
    }
    for (const card of cards) {
      card.hidden = selected !== 'all' && card.dataset.name !== selected;
    }
    if (selected !== 'all') document.getElementById('industries').scrollIntoView({block: 'start'});
  });
}
