const form = document.getElementById('loginForm');
const msg = document.getElementById('msg');
const submitBtn = document.getElementById('submitBtn');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value.trim();

  if (!username || !password) {
    showMsg('请输入账号和密码', 'error');
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = '登录中...';

  try {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json();
    if (data.ok) {
      showMsg('登录成功，正在跳转...', 'success');
      setTimeout(() => { location.href = '/home'; }, 500);
    } else {
      showMsg(data.msg, 'error');
      submitBtn.disabled = false;
      submitBtn.textContent = '进 入 系 统';
    }
  } catch {
    showMsg('网络错误，请稍后重试', 'error');
    submitBtn.disabled = false;
    submitBtn.textContent = '进 入 系 统';
  }
});

function showMsg(text, type) {
  msg.textContent = text;
  msg.className = 'msg ' + type;
}
