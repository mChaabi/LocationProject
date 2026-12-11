export function whatsappLink(phone: string, countryCode: string, text = ''): string | null {
  const cc = (countryCode || '').replace(/\D/g, '');
  let d = (phone || '').replace(/[^\d+]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  else if (d.startsWith('00')) d = d.slice(2);
  else if (d.startsWith('0')) d = cc + d.slice(1);
  d = d.replace(/\D/g, '');
  return d.length >= 8 ? `https://wa.me/${d}?text=${encodeURIComponent(text)}` : null;
}

const isMobile = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

export function openWhatsapp(href: string) {
  const u = new URL(href);
  const phone = u.pathname.replace(/\D/g, ''),
    text = u.searchParams.get('text') ?? '';
  const q = `phone=${phone}&text=${encodeURIComponent(text)}`;
  if (isMobile()) {
    location.href = `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
    return;
  }
  let left = false;
  const onBlur = () => {
    left = true;
  };
  addEventListener('blur', onBlur, { once: true });
  location.href = `whatsapp://send?${q}`; // WhatsApp desktop
  setTimeout(() => {
    removeEventListener('blur', onBlur);
    if (!left) window.open(`https://web.whatsapp.com/send?${q}`, '_blank', 'noopener');
  }, 1600);
}

export function intlPhone(phone: string, cc: string) {
  const d = (phone ?? '').replace(/[^\d+]/g, '');
  if (d.startsWith('+')) return d.slice(1);
  if (d.startsWith('00')) return d.slice(2);
  const code = cc.replace(/\D/g, '');
  return d.startsWith('0') ? code + d.slice(1) : d.startsWith(code) ? d : code + d;
}

/** one listener for every wa.me link in the app */
export function installWhatsappLinks() {
  document.addEventListener(
    'click',
    (e) => {
      const a = (e.target as HTMLElement).closest?.(
        'a[href^="https://wa.me/"]'
      ) as HTMLAnchorElement | null;
      if (!a || e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      openWhatsapp(a.href);
    },
    true
  );
}
