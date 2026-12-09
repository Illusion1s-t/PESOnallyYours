/** Login page — UI only, fake success */
import { store } from '../store.js';
import { navigate } from '../router.js';
import { escapeHTML } from '../lib/format.js';
import { toast } from '../components/Toast.js';

export const Login = {
  render() {
    return `
      <div class="auth-page">
        <div class="card auth-card">
          <div class="auth-header">
            <h1 class="auth-title">Welcome Back</h1>
            <p class="auth-subtitle">Sign in to your PESOnally Yours account</p>
          </div>
          <form class="auth-form" id="login-form" novalidate>
            <div class="input-wrapper">
              <label class="input-label" for="email">Email</label>
              <input type="email" class="input" id="email" name="email" placeholder="you@example.com" required autocomplete="email">
            </div>
            <div class="input-wrapper">
              <label class="input-label" for="password">Password</label>
              <input type="password" class="input" id="password" name="password" placeholder="••••••••" required autocomplete="current-password">
            </div>
            <button type="submit" class="btn btn-primary btn-lg" style="width: 100%; margin-top: var(--space-2);">Sign In</button>
          </form>
          <p class="auth-footer">Don't have an account? <a href="#/register">Create one</a></p>
          <p class="auth-footer" style="margin-top: var(--space-3); font-size: 0.75rem; color: var(--color-fg-subtle);">Demo: any email / any password</p>
        </div>
      </div>
    `;
  },

  mount(root) {
    const form = root.querySelector('#login-form');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = form.email.value.trim();
      const password = form.password.value;

      if (!email || !password) {
        toast.error('Please enter both email and password');
        return;
      }

      // Fake success - in real app would validate credentials
      store.user.name = email.split('@')[0];
      store.user.email = email;
      store._notify();

      toast.success('Welcome back!');
      setTimeout(() => navigate('#/groups'), 500);
    });
  },
};