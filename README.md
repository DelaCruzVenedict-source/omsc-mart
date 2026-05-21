# 🎓 OMSC Digital Marketplace

**Occidental Mindoro State College** — Official e-commerce platform.
Stack: **Node.js + Express + MySQL (XAMPP)**

---

## ⚡ Setup in 3 Steps

### STEP 1 — Import the Database into XAMPP

1. Start **XAMPP** → Start **Apache** and **MySQL**
2. Open your browser → go to **http://localhost/phpmyadmin**
3. Click **"Import"** tab (top menu)
4. Click **"Choose File"** → select `db/omsc_mart.sql`
5. Click **"Go"** at the bottom — database is created!

### STEP 2 — Configure DB Connection (if needed)

Open `db/database.js` and update if your XAMPP uses different settings:

```js
const DB_CONFIG = {
  host:     'localhost',
  port:      3306,
  user:     'root',
  password: '',        // ← XAMPP default is blank; change if you set one
  database: 'omsc_mart',
};
```

### STEP 3 — Run the App

```powershell
cd omsc-mart
npm install
npm start
```

Open **http://localhost:3000** in your browser.

---

## 🔐 Default Admin Account

| Email | Password |
|-------|----------|
| marketing@omsc.edu.ph | admin123 |

---

## 👥 User Roles

| Role | Can Browse | Can Order | Can Post Items | Admin Panel |
|------|-----------|-----------|----------------|-------------|
| Student | ✅ | ✅ | ❌ | ❌ |
| Faculty | ✅ | ✅ | ❌ | ❌ |
| Student Officer | ✅ | ✅ | ✅ dept only (shirt/lace) | ❌ (has Dept Orders page) |
| Marketing (Admin) | ✅ | ✅ | ✅ any item | ✅ full dashboard |

---

## 🏫 Departments
- **BSIT** — Bachelor of Science in Information Technology
- **BSBA** — Bachelor of Science in Business Administration
- **BEED** — Bachelor of Elementary Education

---

## 📁 Key Files

```
omsc-mart/
├── server.js              ← Entry point
├── db/
│   ├── database.js        ← MySQL connection config (edit credentials here)
│   └── omsc_mart.sql      ← Import this into phpMyAdmin!
├── routes/
│   ├── auth.js            ← Login / Register / Logout
│   ├── main.js            ← Home / Market / Profile
│   ├── cart.js            ← Cart / Checkout / Orders
│   └── items.js           ← Post Item / Admin Panel
└── public/
    ├── css/style.css      ← All styling
    ├── js/main.js         ← Client-side JS
    └── images/            ← Add logo.png here
```

---

## 🖼️ Optional: Add School Logo

Place `logo.png` inside `public/images/` to show the OMSC seal in the navbar.

---

## 💳 Payment Methods (pre-loaded)
- Cash on Delivery
- GCash
- Maya
