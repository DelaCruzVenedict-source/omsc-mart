'use strict';
const express = require('express');
const session = require('express-session');
const path    = require('path');

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
  secret: 'omsc-mart-secret-2024',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 }
}));

app.use('/', require('./routes/auth'));
app.use('/', require('./routes/main'));
app.use('/', require('./routes/cart'));
app.use('/', require('./routes/items'));

app.use((req, res) => {
  res.status(404).send(`
    <div style="display:flex;align-items:center;justify-content:center;min-height:100vh;
                background:#1a2a6c;font-family:Montserrat,sans-serif;color:white;flex-direction:column;gap:16px;">
      <div style="font-size:4rem;">404</div>
      <div style="font-size:1.2rem;font-weight:700;">Page not found</div>
      <a href="/" style="color:#f5c518;font-weight:700;">← Go Home</a>
    </div>`);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n🎓  OMSC Digital Marketplace  →  http://localhost:${PORT}`);
  console.log(`\n📋  Admin login:`);
  console.log(`    Email   : marketing@omsc.edu.ph`);
  console.log(`    Password: admin123\n`);
});
