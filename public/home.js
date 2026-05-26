// ===== 登录检查 =====
var currentUser = '';

fetch('/api/check')
  .then(function(r) { return r.json(); })
  .then(function(data) {
    if (!data.loggedIn) { location.href = '/'; return; }
    currentUser = data.user;
    initApp(data.user);
  })
  .catch(function() { location.href = '/'; });

// ===== 初始化 =====
function initApp(user) {
  document.getElementById('displayName').textContent = user;
  document.getElementById('profileUser').textContent = user;
  document.getElementById('avatarLetter').textContent = user[0].toUpperCase();

  loadMemos();
  bindNav();
  bindMemoInput();
  bindImageUpload();
}

// ===== 导航切换 =====
function bindNav() {
  var items = document.querySelectorAll('.nav-item');
  var panels = document.querySelectorAll('.tab-panel');

  items.forEach(function(item) {
    item.addEventListener('click', function() {
      var tab = this.getAttribute('data-tab');

      items.forEach(function(i) { i.classList.remove('active'); });
      this.classList.add('active');

      panels.forEach(function(p) { p.classList.remove('active'); });
      document.getElementById('panel-' + tab).classList.add('active');
    });
  });
}

// ===== 图片上传 =====
function bindImageUpload() {
  var fileInput = document.getElementById('imageFile');
  var uploadBtn = document.getElementById('uploadImageBtn');

  uploadBtn.addEventListener('click', function() {
    fileInput.click();
  });

  fileInput.addEventListener('change', function() {
    if (this.files && this.files[0]) {
      uploadBlob(this.files[0]);
      this.value = '';
    }
  });
}

function uploadBlob(blob) {
  var progress = document.getElementById('uploadProgress');
  progress.style.display = 'block';

  var formData = new FormData();
  formData.append('image', blob);

  fetch('/api/upload', { method: 'POST', body: formData })
    .then(function(r) { return r.json(); })
    .then(function(data) {
      progress.style.display = 'none';
      if (data.ok) {
        insertAtCursor('memoInput', '![](' + data.url + ')');
        document.getElementById('charCount').textContent =
          document.getElementById('memoInput').value.length;
      }
    })
    .catch(function() {
      progress.style.display = 'none';
    });
}

// ===== 备忘录 =====
function bindMemoInput() {
  var input = document.getElementById('memoInput');
  var count = document.getElementById('charCount');

  input.addEventListener('input', function() {
    count.textContent = this.value.length;
  });

  document.getElementById('saveMemoBtn').addEventListener('click', saveMemo);

  input.addEventListener('keydown', function(e) {
    if (e.ctrlKey && e.key === 'Enter') saveMemo();
  });

  // 粘贴图片
  input.addEventListener('paste', function(e) {
    var items = e.clipboardData && e.clipboardData.items;
    if (!items) return;

    for (var i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image/') === 0) {
        e.preventDefault();
        uploadBlob(items[i].getAsFile());
        return;
      }
    }
  });
}

function insertAtCursor(id, text) {
  var el = document.getElementById(id);
  var start = el.selectionStart;
  var end = el.selectionEnd;
  var before = el.value.substring(0, start);
  var after = el.value.substring(end);
  el.value = before + text + after;
  el.selectionStart = el.selectionEnd = start + text.length;
  el.focus();
}

function saveMemo() {
  var input = document.getElementById('memoInput');
  var content = input.value.trim();
  if (!content) return;

  var btn = document.getElementById('saveMemoBtn');
  btn.disabled = true;
  btn.textContent = '保存中...';

  fetch('/api/memos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: content }),
  })
    .then(function(r) { return r.json(); })
    .then(function(data) {
      if (data.ok) {
        input.value = '';
        document.getElementById('charCount').textContent = '0';
        prependMemo(data.data);
        updateMemoCount(1);
      }
      btn.disabled = false;
      btn.textContent = '保 存';
    })
    .catch(function() {
      btn.disabled = false;
      btn.textContent = '保 存';
    });
}

