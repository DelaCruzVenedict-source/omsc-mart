const express = require('express');
const router  = express.Router();
const bcrypt  = require('bcryptjs');
const { query, queryOne, run } = require('../db/database');
const layout  = require('../views/layout');

// ── GET /login ──────────────────────────────────────────────
router.get('/login', (req, res) => {
  const msg = req.session.flash || null;
  req.session.flash = null;
  res.send(layout(`
    <div class="container">
      <div class="form-card">
        <div class="logo-wrap">
          <div style="width:70px;height:70px;background:var(--navy);border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-family:Montserrat,sans-serif;font-weight:900;color:var(--gold);font-size:1.6rem;">OM</div>
        </div>
        <h2>Welcome Back</h2>
        <p class="subtitle">Sign in to OMSC Digital Marketplace</p>
        ${msg ? `<div class="flash flash-${msg.type}">${msg.text}</div>` : ''}
        <form method="POST" action="/login">
          <div class="form-group"><label>Email Address</label>
            <input type="email" name="email" placeholder="your@email.com" required/></div>
          <div class="form-group"><label>Password</label>
            <input type="password" name="password" placeholder="password" required/></div>
          <button type="submit" class="btn btn-primary btn-full" style="margin-top:8px;">Sign In</button>
        </form>
        <div class="form-divider">No account? <a href="/register">Register here</a></div>
      </div>
    </div>
  `, { title: 'Login' }));
});

// ── POST /login ─────────────────────────────────────────────
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await queryOne('SELECT * FROM user WHERE email = ?', [email]);
    if (!user || !bcrypt.compareSync(password, user.password)) {
      req.session.flash = { type: 'error', text: 'Invalid email or password.' };
      return res.redirect('/login');
    }
    const dept = user.department_id
      ? await queryOne('SELECT * FROM department WHERE department_id = ?', [user.department_id])
      : null;
    req.session.user = { ...user, department: dept };
    res.redirect('/');
  } catch (e) {
    console.error(e);
    req.session.flash = { type: 'error', text: 'Login error. Is the database running?' };
    res.redirect('/login');
  }
});

// ── GET /register ────────────────────────────────────────────
router.get('/register', async (req, res) => {
  const departments = await query('SELECT * FROM department');
  const msg = req.session.flash || null;
  req.session.flash = null;
  res.send(layout(`
    <div class="container">
      <div class="form-card" style="max-width:520px;">
        <h2>Create Account</h2>
        <p class="subtitle">Join the OMSC Digital Marketplace</p>
        ${msg ? `<div class="flash flash-${msg.type}">${msg.text}</div>` : ''}
        <form method="POST" action="/register">
          <div class="form-group">
            <label>Account Type</label>
            <div class="user-type-grid">
              <div class="user-type-btn" onclick="selectType('student',this)">Student</div>
              <div class="user-type-btn" onclick="selectType('faculty',this)">Faculty</div>
              <div class="user-type-btn" onclick="selectType('student_officer',this)">Student Officer</div>
            </div>
            <input type="hidden" name="user_type" id="userTypeInput" required/>
          </div>
          <div class="form-group" id="deptGroup">
            <label>Department</label>
            <select name="department_id" id="deptSelect">
              <option value="">-- Select Department --</option>
              ${departments.map(d => `<option value="${d.department_id}">${d.department_name}</option>`).join('')}
            </select>
          </div>
          <div class="form-row">
            <div class="form-group"><label>First Name</label>
              <input type="text" name="first_name" placeholder="Juan" required/></div>
            <div class="form-group"><label>Last Name</label>
              <input type="text" name="last_name" placeholder="Dela Cruz" required/></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label>Age</label>
              <input type="number" name="age" min="16" max="80" placeholder="19"/></div>
            <div class="form-group"><label>Gender</label>
              <select name="gender">
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>
          <div class="form-group"><label>Email Address</label>
            <input type="email" name="email" placeholder="juan@email.com" required/></div>
          <div class="form-group"><label>Phone Number</label>
            <input type="tel" name="phone_number" placeholder="09XXXXXXXXX"/></div>
          <div class="form-group"><label>Password</label>
            <input type="password" name="password" placeholder="At least 6 characters" minlength="6" required/></div>
          <button type="submit" class="btn btn-primary btn-full" style="margin-top:8px;">Create Account</button>
        </form>
        <div class="form-divider">Already have an account? <a href="/login">Sign in</a></div>
      </div>
    </div>
    <script>
      function selectType(type, el) {
        document.querySelectorAll('.user-type-btn').forEach(b => b.classList.remove('selected'));
        el.classList.add('selected');
        document.getElementById('userTypeInput').value = type;
        document.getElementById('deptSelect').required = true;
      }
    </script>
  `, { title: 'Register' }));
});

// ── POST /register ───────────────────────────────────────────
router.post('/register', async (req, res) => {
  const { first_name, last_name, email, password, user_type, department_id, gender, age, phone_number } = req.body;
  if (!user_type) {
    req.session.flash = { type: 'error', text: 'Please select an account type.' };
    return res.redirect('/register');
  }
  if (!department_id) {
    req.session.flash = { type: 'error', text: 'Please select a department.' };
    return res.redirect('/register');
  }
  try {
    const existing = await queryOne('SELECT user_id FROM user WHERE email = ?', [email]);
    if (existing) {
      req.session.flash = { type: 'error', text: 'Email already registered.' };
      return res.redirect('/register');
    }
    const hash = bcrypt.hashSync(password, 10);
    const result = await run(
      `INSERT INTO user (department_id,password,email,phone_number,user_type,first_name,last_name,gender,age)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [department_id, hash, email, phone_number||null, user_type, first_name, last_name, gender||null, age||null]
    );
    const user = await queryOne('SELECT * FROM user WHERE user_id = ?', [result.lastInsertRowid]);
    const dept = await queryOne('SELECT * FROM department WHERE department_id = ?', [department_id]);
    req.session.user = { ...user, department: dept };
    res.redirect('/');
  } catch (e) {
    console.error(e);
    req.session.flash = { type: 'error', text: 'Registration failed. ' + e.message };
    res.redirect('/register');
  }
});

// ── GET /logout ──────────────────────────────────────────────
router.get('/logout', (req, res) => { req.session.destroy(); res.redirect('/login'); });

module.exports = router;
