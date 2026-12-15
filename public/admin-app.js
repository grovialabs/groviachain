(function () {
  const loginPanel = document.getElementById('login-panel');
  const configPanel = document.getElementById('config-panel');
  const loginForm = document.getElementById('login-form');
  const loginMsg = document.getElementById('login-msg');
  const configForm = document.getElementById('config-form');
  const saveMsg = document.getElementById('save-msg');
  const logoutBtn = document.getElementById('logout-btn');

  const fMode = document.getElementById('cfg-mode');
  const fMsg = document.getElementById('cfg-message');
  const fX = document.getElementById('cfg-x');
  const fGh = document.getElementById('cfg-github');
  const fTg = document.getElementById('cfg-tg');
  const fTicker = document.getElementById('cfg-ticker');
  const fCa = document.getElementById('cfg-ca');

  async function loadAdminState() {
    const res = await fetch('/api/admin/config', { cache: 'no-store' });
    if (res.status === 401) {
      loginPanel.hidden = false;
      configPanel.hidden = true;
      return;
    }
    const data = await res.json();
    loginPanel.hidden = true;
    configPanel.hidden = false;
    fMode.value = data.siteMode || 'MAINTENANCE';
    fMsg.value = data.statusMessage || '';
    fX.value = (data.socials && data.socials.xUrl) || '';
    if (fGh) fGh.value = (data.socials && data.socials.githubUrl) || '';
    fTg.value = (data.socials && data.socials.telegramUrl) || '';
    fTicker.value = data.ticker || '';
    fCa.value = data.contractAddress || '';
  }

  loginForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    loginMsg.textContent = 'Verifying...';
    loginMsg.className = 'msg';
    const password = document.getElementById('admin-password').value;
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password })
    });
    if (!res.ok) {
      loginMsg.textContent = 'Invalid password.';
      loginMsg.className = 'msg err';
      return;
    }
    loginMsg.textContent = '';
    document.getElementById('admin-password').value = '';
    await loadAdminState();
  });

  configForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    saveMsg.textContent = 'Saving...';
    saveMsg.className = 'msg';
    const payload = {
      siteMode: fMode.value,
      statusMessage: fMsg.value,
      ticker: fTicker.value,
      contractAddress: fCa.value,
      socials: {
        xUrl: fX.value,
        githubUrl: fGh ? fGh.value : '',
        telegramUrl: fTg.value
      }
    };
    const res = await fetch('/api/admin/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const out = await res.json();
    if (!res.ok) {
      saveMsg.textContent = out.error || 'Save failed.';
      saveMsg.className = 'msg err';
      return;
    }
    saveMsg.textContent = 'Saved at ' + out.updatedAt + ' (mode: ' + out.siteMode + ')';
  });

  logoutBtn.addEventListener('click', async function () {
    await fetch('/api/admin/logout', { method: 'POST' });
    await loadAdminState();
  });

  loadAdminState();
})();