function loadMemos() {
  fetch('/api/memos')
    .then(function(r) { return r.json(); })
    .then(function(data) {
      if (!data.ok) return;
      var list = document.getElementById('memoList');
      var empty = document.getElementById('memoEmpty');
      list.innerHTML = '';

      if (data.data.length === 0) {
        empty.style.display = 'block';
      } else {
        empty.style.display = 'none';
        data.data.forEach(function(m) { appendMemo(m); });
      }
      document.getElementById('memoCount').textContent = data.data.length;
    });
}

function prependMemo(memo) {
  var list = document.getElementById('memoList');
  var empty = document.getElementById('memoEmpty');
  empty.style.display = 'none';

  var el = buildMemoEl(memo);
  list.insertBefore(el, list.firstChild);
}

function appendMemo(memo) {
  document.getElementById('memoList').appendChild(buildMemoEl(memo));
}

// 渲染备忘录内容：文字转义 + 图片标签
function renderContent(text) {
  var imgRe = /!\[([^\]]*)\]\(([^)]+)\)/g;
  var parts = [];
  var last = 0;
  var m;

  while ((m = imgRe.exec(text)) !== null) {
    if (m.index > last) {
      parts.push(escapeHtml(text.slice(last, m.index)));
    }
    parts.push('<img src="' + escapeAttr(m[2]) + '" alt="' + escapeAttr(m[1]) + '" class="memo-img" loading="lazy">');
    last = m.index + m[0].length;
  }
  if (last < text.length) {
    parts.push(escapeHtml(text.slice(last)));
  }
  return parts.join('');
}

function buildMemoEl(memo) {
  var div = document.createElement('div');
  div.className = 'memo-item';
  div.setAttribute('data-id', memo.id);

  var time = new Date(memo.time);
  var timeStr = time.getFullYear() + '-' +
    pad(time.getMonth() + 1) + '-' +
    pad(time.getDate()) + ' ' +
    pad(time.getHours()) + ':' +
    pad(time.getMinutes());

  div.innerHTML =
    '<div class="memo-text">' + renderContent(memo.content) + '</div>' +
    '<div class="memo-foot">' +
      '<span class="memo-time">' + timeStr + '</span>' +
      '<span class="memo-del" data-id="' + memo.id + '">删除</span>' +
    '</div>';

  div.querySelector('.memo-del').addEventListener('click', function() {
    deleteMemo(memo.id, div);
  });

  // 图片点击放大
  div.querySelectorAll('.memo-img').forEach(function(img) {
    img.addEventListener('click', function() {
      openLightbox(this.src);
    });
  });

  return div;
}

function deleteMemo(id, el) {
  fetch('/api/memos/' + id, { method: 'DELETE' })
    .then(function(r) { return r.json(); })
    .then(function(data) {
      if (data.ok) {
        el.style.opacity = '0';
        el.style.transform = 'translateX(20px)';
        setTimeout(function() {
          el.remove();
          updateMemoCount(-1);
          var remaining = document.querySelectorAll('.memo-item').length;
          if (remaining === 0) {
            document.getElementById('memoEmpty').style.display = 'block';
          }
        }, 250);
      }
    });
}

function updateMemoCount(delta) {
  var el = document.getElementById('memoCount');
  el.textContent = Math.max(0, parseInt(el.textContent) + delta);
}

function pad(n) { return n < 10 ? '0' + n : '' + n; }

function escapeHtml(str) {
  var div = document.createElement('div');
  div.appendChild(document.createTextNode(str));
  return div.innerHTML;
}

function escapeAttr(str) {
  return str.replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ===== 图片灯箱 =====
function openLightbox(src) {
  var lb = document.createElement('div');
  lb.className = 'lightbox';
  lb.innerHTML = '<div class="lightbox-bg"></div><img src="' + src + '" class="lightbox-img"><span class="lightbox-close">&times;</span>';
  document.body.appendChild(lb);

  function close() {
    lb.classList.add('closing');
    setTimeout(function() { lb.remove(); }, 200);
  }
  lb.querySelector('.lightbox-bg').addEventListener('click', close);
  lb.querySelector('.lightbox-close').addEventListener('click', close);
  document.addEventListener('keydown', function esc(e) {
    if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc); }
  });
}

// ===== 退出登录 =====
document.getElementById('logoutBtn2').addEventListener('click', function() {
  fetch('/api/logout', { method: 'POST' }).then(function() {
    location.href = '/';
  });
});
