import { api } from '../api.js';
import {
  dropdown,
  formatDate,
  fullName,
  initials,
  input,
  serializeForm,
  submit,
  toast,
} from '../components.js';
import { state } from '../state.js';
import { status } from '../ui.js';

export function profilePage() {
  const u = state.user;
  return `<div class="two-col"><section class="card"><div class="profile-head"><span class="avatar ${u.avatar}">${initials(u)}</span><div><h2>${fullName(u)}</h2><p>${u.role === 'admin' ? 'Administrator' : 'Personal account'} · Customer NX-${u.id}</p></div>${status(u.status)}</div><form id="profile-form"><div class="field-grid">${input('First name', 'first_name', u.first_name, 'text', true, 'maxlength="60"')}${input('Last name', 'last_name', u.last_name, 'text', true, 'maxlength="60"')}</div><div class="field-grid section-gap">${input('Email address', 'email', u.email, 'email', true, 'maxlength="254"')}${input('Phone number', 'phone', u.phone, 'tel', false, 'maxlength="120"')}</div><h3 class="section-gap split-heading">Home address</h3>${input('Street and number', 'street', u.street, 'text', false, 'maxlength="120"')}<div class="field-grid">${input('Postal code', 'postcode', u.postcode, 'text', false, 'maxlength="120"')}${input('City', 'city', u.city, 'text', false, 'maxlength="120"')}</div><div class="section-gap">${dropdown(
    'Country',
    'country',
    ['Netherlands', 'Belgium', 'Germany', 'Other'].map((v) => [v, v]),
    u.country,
  )}${dropdown(
    'Profile avatar colour',
    'avatar',
    ['sage', 'sand', 'slate'].map((v) => [v, v[0].toUpperCase() + v.slice(1)]),
    u.avatar,
  )}</div><label class="checkbox-label"><input type="checkbox" name="notifications" ${u.notifications ? 'checked' : ''}>Show payment notifications</label><label class="checkbox-label"><input type="checkbox" name="summary" ${u.summary ? 'checked' : ''}>Show monthly summary in notifications</label><div class="error" role="alert"></div><div class="transfer-actions"><small class="muted">Use fictional contact details.</small><button class="btn primary" type="submit">Save changes</button></div></form></section><div class="stack" style="align-content:start"><section class="card"><h2>Change password</h2><p class="note">Use 12–128 characters. Changing your password ends other sessions.</p><form id="password-form" class="section-gap">${input('Current password', 'currentPassword', '', 'password', true, 'maxlength="128" autocomplete="current-password"')}${input('New password', 'new-password', '', 'password', true, 'minlength="12" maxlength="128" autocomplete="new-password"')}${input('Confirm new password', 'confirmPassword', '', 'password', true, 'minlength="12" maxlength="128" autocomplete="new-password"')}<div class="error" role="alert"></div><button type="submit" class="btn primary">Update password</button></form></section><section class="card"><h2>Your account settings</h2><div class="detail-line"><span>Member since</span><b>${formatDate(u.created_at)}</b></div><div class="detail-line"><span>Currency</span><b>Euro (EUR)</b></div><div class="detail-line"><span>Language</span><b>English</b></div><p class="note">Your initials and selected colour form your profile picture. Settings are saved to this local simulation.</p></section></div></div>`;
}

export function bindProfilePage(render) {
  document.querySelector('#profile-form').onsubmit = (e) => {
    e.preventDefault();
    submit(e.target, async () => {
      const b = serializeForm(e.target);
      b.notifications = b.notifications === 'on';
      b.summary = b.summary === 'on';
      state.user = await api('/profile', { method: 'PATCH', body: b });
      await render();
      toast('Profile and preferences saved.');
    });
  };
  document.querySelector('#password-form').onsubmit = (e) => {
    e.preventDefault();
    submit(e.target, async () => {
      const b = serializeForm(e.target);
      b.password = b['new-password'];
      const data = await api('/profile/password', { method: 'POST', body: b });
      state.csrf = data.csrf;
      e.target.reset();
      toast('Password updated. Other sessions have ended.');
    });
  };
}
