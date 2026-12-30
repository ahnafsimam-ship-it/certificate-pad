const status = document.getElementById('status');
try {
  const raw = atob(location.hash.slice(1).replace(/-/g, '+').replace(/_/g, '/'));
  const [ref, name, father, mother, draft] = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, c => c.charCodeAt(0))));
  [['রেফারেন্স নং', ref], ['নাম', name], ['পিতার নাম', father], ['মাতার নাম', mother]].forEach(([label, value]) => {
    const p = document.createElement('p');
    p.textContent = `${label}: ${value || ''}`;
    document.getElementById('info').append(p);
  });
  status.textContent = draft ? 'Unverified Draft' : 'This is a Valid Certificate.';
  status.style.color = draft ? '#b91c1c' : '#0b7a4b';
} catch { status.textContent = 'Certificate not found.'; status.style.color = '#b91c1c'; }
