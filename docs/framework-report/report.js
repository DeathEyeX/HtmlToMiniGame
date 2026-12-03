const filterbar = document.querySelector('.filterbar');
const filters = [...filterbar.querySelectorAll('[data-filter]')];
const cards = [...document.querySelectorAll('[data-case]')];
const count = document.querySelector('#project-count');

filterbar.hidden = false;
for (const filter of filters) {
  filter.addEventListener('click', () => {
    const category = filter.dataset.filter;
    const visible = cards.filter(card => {
      card.hidden = category !== 'all' && card.dataset.category !== category;
      return !card.hidden;
    });
    for (const button of filters) {
      button.setAttribute('aria-pressed', String(button === filter));
    }
    count.value = `${visible.length} 个项目`;
  });
}

const dialog = document.querySelector('#screenshot');
const preview = dialog.querySelector('img');
const caption = dialog.querySelector('figcaption');

for (const link of document.querySelectorAll('[data-shot]')) {
  link.addEventListener('click', event => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !dialog.showModal) return;
    event.preventDefault();
    const shot = link.querySelector('img');
    preview.src = link.href;
    preview.alt = shot.alt;
    caption.textContent = shot.alt;
    dialog.showModal();
  });
}

dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const bounds = dialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
});
