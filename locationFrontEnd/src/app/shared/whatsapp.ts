export function whatsappLink(phone: string, countryCode: string, text: string) {
  let d = phone.replace(/[^\d+]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  else if (d.startsWith('00')) d = d.slice(2);
  else if (d.startsWith('0')) d = countryCode + d.slice(1);
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
}