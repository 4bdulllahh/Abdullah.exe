/** Follows the mouse and grows over anything clickable. Touch devices keep their own pointer. */
export function initCursor() {
  const cursor = document.getElementById('cursor');
  if (!cursor || window.matchMedia('(hover: none)').matches) return;

  document.addEventListener('mousemove', (event) => {
    cursor.style.left = `${event.clientX}px`;
    cursor.style.top = `${event.clientY}px`;
    cursor.style.transform = 'translate(-50%, -50%)';
  });
  document.addEventListener('mouseover', (event) => {
    const over =
      event.target instanceof Element && event.target.closest('.cursor-hover, a, button, input, textarea');
    cursor.classList.toggle('is-active', Boolean(over));
  });
}
