export function validProfilePhone(phone) {
  if (typeof phone !== 'string' || !/^\+?[\d()\s-]+$/.test(phone.trim()) || phone.length > 20) return false;
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

export function profileComplete(profile) {
  return typeof profile?.name === 'string' && profile.name.trim().length >= 2 && validProfilePhone(profile.phone);
}