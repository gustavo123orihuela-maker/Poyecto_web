// ==========================================================================
// landing.js — Atsiri
// Maneja: productos destacados editables, imágenes editables en todo el
// sitio (guardadas en localStorage del navegador) y comportamientos del header.
// ==========================================================================

document.addEventListener('DOMContentLoaded', () => {
  initHeaderScroll();
  initMobileMenu();
  initEditableImages();
  initProducts();
});

/* ---------------------------------------------------------------------- */
/* Header: fondo sólido al hacer scroll                                    */
/* ---------------------------------------------------------------------- */
function initHeaderScroll() {
  const header = document.getElementById('siteHeader');
  if (!header) return;
  const onScroll = () => {
    header.classList.toggle('scrolled', window.scrollY > 40);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

/* ---------------------------------------------------------------------- */
/* Menú móvil                                                              */
/* ---------------------------------------------------------------------- */
function initMobileMenu() {
  const btn = document.getElementById('mobileMenuBtn');
  const nav = document.getElementById('mainNav');
  if (!btn || !nav) return;
  btn.addEventListener('click', () => {
    nav.classList.toggle('mobile-open');
    btn.classList.toggle('open');
  });
}

/* ---------------------------------------------------------------------- */
/* Imágenes generales (hero, comunidad, colecciones, etc.)                 */
/* Cada <img> trae su src escrito directo en el HTML (carpeta imagenes/).  */
/* Esta función solo decide si mostrar la foto o el estado vacío/placeholder. */
/* ---------------------------------------------------------------------- */
function initEditableImages() {
  document.querySelectorAll('.editable-image[data-image-key]').forEach(container => {
    renderEditableImage(container);
  });
}

function renderEditableImage(container) {
  const img = container.querySelector('.editable-image-img');
  const placeholder = container.querySelector('.editable-image-placeholder');
  if (!img || !placeholder) return;

  if (img.getAttribute('src')) {
    img.style.display = 'block';
    placeholder.style.display = 'none';
    img.onerror = () => {
      // Si el archivo no existe o el nombre no coincide, mostramos el estado vacío
      img.style.display = 'none';
      placeholder.style.display = 'flex';
    };
  } else {
    img.style.display = 'none';
    placeholder.style.display = 'flex';
  }
}

/* ---------------------------------------------------------------------- */
/* Productos Destacados                                                    */
/* ---------------------------------------------------------------------- */
const DEFAULT_PRODUCTS = [
  { id: 'p1', name: 'Chaquiras', category: 'Textilería tradicional',   price: '320', image: 'imagenes/Chaquiras.jpeg' },
  { id: 'p2', name: 'Corona',  category: 'Textilería tradicional',   price: '90', image: 'imagenes/Corona.jpeg' },
  { id: 'p3', name: 'Cushmas',     category: 'Textilería tradicional', price: '120', image: 'imagenes/Cushmas.jpeg' },
  { id: 'p4', name: 'Ikeni',    category: 'Bisuteria',    price: '90', image: 'imagenes/Ikeni.jpeg' },
  { id: 'p5', name: 'Tallado madera', category: 'Tallados', price: '220', image: 'imagenes/Tallados_en_madera.jpeg' },
  { id: 'p6', name: 'Tsarato',       category: 'Objetos', price: '30', image: 'imagenes/Tsarato.jpeg' },
];

function initProducts() {
  renderProducts();
}

function renderProducts() {
  const products = DEFAULT_PRODUCTS;
  const container = document.getElementById('productsScroll');
  if (!container) return;

  container.innerHTML = products.map(p => `
    <div class="product-card" data-id="${p.id}">
      <div class="product-image-wrap editable-image" data-product-id="${p.id}">
        <div class="editable-image-placeholder">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M4 17l4.5-5.5a2 2 0 013.1 0L16 17M13.5 12.5l1.9-2.3a2 2 0 013.1 0L21 14"/><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.6"/></svg>
          <span>Agregar foto</span>
        </div>
        <img class="editable-image-img" ${p.image ? `src="${escapeHtml(p.image)}"` : ''} alt="${escapeHtml(p.name)}" style="${p.image ? 'display:block;' : 'display:none;'}">
      </div>
      <div class="product-info">
        <span class="product-category">${escapeHtml(p.category)}</span>
        <h3 class="product-name">${escapeHtml(p.name)}</h3>
        <p class="product-price"><strong>S/ ${escapeHtml(p.price)}</strong></p>
      </div>
    </div>
  `).join('');

  // Estado vacío si el archivo de la foto no existe o no carga
  container.querySelectorAll('.product-image-wrap').forEach(wrap => {
    const img = wrap.querySelector('.editable-image-img');
    const placeholder = wrap.querySelector('.editable-image-placeholder');
    if (img.getAttribute('src')) {
      placeholder.style.display = 'none';
      img.onerror = () => { img.style.display = 'none'; placeholder.style.display = 'flex'; };
    } else {
      placeholder.style.display = 'flex';
    }
  });
}

/* ---------------------------------------------------------------------- */
/* Utilidad: evitar inyección de HTML al mostrar texto ingresado           */
/* ---------------------------------------------------------------------- */
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str == null ? '' : String(str);
  return div.innerHTML;
}