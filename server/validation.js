export const fail = (status, message) => {
  throw Object.assign(new Error(message), { status });
};

export function text(value, label, max = 120, required = true) {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim()))
    fail(400, `Enter a valid ${label}.`);
  return value.trim();
}

// Passwords are opaque: never trim characters accepted during registration.
export function credential(value, label = 'password') {
  if (typeof value !== 'string' || !value.length || value.length > 128)
    fail(400, `Enter a valid ${label}.`);
  return value;
}

export function email(value) {
  const result = text(value, 'email', 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result)) fail(400, 'Enter a valid email address.');
  return result;
}

export function password(value) {
  if (typeof value !== 'string' || value.length < 12 || value.length > 128)
    fail(400, 'Use a password of 12–128 characters.');
  return value;
}

export function dateFilter(value) {
  if (value === undefined || value === '') return '';
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    Number.isNaN(Date.parse(value)) ||
    new Date(value).toISOString().slice(0, 10) !== value
  )
    fail(400, 'Enter a valid filter date.');
  return value;
}
