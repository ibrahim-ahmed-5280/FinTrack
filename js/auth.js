/* ================================================================
   js/auth.js — Authentication Logic for finTrack
   ================================================================ */

// ---- Utility ----
function getUsers() {
  return JSON.parse(localStorage.getItem('ft_users') || '[]');
}
function saveUsers(users) {
  localStorage.setItem('ft_users', JSON.stringify(users));
}
function setSession(user) {
  const session = { userId: user.id, email: user.email, name: user.name };
  localStorage.setItem('ft_session', JSON.stringify(session));
}
function getCurrentUser() {
  const s = localStorage.getItem('ft_session');
  return s ? JSON.parse(s) : null;
}

// ---- Tab Switcher ----
function switchTab(tab) {
  document.getElementById('loginForm').classList.toggle('active', tab === 'login');
  document.getElementById('signupForm').classList.toggle('active', tab === 'signup');
  document.getElementById('tabLogin').classList.toggle('active', tab === 'login');
  document.getElementById('tabSignup').classList.toggle('active', tab === 'signup');
  clearErrors();
}

function clearErrors() {
  ['loginError','signupError','signupSuccess'].forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.style.display = 'none'; el.textContent = ''; }
  });
}

function showError(id, msg) {
  const el = document.getElementById(id);
  if (el) { el.textContent = msg; el.style.display = 'flex'; }
}

function showSuccess(id, msg) {
  const el = document.getElementById(id);
  if (el) { el.textContent = msg; el.style.display = 'block'; }
}

// ---- Password Toggle ----
function togglePassword(inputId, btn) {
  const input = document.getElementById(inputId);
  const icon = btn.querySelector('.material-icons-round');
  if (input.type === 'password') {
    input.type = 'text';
    icon.textContent = 'visibility_off';
  } else {
    input.type = 'password';
    icon.textContent = 'visibility';
  }
}

// ---- Seed Demo Account ----
function seedDemoAccount() {
  const users = getUsers();
  const exists = users.some(u => u.email === 'demo@fintrack.com');
  if (!exists) {
    const demoUser = {
      id: 'demo_user_001',
      name: 'Demo User',
      email: 'demo@fintrack.com',
      password: 'demo1234',
      createdAt: new Date().toISOString()
    };
    users.push(demoUser);
    saveUsers(users);
    seedDemoData(demoUser.id);
  }
}

function seedDemoData(userId) {
  const key = `ft_data_${userId}`;
  if (localStorage.getItem(key)) return;

  const now = new Date();
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(d);
  }

  const revenues = [];
  const expenses = [];
  const allowances = [];

  const revCategories = ['Salary', 'Freelance', 'Business', 'Investment', 'Other'];
  const expCategories = ['Food', 'Transport', 'Housing', 'Entertainment', 'Health', 'Shopping', 'Utilities', 'Other'];
  const allowCategories = ['Gift', 'Bonus', 'Refund', 'Other'];

  const revDescriptions = ['Monthly Salary','Client Project','Side Hustle','Stock Dividends','Consulting Fee'];
  const expDescriptions = ['Groceries','Uber','Rent','Netflix','Gym','Amazon Purchase','Electricity Bill','Coffee'];
  const allowDescriptions = ['Birthday Gift','Year-end Bonus','Tax Refund','Referral Bonus'];

  function randDate(month) {
    const d = new Date(month);
    d.setDate(Math.floor(Math.random() * 28) + 1);
    return d.toISOString().split('T')[0];
  }
  function rand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
  function uid() { return 'tx_' + Date.now() + '_' + Math.random().toString(36).substr(2,6); }

  months.forEach(m => {
    // 2-3 revenues per month
    for (let i = 0; i < rand(2,3); i++) {
      revenues.push({
        id: uid(),
        amount: rand(1200,4500),
        description: revDescriptions[rand(0, revDescriptions.length-1)],
        date: randDate(m),
        category: revCategories[rand(0, revCategories.length-1)]
      });
    }
    // 4-8 expenses per month
    for (let i = 0; i < rand(4,8); i++) {
      expenses.push({
        id: uid(),
        amount: rand(20,600),
        description: expDescriptions[rand(0, expDescriptions.length-1)],
        date: randDate(m),
        category: expCategories[rand(0, expCategories.length-1)]
      });
    }
    // 0-2 allowances per month
    for (let i = 0; i < rand(0,2); i++) {
      allowances.push({
        id: uid(),
        amount: rand(50,500),
        description: allowDescriptions[rand(0, allowDescriptions.length-1)],
        date: randDate(m),
        category: allowCategories[rand(0, allowCategories.length-1)]
      });
    }
  });

  const data = { revenues, expenses, allowances };
  localStorage.setItem(key, JSON.stringify(data));
}

// ---- Login Handler ----
function handleLogin(e) {
  e.preventDefault();
  clearErrors();

  const email = document.getElementById('loginEmail').value.trim().toLowerCase();
  const password = document.getElementById('loginPassword').value;
  const btn = document.getElementById('loginBtn');
  const spinner = document.getElementById('loginSpinner');

  // Show loading
  btn.disabled = true;
  spinner.style.display = 'block';

  setTimeout(() => {
    const users = getUsers();
    const user = users.find(u => u.email === email && u.password === password);

    if (!user) {
      showError('loginError', '⚠ Invalid email or password. Please try again.');
      btn.disabled = false;
      spinner.style.display = 'none';
      return;
    }

    setSession(user);
    btn.innerHTML = '<i class="material-icons-round">check</i><span>Success!</span>';
    btn.style.background = 'linear-gradient(135deg,#10b981,#059669)';

    setTimeout(() => { window.location.href = 'dashboard.html'; }, 600);
  }, 800);
}

// ---- Signup Handler ----
function handleSignup(e) {
  e.preventDefault();
  clearErrors();

  const name     = document.getElementById('signupName').value.trim();
  const email    = document.getElementById('signupEmail').value.trim().toLowerCase();
  const password = document.getElementById('signupPassword').value;
  const confirm  = document.getElementById('signupConfirm').value;
  const btn      = document.getElementById('signupBtn');
  const spinner  = document.getElementById('signupSpinner');

  if (password !== confirm) {
    showError('signupError', '⚠ Passwords do not match.');
    return;
  }
  if (password.length < 6) {
    showError('signupError', '⚠ Password must be at least 6 characters.');
    return;
  }

  btn.disabled = true;
  spinner.style.display = 'block';

  setTimeout(() => {
    const users = getUsers();
    if (users.some(u => u.email === email)) {
      showError('signupError', '⚠ An account with this email already exists.');
      btn.disabled = false;
      spinner.style.display = 'none';
      return;
    }

    const newUser = {
      id: 'user_' + Date.now() + '_' + Math.random().toString(36).substr(2,6),
      name,
      email,
      password,
      createdAt: new Date().toISOString()
    };

    users.push(newUser);
    saveUsers(users);
    setSession(newUser);

    showSuccess('signupSuccess', '✓ Account created! Redirecting to your dashboard...');
    btn.innerHTML = '<i class="material-icons-round">check</i><span>Welcome!</span>';
    btn.style.background = 'linear-gradient(135deg,#10b981,#059669)';

    setTimeout(() => { window.location.href = 'dashboard.html'; }, 1200);
  }, 900);
}

// ---- Init ----
seedDemoAccount();
