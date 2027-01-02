import { h } from './dom';

/** One dialog for everything: a card on a desktop, a bottom sheet on a phone. */
let open: HTMLDialogElement | null = null;

export function openSheet(
  title: string,
  build: (close: () => void) => Node[],
  options: { className?: string; onClose?: () => void } = {},
): void {
  open?.close();
  const close = () => dialog.close();
  const heading = h('h2', { id: 'sheet-title', tabindex: '-1' }, title);
  const dialog = h(
    'dialog',
    { class: `sheet ${options.className ?? ''}`, 'aria-labelledby': 'sheet-title' },
    h(
      'div',
      { class: 'sheet-head' },
      heading,
      h('button', { type: 'button', class: 'pill', onclick: close }, 'Done'),
    ),
    ...build(close),
  );
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) close(); // the backdrop
  });
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (open === dialog) open = null;
    options.onClose?.();
  });
  document.body.append(dialog);
  open = dialog;
  dialog.showModal();
  (dialog.querySelector<HTMLElement>('[aria-pressed="true"]') ?? heading).focus();
}

/** A row of big choices where a single tap picks and closes. */
export function choices<T>(
  items: { value: T; label: string; note?: string }[],
  current: T,
  pick: (value: T) => void,
  className = '',
): HTMLElement {
  return h(
    'div',
    { class: `choices ${className}` },
    ...items.map((item) =>
      h(
        'button',
        {
          type: 'button',
          class: 'choice',
          'aria-pressed': String(item.value === current),
          onclick: () => pick(item.value),
        },
        h('span', { class: 'choice-label' }, item.label),
        item.note ? h('span', { class: 'choice-note' }, item.note) : null,
      ),
    ),
  );
}
