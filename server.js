const express = require('express');
const session = require('express-session');
const path = require('path');
const fs = require('fs');
const multer = require('multer');

const app = express();
const PORT = process.env.PORT || 3000;

const USERS = {
  admin: 'admin123',
  user: '123456',
};

const MEMO_FILE = path.join(__dirname, 'memos.json');
const PHOTO_FILE = path.join(__dirname, 'photos.json');
const MESSAGE_FILE = path.join(__dirname, 'messages.json');

function loadMemos() {
  try { return JSON.parse(fs.readFileSync(MEMO_FILE, 'utf8')); }
  catch (e) { return {}; }
}
function saveMemos(data) {
  fs.writeFileSync(MEMO_FILE, JSON.stringify(data, null, 2));
}

function loadPhotos() {
  try { return JSON.parse(fs.readFileSync(PHOTO_FILE, 'utf8')); }
  catch (e) { return []; }
}
function savePhotos(data) {
  fs.writeFileSync(PHOTO_FILE, JSON.stringify(data, null, 2));
}

function loadMessages() {
  try { return JSON.parse(fs.readFileSync(MESSAGE_FILE, 'utf8')); }
  catch (e) { return []; }
}
function saveMessages(data) {
  fs.writeFileSync(MESSAGE_FILE, JSON.stringify(data, null, 2));
}

let memos = loadMemos();
let photos = loadPhotos();
let messages = loadMessages();

// 确保上传目录存在
const UPLOAD_DIR = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: function(req, file, cb) {
      var ext = path.extname(file.originalname) || '.png';
      cb(null, Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + ext);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
});

// 中间件
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  secret: 'login-site-secret-' + Date.now(),
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 },
}));

// 鉴权中间件
function requireLogin(req, res, next) {
  if (req.session.user) return next();
  res.redirect('/');
}

// ===== 登录相关 =====
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.json({ ok: false, msg: '请输入账号和密码' });
  if (USERS[username] && USERS[username] === password) {
    req.session.user = username;
    return res.json({ ok: true, msg: '登录成功' });
  }
  res.json({ ok: false, msg: '账号或密码错误' });
});

app.post('/api/logout', (req, res) => {
  req.session.destroy();
  res.json({ ok: true });
});

app.get('/api/check', (req, res) => {
  res.json({ loggedIn: !!req.session.user, user: req.session.user });
});

// ===== 备忘录 API =====
app.get('/api/memos', requireLogin, (req, res) => {
  const user = req.session.user;
  const list = memos[user] || [];
  res.json({ ok: true, data: list });
});

app.post('/api/memos', requireLogin, (req, res) => {
  const user = req.session.user;
  const { content } = req.body;
  if (!content || !content.trim()) return res.json({ ok: false, msg: '内容不能为空' });
  if (!memos[user]) memos[user] = [];
  const memo = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    content: content.trim(),
    time: new Date().toISOString(),
  };
  memos[user].unshift(memo);
  saveMemos(memos);
  res.json({ ok: true, data: memo });
});

app.delete('/api/memos/:id', requireLogin, (req, res) => {
  const user = req.session.user;
  if (!memos[user]) return res.json({ ok: false, msg: '不存在' });
  const idx = memos[user].findIndex(function(m) { return m.id === req.params.id; });
  if (idx === -1) return res.json({ ok: false, msg: '未找到' });
  memos[user].splice(idx, 1);
  saveMemos(memos);
  res.json({ ok: true });
});

// ===== 图片上传 =====
app.post('/api/upload', requireLogin, upload.single('image'), function(req, res) {
  if (!req.file) return res.json({ ok: false, msg: '没有文件' });
  res.json({ ok: true, url: '/uploads/' + req.file.filename });
});

// ===== 相册 API =====
app.get('/api/photos', requireLogin, function(req, res) {
  res.json({ ok: true, data: photos });
});

app.post('/api/photos', requireLogin, function(req, res) {
  var user = req.session.user;
  var photo = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    url: req.body.url,
    user: user,
    time: new Date().toISOString(),
  };
  photos.unshift(photo);
  savePhotos(photos);
  res.json({ ok: true, data: photo });
});

app.delete('/api/photos/:id', requireLogin, function(req, res) {
  var idx = photos.findIndex(function(p) { return p.id === req.params.id; });
  if (idx === -1) return res.json({ ok: false, msg: '未找到' });
  photos.splice(idx, 1);
  savePhotos(photos);
  res.json({ ok: true });
});

// ===== 留言板 API =====
app.get('/api/messages', requireLogin, function(req, res) {
  res.json({ ok: true, data: messages });
});

app.post('/api/messages', requireLogin, function(req, res) {
  var user = req.session.user;
  var content = req.body.content;
  if (!content || !content.trim()) return res.json({ ok: false, msg: '内容不能为空' });
  var msg = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    user: user,
    content: content.trim(),
    time: new Date().toISOString(),
  };
  messages.unshift(msg);
  saveMessages(messages);
  res.json({ ok: true, data: msg });
});

app.delete('/api/messages/:id', requireLogin, function(req, res) {
  var idx = messages.findIndex(function(m) { return m.id === req.params.id; });
  if (idx === -1) return res.json({ ok: false, msg: '未找到' });
  messages.splice(idx, 1);
  saveMessages(messages);
  res.json({ ok: true });
});

// ===== 页面路由 =====
app.get('/', function(req, res) {
  if (req.session.user) return res.redirect('/home');
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/home', requireLogin, function(req, res) {
  res.sendFile(path.join(__dirname, 'public', 'home.html'));
});

app.listen(PORT, function() {
  console.log('服务已启动: http://localhost:' + PORT);
});
