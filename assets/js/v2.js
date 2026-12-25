// Scroll Reveal Observer
const revealElements = document.querySelectorAll('[data-reveal]');
if ('IntersectionObserver' in window) {
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
  );
  revealElements.forEach((el) => revealObserver.observe(el));
} else {
  revealElements.forEach((el) => el.classList.add('is-visible'));
}

// Floating Sticky Nav Bar on Scroll
const stickyBar = document.getElementById('v2StickyNav');
const backToTopBtn = document.getElementById('v2BackToTop');

window.addEventListener('scroll', () => {
  const y = window.scrollY;
  if (stickyBar) {
    if (y > 520) {
      stickyBar.classList.remove('-translate-y-24', 'opacity-0', 'pointer-events-none');
    } else {
      stickyBar.classList.add('-translate-y-24', 'opacity-0', 'pointer-events-none');
    }
  }
  if (backToTopBtn) {
    if (y > 400) {
      backToTopBtn.classList.remove('translate-y-20', 'opacity-0', 'pointer-events-none');
    } else {
      backToTopBtn.classList.add('translate-y-20', 'opacity-0', 'pointer-events-none');
    }
  }
});

// Active Section Highlight for Sticky Nav Pills
const navLinks = document.querySelectorAll('.v2-section-link');
const sections = document.querySelectorAll('section[id]');

if ('IntersectionObserver' in window && navLinks.length && sections.length) {
  const sectionObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const id = entry.target.getAttribute('id');
          navLinks.forEach((link) => {
            const href = link.getAttribute('href');
            if (href === `#${id}`) {
              link.classList.add('bg-white', 'text-[#120D0B]');
              link.classList.remove('text-white/75', 'hover:text-white');
            } else {
              link.classList.remove('bg-white', 'text-[#120D0B]');
              link.classList.add('text-white/75', 'hover:text-white');
            }
          });
        }
      });
    },
    { rootMargin: '-35% 0px -55% 0px' }
  );
  sections.forEach((sec) => sectionObserver.observe(sec));
}

// Mobile Menu Toggle
const mobileMenuBtn = document.getElementById('v2MobileMenuBtn');
const mobileMenuClose = document.getElementById('v2MobileMenuClose');
const mobileMenu = document.getElementById('v2MobileMenu');

function closeMobileMenu() {
  if (!mobileMenu) return;
  mobileMenu.classList.add('opacity-0', 'pointer-events-none');
  document.body.style.overflow = '';
}

if (mobileMenuBtn && mobileMenu) {
  mobileMenuBtn.addEventListener('click', () => {
    mobileMenu.classList.remove('opacity-0', 'pointer-events-none');
    document.body.style.overflow = 'hidden';
  });
}

if (mobileMenuClose) {
  mobileMenuClose.addEventListener('click', closeMobileMenu);
}

document.querySelectorAll('#v2MobileMenu a[href^="#"]').forEach((link) => {
  link.addEventListener('click', closeMobileMenu);
});

// Modals Logic
window.openModal = function (id) {
  const modal = document.getElementById(id);
  if (modal) {
    modal.classList.remove('opacity-0', 'pointer-events-none');
    const inner = modal.querySelector('.v2-modal-panel');
    if (inner) inner.classList.remove('scale-95');
    document.body.style.overflow = 'hidden';
  }
};

window.closeModal = function (id) {
  const modal = document.getElementById(id);
  if (modal) {
    modal.classList.add('opacity-0', 'pointer-events-none');
    const inner = modal.querySelector('.v2-modal-panel');
    if (inner) inner.classList.add('scale-95');
    document.body.style.overflow = '';
  }
};

window.closeModalOutside = function (event, id) {
  if (event.target.id === id) {
    window.closeModal(id);
  }
};

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    closeMobileMenu();
    document.querySelectorAll('.v2-modal-backdrop:not(.opacity-0)').forEach((modal) => {
      window.closeModal(modal.id);
    });
  }
});

// Service Card Click -> Pre-select Checkbox & Smooth Scroll to Contact
window.selectServiceAndScroll = function (serviceValue) {
  const checkbox = document.querySelector(`input[name="servicios"][value="${serviceValue}"]`);
  if (checkbox) {
    checkbox.checked = true;
  }
  const contact = document.getElementById('contact');
  if (contact) {
    contact.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
};

// Netlify Form AJAX Submit Handler
const v2Form = document.querySelector('form[name="contacto"]');
if (v2Form) {
  v2Form.addEventListener('submit', function (e) {
    e.preventDefault();
    const submitBtn = v2Form.querySelector('button[type="submit"]');
    const labelSpan = submitBtn.querySelector('.v2-submit-label');
    const originalText = labelSpan ? labelSpan.textContent : submitBtn.textContent;

    if (labelSpan) labelSpan.textContent = 'ENVIANDO...';
    submitBtn.disabled = true;
    submitBtn.classList.add('opacity-80', 'cursor-not-allowed');

    const formData = new FormData(v2Form);

    fetch('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(formData).toString(),
    })
      .then(() => {
        if (typeof window.gtag === 'function') {
          window.gtag('event', 'generate_lead', {
            event_category: 'Contacto',
            event_label: 'Envio Formulario Portfolio V2',
            form_name: 'contacto',
            language: 'es',
          });
        }
        if (labelSpan) labelSpan.textContent = '¡MENSAJE ENVIADO!';
        submitBtn.classList.remove('v2-btn-orange');
        submitBtn.style.backgroundColor = '#16A34A';
        v2Form.reset();

        setTimeout(() => {
          if (labelSpan) labelSpan.textContent = originalText;
          submitBtn.style.backgroundColor = '';
          submitBtn.classList.add('v2-btn-orange');
          submitBtn.disabled = false;
          submitBtn.classList.remove('opacity-80', 'cursor-not-allowed');
        }, 4500);
      })
      .catch(() => {
        if (labelSpan) labelSpan.textContent = 'ERROR AL ENVIAR — REINTENTAR';
        submitBtn.style.backgroundColor = '#DC2626';
        setTimeout(() => {
          if (labelSpan) labelSpan.textContent = originalText;
          submitBtn.style.backgroundColor = '';
          submitBtn.disabled = false;
          submitBtn.classList.remove('opacity-80', 'cursor-not-allowed');
        }, 4500);
      });
  });
}
