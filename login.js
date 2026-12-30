(function () {
  'use strict';
  const form = KP.$('#form');
  const pesan = KP.$('#pesan');
  const pwd = KP.$('#password');

  if (KPStore.sesi()) { location.replace('dashboard.html'); return; }

  KP.$('#lihat').onclick = (e) => {
    const tampak = pwd.type === 'text';
    pwd.type = tampak ? 'password' : 'text';
    e.currentTarget.textContent = tampak ? 'Lihat' : 'Sembunyi';
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const btn = KP.$('#masuk');
    btn.disabled = true;
    try {
      KPStore.login(form.username.value, form.password.value);
      location.href = 'dashboard.html';
    } catch (err) {
      KP.pesan(pesan, 'err', KP.galat(err));
      pwd.value = '';
      pwd.focus();
      btn.disabled = false;
    }
  });
})();
