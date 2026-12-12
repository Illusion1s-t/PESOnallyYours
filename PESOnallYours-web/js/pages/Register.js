/** Register page — UI only, fake success */
import { store } from '../store.js';
import { navigate } from '../router.js';
import { escapeHTML } from '../lib/format.js';
import { toast } from '../components/Toast.js';

export const Register = {
  render() {
    return `
      <div class="auth-page">
        <div class="card auth-card">
          <div class="auth-header">
            <img class="auth-logo" src="assets/logo.svg" alt="PESOnally Yours" width="56" height="56">
            <h1 class="auth-title">Create Account</h1>
            <p class="auth-subtitle">Join PESOnally Yours and start tracking together</p>
          </div>
          <form class="auth-form" id="register-form" novalidate>
            <div class="input-wrapper">
              <label class="input-label" for="name">Name</label>
              <input type="text" class="input" id="name" name="name" placeholder="Juan Dela Cruz" required autocomplete="name">
            </div>
            <div class="input-wrapper">
              <label class="input-label" for="email">Email</label>
              <input type="email" class="input" id="email" name="email" placeholder="you@example.com" required autocomplete="email">
            </div>
            <div class="input-wrapper">
              <label class="input-label" for="password">Password</label>
              <input type="password" class="input" id="password" name="password" placeholder="••••••••" required minlength="6" autocomplete="new-password">
              <span class="input-hint">At least 6 characters</span>
            </div>
            <div class="input-wrapper">
              <label class="input-label" for="confirmPassword">Confirm Password</label>
              <input type="password" class="input" id="confirmPassword" name="confirmPassword" placeholder="••••••••" required autocomplete="new-password">
            </div>
            <button type="submit" class="btn btn-primary btn-lg" style="width: 100%; margin-top: var(--space-2);">Create Account</button>
          </form>
          <p class="auth-footer">Already have an account? <a href="#/login">Sign in</a></p>
        </div>
      </div>
    `;
  },

  mount(root) {
    const form = root.querySelector('#register-form');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = form.name.value.trim();
      const email = form.email.value.trim();
      const password = form.password.value;
      const confirmPassword = form.confirmPassword.value;

      if (!name || !email || !password || !confirmPassword) {
        toast.error('Please fill in all fields');
        return;
      }

      if (password !== confirmPassword) {
        toast.error('Passwords do not match');
        return;
      }

      if (password.length < 6) {
        toast.error('Password must be at least 6 characters');
        return;
      }

      // Fake success
      store.user.name = name;
      store.user.email = email;
      store._notify();

      toast.success('Account created!');
      setTimeout(() => navigate('#/groups'), 500);
    });
  },
};