const switchTab = (tab) => {
    document.getElementById('tab-login').classList.toggle('active', tab === 'login');
    document.getElementById('tab-register').classList.toggle('active', tab === 'register');
    document.getElementById('panel-login').classList.toggle('active', tab === 'login');
    document.getElementById('panel-register').classList.toggle('active', tab === 'register');
    document.getElementById('login-error').classList.remove('visible');
    document.getElementById('register-error').classList.remove('visible');
};

const submitAuthForm = async ({
    endpoint,
    body,
    btn,
    errEl,
    submittingText,
    idleText,
    failMessage,
}) => {
    btn.disabled = true;
    btn.textContent = submittingText;

    try {
        const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        });

        if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            errEl.textContent = data.error?.message?.toUpperCase() || failMessage;
            errEl.classList.add('visible');
            return;
        }

        const data = await res.json();
        localStorage.setItem('token', data.token);
        localStorage.setItem('playerId', data.player?.id || '');
        window.location.href = 'menu.html';
    } catch {
        errEl.textContent = 'CONNECTION FAILED. CHECK SERVER.';
        errEl.classList.add('visible');
    } finally {
        btn.disabled = false;
        btn.textContent = idleText;
    }
};

const handleLogin = async () => {
    const btn = document.getElementById('login-btn');
    const errEl = document.getElementById('login-error');
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;

    errEl.classList.remove('visible');
    errEl.style.color = '';

    if (!username || !password) {
        errEl.textContent = 'ALL FIELDS REQUIRED.';
        errEl.classList.add('visible');
        return;
    }

    await submitAuthForm({
        endpoint: '/api/auth/login',
        body: { username, password },
        btn,
        errEl,
        submittingText: 'CONNECTING...',
        idleText: 'LAUNCH',
        failMessage: 'INVALID CREDENTIALS.',
    });
};

const handleRegister = async () => {
    const btn = document.getElementById('register-btn');
    const errEl = document.getElementById('register-error');
    const username = document.getElementById('reg-username').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const password = document.getElementById('reg-password').value;

    errEl.classList.remove('visible');

    if (!username || !email || !password) {
        errEl.textContent = 'ALL FIELDS REQUIRED.';
        errEl.classList.add('visible');
        return;
    }

    await submitAuthForm({
        endpoint: '/api/auth/register',
        body: { username, email, password },
        btn,
        errEl,
        submittingText: 'REGISTERING...',
        idleText: 'CREATE MINER',
        failMessage: 'REGISTRATION FAILED.',
    });
};

document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const loginActive = document.getElementById('panel-login').classList.contains('active');
    loginActive ? handleLogin() : handleRegister();
});
