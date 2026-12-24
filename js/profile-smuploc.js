(() => {
  const STORAGE_PREFIX = 'smuploc-profile-v1:';
  const $ = id => document.getElementById(id);
  const accountKey = () => {
    const id = window.AuthUI?.usuario?.id || window.SMUPLOC_USER?.id;
    return id ? 'user:' + String(id).slice(0, 100) : 'device';
  };
  const defaults = { nickname: '', color: '#045c94', avatarVersion: 1, unlockedSkins: [] };
  let profile = { ...defaults };
  let previousFocus = null;

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_PREFIX + accountKey()) || 'null');
      if (saved && typeof saved === 'object') {
        profile = {
          ...defaults,
          nickname: typeof saved.nickname === 'string' ? saved.nickname.slice(0, 32) : '',
          color: ['#045c94', '#f4bc04', '#ffffff'].includes(saved.color) ? saved.color : defaults.color,
          avatarVersion: 1,
          unlockedSkins: []
        };
      }
    } catch (_) { profile = { ...defaults }; }
    apply();
  }

  function apply() {
    const name = profile.nickname.trim() || 'Personalizar perfil';
    if ($('profile-display-name')) $('profile-display-name').textContent = name;
    if ($('profile-avatar-mark')) $('profile-avatar-mark').textContent = name === 'Personalizar perfil' ? 'S' : name.slice(0, 1).toLocaleUpperCase('pt-BR');
    if ($('profile-nickname')) $('profile-nickname').value = profile.nickname;
    if ($('smupinho-color')) $('smupinho-color').value = profile.color;
    window.SMUPinho3D?.setColor(profile.color);
  }

  function open() {
    previousFocus = document.activeElement;
    $('profile-dialog').hidden = false;
    $('profile-backdrop').hidden = false;
    document.body.classList.add('profile-open');
    $('profile-nickname').focus();
  }
  function close() {
    $('profile-dialog').hidden = true;
    $('profile-backdrop').hidden = true;
    document.body.classList.remove('profile-open');
    previousFocus?.focus?.();
  }

  document.addEventListener('DOMContentLoaded', () => {
    load();
    $('profile-open')?.addEventListener('click', open);
    $('profile-close')?.addEventListener('click', close);
    $('profile-backdrop')?.addEventListener('click', close);
    $('profile-form')?.addEventListener('submit', event => {
      event.preventDefault();
      profile.nickname = $('profile-nickname').value.trim().slice(0, 32);
      profile.color = $('smupinho-color').value;
      try {
        localStorage.setItem(STORAGE_PREFIX + accountKey(), JSON.stringify(profile));
        apply();
        const toast = $('toast');
        if (toast) {
          toast.textContent = 'Perfil salvo neste dispositivo.';
          toast.classList.add('show');
          setTimeout(() => toast.classList.remove('show'), 2600);
        }
      } catch (_) {
        const note = $('profile-storage-note');
        if (note) note.textContent = 'Não foi possível salvar: o armazenamento do navegador está indisponível.';
      }
    });
    $('smupinho-color')?.addEventListener('change', event => {
      profile.color = event.target.value;
      window.SMUPinho3D?.setColor(profile.color);
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !$('profile-dialog').hidden) close();
    });
  });
})();
