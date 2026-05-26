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
  document.getElementById('aboutAvatar').textContent = user[0].toUpperCase();
  document.getElementById('aboutName').textContent = user;

  loadMemos();
  bindNav();
  bindMemoInput();
  bindImageUpload();
  bindAlbum();
  bindGuestbook();
  loadAlbum();
  loadGuestbook();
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

// ===== 相册 =====
function bindAlbum() {
  var fileInput = document.getElementById('albumImageFile');
  var uploadBtn = document.getElementById('albumUploadBtn');

  uploadBtn.addEventListener('click', function() {
    fileInput.click();
  });

  fileInput.addEventListener('change', function() {
    if (this.files && this.files[0]) {
      var formData = new FormData();
      formData.append('image', this.files[0]);

      uploadBtn.disabled = true;
      uploadBtn.textContent = '上传中...';

      fetch('/api/upload', { method: 'POST', body: formData })
        .then(function(r) { return r.json(); })
        .then(function(data) {
          uploadBtn.disabled = false;
          uploadBtn.textContent = '上传照片';
          if (data.ok) {
            savePhoto(data.url);
          }
        })
        .catch(function() {
          uploadBtn.disabled = false;
          uploadBtn.textContent = '上传照片';
        });
      this.value = '';
    }
  });
}

function savePhoto(url) {
  fetch('/api/photos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: url }),
  })
    .then(function(r) { return r.json(); })
    .then(function(data) {
      if (data.ok) {
        prependPhoto(data.data);
        var empty = document.getElementById('albumGrid').querySelector('.album-empty');
        if (empty) empty.remove();
      }
    });
}

function loadAlbum() {
  fetch('/api/photos')
    .then(function(r) { return r.json(); })
    .then(function(data) {
      if (!data.ok) return;
      var grid = document.getElementById('albumGrid');
      grid.innerHTML = '';
      if (data.data.length === 0) {
        grid.innerHTML = '<div class="album-empty">暂无照片，点击上方按钮上传</div>';
      } else {
        data.data.forEach(function(p) { appendPhoto(p); });
      }
    });
}

function prependPhoto(photo) {
  var grid = document.getElementById('albumGrid');
  var empty = grid.querySelector('.album-empty');
  if (empty) empty.remove();
  grid.insertBefore(buildPhotoEl(photo), grid.firstChild);
}

function appendPhoto(photo) {
  document.getElementById('albumGrid').appendChild(buildPhotoEl(photo));
}

function buildPhotoEl(photo) {
  var div = document.createElement('div');
  div.className = 'album-photo';
  div.setAttribute('data-id', photo.id);
  div.innerHTML =
    '<img src="' + escapeAttr(photo.url) + '" alt="photo" loading="lazy">' +
    '<span class="photo-del" data-id="' + photo.id + '">&times;</span>';

  div.querySelector('img').addEventListener('click', function() {
    openLightbox(photo.url);
  });

  div.querySelector('.photo-del').addEventListener('click', function(e) {
    e.stopPropagation();
    deletePhoto(photo.id, div);
  });

  return div;
}

function deletePhoto(id, el) {
  fetch('/api/photos/' + id, { method: 'DELETE' })
    .then(function(r) { return r.json(); })
    .then(function(data) {
      if (data.ok) {
        el.style.opacity = '0';
        el.style.transform = 'scale(0.9)';
        setTimeout(function() {
          el.remove();
          var remaining = document.querySelectorAll('.album-photo').length;
          if (remaining === 0) {
            var grid = document.getElementById('albumGrid');
            grid.innerHTML = '<div class="album-empty">暂无照片，点击上方按钮上传</div>';
          }
        }, 250);
      }
    });
}

// ===== 留言板 =====
function bindGuestbook() {
  var input = document.getElementById('guestbookInput');
  var count = document.getElementById('gbCharCount');

  input.addEventListener('input', function() {
    count.textContent = this.value.length;
  });

  document.getElementById('sendMsgBtn').addEventListener('click', sendMessage);

  input.addEventListener('keydown', function(e) {
    if (e.ctrlKey && e.key === 'Enter') sendMessage();
  });
}

function sendMessage() {
  var input = document.getElementById('guestbookInput');
  var content = input.value.trim();
  if (!content) return;

  var btn = document.getElementById('sendMsgBtn');
  btn.disabled = true;
  btn.textContent = '发送中...';

  fetch('/api/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: content }),
  })
    .then(function(r) { return r.json(); })
    .then(function(data) {
      if (data.ok) {
        input.value = '';
        document.getElementById('gbCharCount').textContent = '0';
        prependMessage(data.data);
        var empty = document.getElementById('guestbookList').querySelector('.guestbook-empty');
        if (empty) empty.remove();
      }
      btn.disabled = false;
      btn.textContent = '发 送';
    })
    .catch(function() {
      btn.disabled = false;
      btn.textContent = '发 送';
    });
}

function loadGuestbook() {
  fetch('/api/messages')
    .then(function(r) { return r.json(); })
    .then(function(data) {
      if (!data.ok) return;
      var list = document.getElementById('guestbookList');
      list.innerHTML = '';
      if (data.data.length === 0) {
        list.innerHTML = '<div class="guestbook-empty">暂无留言，来做第一个留声的人</div>';
      } else {
        data.data.forEach(function(m) { appendMessage(m); });
      }
    });
}

function prependMessage(msg) {
  var list = document.getElementById('guestbookList');
  var empty = list.querySelector('.guestbook-empty');
  if (empty) empty.remove();
  list.insertBefore(buildMessageEl(msg), list.firstChild);
}

function appendMessage(msg) {
  document.getElementById('guestbookList').appendChild(buildMessageEl(msg));
}

function buildMessageEl(msg) {
  var div = document.createElement('div');
  div.className = 'guestbook-msg';
  div.setAttribute('data-id', msg.id);

  var time = new Date(msg.time);
  var timeStr = time.getFullYear() + '-' +
    pad(time.getMonth() + 1) + '-' +
    pad(time.getDate()) + ' ' +
    pad(time.getHours()) + ':' +
    pad(time.getMinutes());

  div.innerHTML =
    '<div class="msg-header">' +
      '<span class="msg-author">' + escapeHtml(msg.user) + '</span>' +
      '<span class="msg-time">' + timeStr + '</span>' +
    '</div>' +
    '<div class="msg-body">' + escapeHtml(msg.content) + '</div>' +
    '<div class="memo-foot" style="margin-top:8px">' +
      '<span></span>' +
      '<span class="msg-del" data-id="' + msg.id + '">删除</span>' +
    '</div>';

  div.querySelector('.msg-del').addEventListener('click', function() {
    deleteMessage(msg.id, div);
  });

  return div;
}

function deleteMessage(id, el) {
  fetch('/api/messages/' + id, { method: 'DELETE' })
    .then(function(r) { return r.json(); })
    .then(function(data) {
      if (data.ok) {
        el.style.opacity = '0';
        el.style.transform = 'translateX(20px)';
        setTimeout(function() {
          el.remove();
          var remaining = document.querySelectorAll('.guestbook-msg').length;
          if (remaining === 0) {
            var list = document.getElementById('guestbookList');
            list.innerHTML = '<div class="guestbook-empty">暂无留言，来做第一个留声的人</div>';
          }
        }, 250);
      }
    });
}

// ===== 退出登录 =====
document.getElementById('logoutBtn2').addEventListener('click', function() {
  fetch('/api/logout', { method: 'POST' }).then(function() {
    location.href = '/';
  });
});
