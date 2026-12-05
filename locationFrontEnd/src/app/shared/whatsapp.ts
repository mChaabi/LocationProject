export function whatsappLink(phone: string, countryCode: string, text = ''): string | null {
  const cc = (countryCode || '').replace(/\D/g, '');
  let d = (phone || '').replace(/[^\d+]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  else if (d.startsWith('00')) d = d.slice(2);
  else if (d.startsWith('0')) d = cc + d.slice(1);
  d = d.replace(/\D/g, '');
  return d.length >= 8 ? `https://wa.me/${d}?text=${encodeURIComponent(text)}` : null;
}