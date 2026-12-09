/** Onboarding page — 3 slides with swipe/track navigation */
import { store } from '../store.js';
import { navigate } from '../router.js';
import { escapeHTML } from '../lib/format.js';

const SLIDES = [
  {
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>`,
    title: 'Track Together',
    text: 'Share expenses, budgets, and goals with your household or group. Everyone sees the full picture in real time.',
  },
  {
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`,
    title: 'Build Habits',
    text: 'Join financial literacy challenges, earn badges, and build streaks. Learn by doing — not just reading.',
  },
  {
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    title: 'Stay in Sync',
    text: 'Recurring bills, shared budgets, and monthly reports keep everyone aligned. No more surprise expenses.',
  },
];

let currentSlide = 0;
let track = null;

export const Onboarding = {
  render() {
    return `
      <div class="onboarding">
        <button class="onboarding-skip" data-action="skip">Skip</button>
        <div class="onboarding-track" id="onboarding-track">
          ${SLIDES.map((slide, i) => `
            <div class="onboarding-slide" data-index="${i}">
              <div class="onboarding-slide-content">
                <div class="onboarding-slide-icon">${slide.icon}</div>
                <h1 class="onboarding-slide-title">${escapeHTML(slide.title)}</h1>
                <p class="onboarding-slide-text">${escapeHTML(slide.text)}</p>
              </div>
            </div>
          `).join('')}
        </div>
        <div class="onboarding-dots" role="tablist" aria-label="Onboarding steps">
          ${SLIDES.map((_, i) => `
            <button class="onboarding-dot ${i === 0 ? 'active' : ''}" role="tab" aria-selected="${i === 0}" aria-label="Slide ${i + 1}" data-index="${i}"></button>
          `).join('')}
        </div>
        <footer class="onboarding-footer">
          <button class="btn btn-primary onboarding-next" id="onboarding-next">Next</button>
          <p class="onboarding-login-link">Already have an account? <a href="#/login">Log in</a></p>
        </footer>
      </div>
    `;
  },

  mount(root) {
    track = root.querySelector('#onboarding-track');
    const nextBtn = root.querySelector('#onboarding-next');
    const dots = root.querySelectorAll('.onboarding-dot');

    // Skip button (top-right)
    root.querySelector('[data-action="skip"]')?.addEventListener('click', () => {
      navigate('/login');
    });

    // Next button
    nextBtn.addEventListener('click', () => {
      if (currentSlide < SLIDES.length - 1) {
        goToSlide(currentSlide + 1);
      } else {
        finishOnboarding();
      }
    });

    // Dot navigation
    dots.forEach(dot => {
      dot.addEventListener('click', () => {
        goToSlide(parseInt(dot.dataset.index, 10));
      });
    });

    // Keyboard navigation
    root.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' && currentSlide < SLIDES.length - 1) {
        goToSlide(currentSlide + 1);
      } else if (e.key === 'ArrowLeft' && currentSlide > 0) {
        goToSlide(currentSlide - 1);
      } else if (e.key === 'Enter' && document.activeElement === nextBtn) {
        if (currentSlide < SLIDES.length - 1) {
          goToSlide(currentSlide + 1);
        } else {
          finishOnboarding();
        }
      }
    });

    // Touch swipe support
    let startX = 0;
    track.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; }, { passive: true });
    track.addEventListener('touchend', (e) => {
      const endX = e.changedTouches[0].clientX;
      const diff = startX - endX;
      if (Math.abs(diff) > 50) {
        if (diff > 0 && currentSlide < SLIDES.length - 1) goToSlide(currentSlide + 1);
        else if (diff < 0 && currentSlide > 0) goToSlide(currentSlide - 1);
      }
    }, { passive: true });
  },

  unmount() {
    currentSlide = 0;
  },
};

function goToSlide(index) {
  currentSlide = index;
  if (track) {
    track.style.transform = `translateX(-${index * 100}%)`;
  }
  document.querySelectorAll('.onboarding-dot').forEach((dot, i) => {
    dot.classList.toggle('active', i === index);
    dot.setAttribute('aria-selected', i === index);
  });
  const nextBtn = document.querySelector('#onboarding-next');
  if (nextBtn) {
    nextBtn.textContent = index === SLIDES.length - 1 ? 'Get Started' : 'Next';
  }
}

function finishOnboarding() {
  // Mark onboarding as complete (in real app, would set a flag)
  navigate('#/login');
}