import type { HudControlBounds } from '../../../../src/framework/ui/PixiHud';
import type { Game } from '../Game/Game';
import type { FolioAssetTransport } from '../Game/Host';
import { folioWindow } from './Environment';

declare const GAME_RUNTIME_ASSET_URL: string | undefined;

export type PanelControl = HudControlBounds & { activate(): void };
type Row = { text: string; heading?: boolean; disabled?: boolean; element?: HTMLElement };

const navigationNames: Record<string, string> = {
  home: 'Home', options: 'Options', controls: 'Controls', achievements: 'Achievements',
  circuit: 'Circuit', whispers: 'Whispers', behindTheScene: 'Behind the scene'
};

function textOf(element: Node): string {
  if (element.nodeType === 1 && (element as Element).matches('img, svg, .tooltip, .is-xbox')) return '';
  if (element.nodeType === 3) return element.textContent ?? '';
  if (element.nodeName === 'BR') return ' ';
  return Array.from(element.childNodes, textOf).join('');
}

const cleanText = (element: Node) => textOf(element).replace(/\s+/g, ' ').trim();
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function createFolioPanels(game: Game, assets: FolioAssetTransport, ctx: CanvasRenderingContext2D) {
  const { menu, modals } = game;
  const menuTrigger = game.domElement.querySelector<HTMLElement>('.js-menu-trigger')!;
  const mapTrigger = game.domElement.querySelector<HTMLElement>('.js-map-trigger')!;
  const images = new Map<string, HTMLImageElement>();
  const requestedImages = new Set<string>();
  let imageRevision = 0;
  let scroll = 0;
  let maxScroll = 0;
  let previousPage = '';
  let currentControls: PanelControl[] = [];

  function loadImage(path: string) {
    if (requestedImages.has(path)) return;
    requestedImages.add(path);
    const extension = typeof GAME_RUNTIME_ASSET_URL !== 'undefined' && GAME_RUNTIME_ASSET_URL ? 'png' : 'jpg';
    void assets.loadImage(`ui/${path}.${extension}`).then(image => {
      images.set(path, image);
      imageRevision++;
    }).catch(error => {
      requestedImages.delete(path);
      console.warn('[Folio] Panel image unavailable', path, error);
    });
  }

  function currentPanel() {
    if (modals.current?.isOpen) {
      const { name, element } = modals.current;
      return { key: `modal/${name}`, name: String(name), element: element as HTMLElement, modal: true };
    }
    if (menu.current?.isOpen) {
      const { name, contentElement, tabs } = menu.current;
      return { key: `menu/${name}/${tabs?.items.current?.name ?? ''}`, name: String(name), element: contentElement as HTMLElement, modal: false };
    }
  }

  function activates(element: HTMLElement) {
    if (element.tagName === 'A') {
      const url = element.getAttribute('href');
      if (url && /^https?:\/\//i.test(url)) folioWindow.open(url, '_blank');
    } else if (element.tagName === 'INPUT') {
      const field = element as HTMLInputElement;
      wx.showModal({
        title: field.placeholder || 'Edit',
        editable: true,
        content: field.value,
        success: result => {
          if (!result.confirm) return;
          const limit = Number(field.getAttribute('maxlength'));
          field.value = (result.content ?? '').slice(0, limit > 0 ? limit : undefined);
          field.dispatchEvent(new field.ownerDocument.defaultView!.Event('input', { bubbles: true }));
        }
      });
    } else if (element.matches('form .submit')) {
      const form = element.closest('form');
      form?.dispatchEvent(new element.ownerDocument.defaultView!.Event('submit', { bubbles: true, cancelable: true }));
    } else {
      element.click();
    }
  }

  function getRows(root: HTMLElement): Row[] {
    const rows: Row[] = [];
    function walk(node: HTMLElement) {
      if (node.hidden || node.style.display === 'none' || node.matches('svg, img, .tooltip, .js-close')
        || (node.matches('.online-element') && !game.server.connected)
        || (node.matches('.offline-element') && game.server.connected)
        || (node.matches('.js-tabs-content-item, .js-flag-select, .js-no-result') && !node.matches('.is-active, .is-visible'))) return;

      if (node.matches('button, a, input, .js-flag-button, .choice, .js-flag-close, .js-flag-remove')) {
        const fallback = node.matches('.js-audio-toggle') ? (game.audio.mute.active ? 'Sound off' : 'Sound on')
          : node.matches('.js-flag-button') ? 'Select country'
          : node.matches('.js-flag-close') ? 'Close country list'
          : node.matches('.js-flag-remove') ? 'Clear country' : node.dataset.name;
        const label = node.tagName === 'INPUT'
          ? (node as HTMLInputElement).value || (node as HTMLInputElement).placeholder
          : cleanText(node) || fallback;
        if (label) rows.push({ text: label, element: node, disabled: node.matches('.is-disabled, .is-locked, [disabled]') });
        return;
      }
      if (node.matches('tr') && !node.querySelector('button, a, input')) {
        const text = Array.from(node.children, cleanText).filter(Boolean).join('  ·  ');
        if (text) rows.push({ text });
        return;
      }
      if (node.matches('td') && node.querySelector('button, input')) {
        Array.from(node.children).forEach(child => walk(child as HTMLElement));
      } else if (node.matches('p, li, .title, .your-time, td') || !node.children.length) {
        const text = cleanText(node);
        if (text) rows.push({ text, heading: node.matches('.title, .your-time') });
        node.querySelectorAll<HTMLElement>('a').forEach(walk);
      } else {
        Array.from(node.children).forEach(child => walk(child as HTMLElement));
      }
    }
    walk(root);
    return rows;
  }

  function wrap(text: string, width: number) {
    const lines: string[] = [];
    let line = '';
    for (const word of text.split(' ')) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(candidate).width > width) {
        lines.push(line);
        line = word;
      } else line = candidate;
    }
    if (line) lines.push(line);
    return lines;
  }

  function frame() {
    const panel = currentPanel();
    const roaming = game.reveal.step >= 1 && !game.inputs.filters.has('cinematic');
    const notification = panel ? undefined : game.notifications?.current?.element;
    const rows = panel && panel.name !== 'map' ? getRows(panel.element) : [];
    const period = game.dayCycles.intervalEvents.get('night').inInterval ? 'night' : 'day';
    if (panel?.key !== previousPage) {
      scroll = 0;
      if (panel?.name === 'map') {
        loadImage('map/map-day');
        loadImage('map/map-night');
      } else if (panel && !panel.modal && navigationNames[panel.name]) {
        loadImage(`previews/${panel.name}`);
      }
      previousPage = panel?.key ?? '';
    }
    const marker = panel?.name === 'map' ? game.map.player.element.style : undefined;
    const key = JSON.stringify([panel?.key, roaming, notification && cleanText(notification), scroll, imageRevision,
      panel?.name === 'map' ? [period, marker?.left, marker?.top, marker?.transform] : rows.map(row => [row.text, row.disabled])]);
    return { panel, roaming, notification, rows, period, key };
  }

  function draw(state: ReturnType<typeof frame>, width: number, height: number, safeArea?: ReturnType<typeof wx.getSystemInfoSync>['safeArea']) {
    const { panel, roaming, notification, rows, period } = state;
    currentControls = [];
    maxScroll = 0;
    const left = Math.max(10, (safeArea?.left ?? 0) + 10);
    const right = Math.min(width, safeArea?.right ?? width) - 10;
    const top = Math.max(12, (safeArea?.top ?? 0) + 10);
    const bottom = Math.min(height, safeArea?.bottom ?? height) - 10;
    const button = (id: string, label: string, x: number, y: number, w: number, h: number, element: HTMLElement,
      selected = false, size = 15) => {
      ctx.fillStyle = selected ? '#823a57' : '#44253a';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#fff6ed';
      ctx.font = `700 ${size}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x + w / 2, y + h / 2, w - 12);
      currentControls.push({ id, label, x, y, width: w, height: h, activate: () => activates(element) });
    };
    if (!panel) {
      if (roaming) {
        button('menu', 'Menu', left, top, 57, 40, menuTrigger);
        button('map', 'Map', left + 63, top, 53, 40, mapTrigger);
      }
      if (notification) {
        const title = notification.querySelector('.title');
        button('notification', cleanText(title ?? notification), left, top + 48, Math.min(250, right - left), 38, notification);
      }
      return currentControls;
    }

    ctx.fillStyle = '#20141eed';
    ctx.fillRect(0, 0, width, height);
    const close = panel.modal
      ? panel.element.querySelector<HTMLElement>('.js-close')!
      : menu.element.querySelector<HTMLElement>('.js-close')!;
    const title = panel.modal ? ({ map: 'Map', discord: 'Discord', 'circuit-end': 'Race result' }[panel.name] ?? panel.name)
      : navigationNames[panel.name] ?? panel.name;
    ctx.font = '700 24px sans-serif';
    ctx.fillStyle = '#fff6ed';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, left + 4, top + 22, right - left - 60);
    button('panel-close', '×', right - 44, top, 44, 44, close, false, 25);
    let contentTop = top + 54;
    if (!panel.modal) {
      const items = [...menu.items.values()];
      const columns = right - left > 550 ? items.length : 4;
      const w = (right - left) / columns;
      items.forEach((item, i) => button(`menu-${item.name}`, navigationNames[item.name] ?? item.name,
        left + (i % columns) * w, contentTop + Math.floor(i / columns) * 38, w - 4, 34,
        item.navigationElement, item === menu.current, 13));
      contentTop += Math.ceil(items.length / columns) * 38 + 10;
      const preview = images.get(`previews/${panel.name}`);
      if (preview && bottom - contentTop > 260) {
        const w = right - left;
        const h = Math.min(124, Math.round(w * 0.34));
        const sourceHeight = Math.min(preview.height, preview.width * h / w);
        ctx.drawImage(preview, 0, (preview.height - sourceHeight) / 2, preview.width, sourceHeight, left, contentTop, w, h);
        contentTop += h + 10;
      }
    }

    if (panel.name === 'map') {
      const size = Math.max(1, Math.min(right - left, bottom - contentTop));
      const x = (width - size) / 2;
      const y = contentTop + (bottom - contentTop - size) / 2;
      const image = images.get(`map/map-${period}`) ?? images.get(`map/map-${period === 'day' ? 'night' : 'day'}`);
      ctx.fillStyle = '#38283d';
      ctx.fillRect(x, y, size, size);
      if (image) ctx.drawImage(image, x, y, size, size);
      panel.element.querySelectorAll<HTMLElement>('.location').forEach(pin => {
        const px = x + size * parseFloat(pin.style.left) / 100;
        const py = y + size * parseFloat(pin.style.top) / 100;
        const name = cleanText(pin);
        const w = Math.min(size * 0.28, Math.max(43, name.length * 6 + 12));
        button(`map-pin-${name}`, name, clamp(px - w / 2, x, x + size - w),
          clamp(py - 10, y, y + size - 24), w, 24, pin, false, 11);
      });
      const pose = game.map.worldToMap(game.player.position);
      ctx.save();
      ctx.translate(x + pose.x * size, y + pose.y * size);
      ctx.rotate(-game.physicalVehicle.yRotation);
      ctx.fillStyle = '#fff3a0';
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-6, 5);
      ctx.lineTo(-6, -5);
      ctx.fill();
      ctx.restore();
      return currentControls;
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(left, contentTop, right - left, bottom - contentTop);
    ctx.clip();
    let cursor = contentTop + 2 - scroll;
    rows.forEach((row, index) => {
      if (index === 0 && row.heading && row.text === title) return;
      const inset = 10;
      const available = right - left - inset * 2;
      if (row.element && !row.disabled) {
        if (cursor + 36 > contentTop && cursor < bottom) {
          button(`${panel.key}/${index}`, row.text, left + inset, cursor, available, 36, row.element);
          // Only the visible part of a scrolled button can receive touch.
          const control = currentControls[currentControls.length - 1];
          control.y = Math.max(contentTop, cursor);
          control.height = Math.min(bottom, cursor + 36) - control.y;
        }
        cursor += 44;
      } else {
        ctx.font = row.heading ? '700 19px sans-serif' : '16px sans-serif';
        ctx.fillStyle = row.disabled ? '#cab7c3' : '#fff6ed';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const lines = wrap(row.text, available);
        lines.forEach(line => {
          ctx.fillText(line, left + inset, cursor + 11, available);
          cursor += 23;
        });
        cursor += 8;
      }
    });
    maxScroll = Math.max(0, cursor + scroll - bottom);
    ctx.restore();
    return currentControls;
  }

  return {
    frame, draw,
    scrollBy(delta: number) { scroll = clamp(scroll + delta, 0, maxScroll); }
  };
}
