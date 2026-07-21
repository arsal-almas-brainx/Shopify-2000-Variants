import { morph } from '@theme/morph';

/**
 * <combined-product-selector>
 *
 * A dropdown whose options are product URLs. Selecting one loads that product's
 * page (which uses the same combined PDP template) and morphs the current <main>
 * into the fetched <main>, giving an instant, SPA-like "switch model" experience.
 *
 * The native `variant-picker` inside <main> re-renders with the newly selected
 * product's options, so add-to-cart and inventory remain fully native. If anything
 * goes wrong (network error, unexpected markup), we fall back to a hard navigation.
 */
class CombinedProductSelector extends HTMLElement {
  /** @type {HTMLSelectElement | null} */
  #select = null;

  /** @type {AbortController | undefined} */
  #abortController;

  connectedCallback() {
    this.#select = this.querySelector('select');
    this.#select?.addEventListener('change', this.#onChange);
  }

  disconnectedCallback() {
    this.#select?.removeEventListener('change', this.#onChange);
    this.#abortController?.abort();
  }

  #onChange = async () => {
    const select = this.#select;
    const url = select?.value;
    if (!select || !url) return;

    // Don't reload the product we're already on.
    if (url.split('?')[0] === window.location.pathname.split('?')[0]) return;

    this.#abortController?.abort();
    this.#abortController = new AbortController();

    select.setAttribute('aria-busy', 'true');
    this.setAttribute('loading', '');

    try {
      const response = await fetch(url, { signal: this.#abortController.signal });
      if (!response.ok) throw new Error(`Request failed: ${response.status}`);

      const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
      const currentMain = document.querySelector('main');
      const newMain = doc.querySelector('main');

      if (!currentMain || !newMain) throw new Error('Missing <main> in document');

      history.pushState({}, '', url);
      morph(currentMain, newMain);
      currentMain.scrollIntoView({ block: 'start' });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      // Robust fallback: a normal navigation always works.
      window.location.assign(url);
    } finally {
      this.removeAttribute('loading');
      this.#select?.removeAttribute('aria-busy');
    }
  };
}

if (!customElements.get('combined-product-selector')) {
  customElements.define('combined-product-selector', CombinedProductSelector);
}
