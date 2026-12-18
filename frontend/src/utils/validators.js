export function validateEmail(email) {
  const trimmed = (email || '').trim();
  if (!trimmed) return 'Email address is required.';
  const pattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!pattern.test(trimmed)) return 'Please enter a valid email address.';
  return null;
}

export function validateFullName(name) {
  const cleaned = (name || '').trim().replace(/\s+/g, ' ');
  if (cleaned.length < 2) return 'Full name must contain at least 2 characters.';
  if (cleaned.length > 100) return 'Full name cannot exceed 100 characters.';
  return null;
}

export function validatePasswordStrength(password) {
  if (!password || password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[a-zA-Z]/.test(password)) {
    return 'Password must include at least one letter.';
  }
  if (!/\d/.test(password)) {
    return 'Password must include at least one number.';
  }
  return null;
}

export function validatePdfFile(file, maxSizeMb = 15) {
  if (!file) return 'Please choose a PDF file.';
  const name = (file.name || '').toLowerCase();
  if (!name.endsWith('.pdf') && file.type !== 'application/pdf') {
    return 'Only PDF files (.pdf) are supported.';
  }
  const maxBytes = maxSizeMb * 1024 * 1024;
  if (file.size === 0) {
    return 'The selected PDF file is empty.';
  }
  if (file.size > maxBytes) {
    return `PDF exceeds the ${maxSizeMb} MB limit.`;
  }
  return null;
}
