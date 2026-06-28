const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'znbs_secret_key_2026';

// ============================================================
// MIDDLEWARE
// ============================================================
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(__dirname));

// File upload configuration
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const uploadDir = path.join(__dirname, 'uploads');
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + '-' + file.originalname);
    }
});
const upload = multer({ 
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: function (req, file, cb) {
        const allowedTypes = /jpeg|jpg|png|pdf|doc|docx/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);
        if (mimetype && extname) {
            return cb(null, true);
        } else {
            cb(new Error('Only images, PDF and Word documents are allowed'));
        }
    }
});

// ============================================================
// FILE PATHS
// ============================================================
const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

const CSV_FILE = path.join(DATA_DIR, 'users.csv');
const TRANSACTIONS_FILE = path.join(DATA_DIR, 'transactions.csv');
const LOANS_FILE = path.join(DATA_DIR, 'loans.csv');
const WITHDRAWALS_FILE = path.join(DATA_DIR, 'withdrawals.csv');
const TRANSFERS_FILE = path.join(DATA_DIR, 'transfers.csv');
const CARDS_FILE = path.join(DATA_DIR, 'cards.csv');
const SECURITY_LOGS_FILE = path.join(DATA_DIR, 'security_logs.csv');

// ============================================================
// USER MANAGEMENT
// ============================================================

function getUsers() {
    try {
        if (!fs.existsSync(CSV_FILE)) {
            fs.writeFileSync(CSV_FILE, 'username,email,password_hash,full_name,phone,pin,balance,kyc_status,2fa_enabled,account_number\n');
            return [];
        }
        const data = fs.readFileSync(CSV_FILE, 'utf8');
        const lines = data.trim().split('\n');
        if (lines.length < 2) return [];
        
        const headers = lines[0].split(',');
        return lines.slice(1).map(line => {
            const values = line.split(',');
            const user = {};
            headers.forEach((h, i) => user[h.trim()] = (values[i] || '').trim());
            return user;
        });
    } catch (err) {
        return [];
    }
}

function saveUsers(users) {
    const headers = ['username', 'email', 'password_hash', 'full_name', 'phone', 'pin', 'balance', 'kyc_status', '2fa_enabled', 'account_number'];
    let csv = headers.join(',') + '\n';
    users.forEach(u => {
        csv += headers.map(h => u[h] || '').join(',') + '\n';
    });
    fs.writeFileSync(CSV_FILE, csv);
}

function getTransactions() {
    try {
        if (!fs.existsSync(TRANSACTIONS_FILE)) {
            fs.writeFileSync(TRANSACTIONS_FILE, 'username,type,amount,description,date,balance_after\n');
            return [];
        }
        const data = fs.readFileSync(TRANSACTIONS_FILE, 'utf8');
        const lines = data.trim().split('\n');
        if (lines.length < 2) return [];
        
        const headers = lines[0].split(',');
        return lines.slice(1).map(line => {
            const values = line.split(',');
            const tx = {};
            headers.forEach((h, i) => tx[h.trim()] = (values[i] || '').trim());
            return tx;
        });
    } catch (err) {
        return [];
    }
}

function saveTransaction(username, type, amount, description, balanceAfter) {
    const tx = {
        username: username,
        type: type,
        amount: amount,
        description: description,
        date: new Date().toISOString(),
        balance_after: balanceAfter
    };
    const headers = ['username', 'type', 'amount', 'description', 'date', 'balance_after'];
    let csv = headers.join(',') + '\n';
    csv += headers.map(h => tx[h] || '').join(',') + '\n';
    fs.appendFileSync(TRANSACTIONS_FILE, csv);
}

function getLoans() {
    try {
        if (!fs.existsSync(LOANS_FILE)) {
            fs.writeFileSync(LOANS_FILE, 'username,type,amount,balance,interest_rate,term_months,status,application_date,documents\n');
            return [];
        }
        const data = fs.readFileSync(LOANS_FILE, 'utf8');
        const lines = data.trim().split('\n');
        if (lines.length < 2) return [];
        const headers = lines[0].split(',');
        return lines.slice(1).map(line => {
            const values = line.split(',');
            const l = {};
            headers.forEach((h, i) => l[h.trim()] = (values[i] || '').trim());
            return l;
        });
    } catch (err) {
        return [];
    }
}

function saveLoan(username, type, amount, balance, interestRate, termMonths, status, documents) {
    const l = {
        username: username,
        type: type,
        amount: amount,
        balance: balance,
        interest_rate: interestRate,
        term_months: termMonths,
        status: status || 'pending',
        application_date: new Date().toISOString(),
        documents: documents || ''
    };
    const headers = ['username', 'type', 'amount', 'balance', 'interest_rate', 'term_months', 'status', 'application_date', 'documents'];
    let csv = headers.join(',') + '\n';
    csv += headers.map(h => l[h] || '').join(',') + '\n';
    fs.appendFileSync(LOANS_FILE, csv);
}

function getWithdrawals() {
    try {
        if (!fs.existsSync(WITHDRAWALS_FILE)) {
            fs.writeFileSync(WITHDRAWALS_FILE, 'username,amount,method,status,date,description\n');
            return [];
        }
        const data = fs.readFileSync(WITHDRAWALS_FILE, 'utf8');
        const lines = data.trim().split('\n');
        if (lines.length < 2) return [];
        const headers = lines[0].split(',');
        return lines.slice(1).map(line => {
            const values = line.split(',');
            const w = {};
            headers.forEach((h, i) => w[h.trim()] = (values[i] || '').trim());
            return w;
        });
    } catch (err) {
        return [];
    }
}

function saveWithdrawal(username, amount, method, status, description) {
    const w = {
        username: username,
        amount: amount,
        method: method,
        status: status || 'pending',
        date: new Date().toISOString(),
        description: description || ''
    };
    const headers = ['username', 'amount', 'method', 'status', 'date', 'description'];
    let csv = headers.join(',') + '\n';
    csv += headers.map(h => w[h] || '').join(',') + '\n';
    fs.appendFileSync(WITHDRAWALS_FILE, csv);
}

function getTransfers() {
    try {
        if (!fs.existsSync(TRANSFERS_FILE)) {
            fs.writeFileSync(TRANSFERS_FILE, 'username,amount,to_account,status,date,description\n');
            return [];
        }
        const data = fs.readFileSync(TRANSFERS_FILE, 'utf8');
        const lines = data.trim().split('\n');
        if (lines.length < 2) return [];
        const headers = lines[0].split(',');
        return lines.slice(1).map(line => {
            const values = line.split(',');
            const t = {};
            headers.forEach((h, i) => t[h.trim()] = (values[i] || '').trim());
            return t;
        });
    } catch (err) {
        return [];
    }
}

function saveTransfer(username, amount, toAccount, status, description) {
    const t = {
        username: username,
        amount: amount,
        to_account: toAccount,
        status: status || 'pending',
        date: new Date().toISOString(),
        description: description || ''
    };
    const headers = ['username', 'amount', 'to_account', 'status', 'date', 'description'];
    let csv = headers.join(',') + '\n';
    csv += headers.map(h => t[h] || '').join(',') + '\n';
    fs.appendFileSync(TRANSFERS_FILE, csv);
}

function getCards() {
    try {
        if (!fs.existsSync(CARDS_FILE)) {
            fs.writeFileSync(CARDS_FILE, 'username,type,number,name,expiry,cvv,status,color,daily_limit\n');
            return [];
        }
        const data = fs.readFileSync(CARDS_FILE, 'utf8');
        const lines = data.trim().split('\n');
        if (lines.length < 2) return [];
        const headers = lines[0].split(',');
        return lines.slice(1).map(line => {
            const values = line.split(',');
            const c = {};
            headers.forEach((h, i) => c[h.trim()] = (values[i] || '').trim());
            return c;
        });
    } catch (err) {
        return [];
    }
}

function saveCard(username, type, number, name, expiry, cvv, status, color, dailyLimit) {
    const c = {
        username: username,
        type: type,
        number: number,
        name: name,
        expiry: expiry,
        cvv: cvv,
        status: status || 'active',
        color: color || '#36454f',
        daily_limit: dailyLimit || '10000'
    };
    const headers = ['username', 'type', 'number', 'name', 'expiry', 'cvv', 'status', 'color', 'daily_limit'];
    let csv = headers.join(',') + '\n';
    csv += headers.map(h => c[h] || '').join(',') + '\n';
    fs.appendFileSync(CARDS_FILE, csv);
}

function getSecurityLogs() {
    try {
        if (!fs.existsSync(SECURITY_LOGS_FILE)) {
            fs.writeFileSync(SECURITY_LOGS_FILE, 'username,action,description,ip,date\n');
            return [];
        }
        const data = fs.readFileSync(SECURITY_LOGS_FILE, 'utf8');
        const lines = data.trim().split('\n');
        if (lines.length < 2) return [];
        const headers = lines[0].split(',');
        return lines.slice(1).map(line => {
            const values = line.split(',');
            const log = {};
            headers.forEach((h, i) => log[h.trim()] = (values[i] || '').trim());
            return log;
        });
    } catch (err) {
        return [];
    }
}

function saveSecurityLog(username, action, description, ip) {
    const log = {
        username: username,
        action: action,
        description: description,
        ip: ip || '127.0.0.1',
        date: new Date().toISOString()
    };
    const headers = ['username', 'action', 'description', 'ip', 'date'];
    let csv = headers.join(',') + '\n';
    csv += headers.map(h => log[h] || '').join(',') + '\n';
    fs.appendFileSync(SECURITY_LOGS_FILE, csv);
}

function hashPassword(password) {
    return crypto.createHash('sha256').update(password).digest('base64');
}

function generateAccountNumber() {
    return 'ZNBS-' + String(Math.floor(Math.random() * 999999)).padStart(6, '0');
}

function generateCardNumber() {
    const part1 = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
    const part2 = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
    const part3 = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
    const part4 = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
    return part1 + ' ' + part2 + ' ' + part3 + ' ' + part4;
}

function generateCVV() {
    return String(Math.floor(Math.random() * 900) + 100);
}

function generateExpiry() {
    const month = String(Math.floor(Math.random() * 12) + 1).padStart(2, '0');
    const year = String(parseInt(new Date().getFullYear().toString().slice(-2)) + 3);
    return month + '/' + year;
}

function findUser(users, identifier) {
    return users.find(u => 
        u.username && u.username.toLowerCase() === identifier.toLowerCase() ||
        u.email && u.email.toLowerCase() === identifier.toLowerCase() ||
        u.phone && u.phone === identifier
    );
}

function updateBalance(username, amount) {
    const users = getUsers();
    const user = users.find(u => u.username === username);
    if (user) {
        const currentBalance = parseFloat(user.balance) || 0;
        user.balance = (currentBalance + amount).toFixed(2);
        saveUsers(users);
        return true;
    }
    return false;
}

function updateCardStatus(username, cardNumber, newStatus) {
    const cards = getCards();
    const card = cards.find(c => c.username === username && c.number === cardNumber);
    if (card) {
        card.status = newStatus;
        const headers = ['username', 'type', 'number', 'name', 'expiry', 'cvv', 'status', 'color', 'daily_limit'];
        let csv = headers.join(',') + '\n';
        cards.forEach(c => {
            csv += headers.map(h => c[h] || '').join(',') + '\n';
        });
        fs.writeFileSync(CARDS_FILE, csv);
        return true;
    }
    return false;
}

// ============================================================
// CREATE DEFAULT USER
// ============================================================

function ensureDefaultUser() {
    const users = getUsers();
    if (users.length === 0) {
        const defaultUser = {
            username: 'demo',
            email: 'demo@znbs.co.zm',
            password_hash: hashPassword('demo123'),
            full_name: 'John Demo',
            phone: '+260971234567',
            pin: '1234',
            balance: '1250.00',
            kyc_status: 'verified',
            '2fa_enabled': 'false',
            account_number: 'ZNBS-123456'
        };
        users.push(defaultUser);
        saveUsers(users);
        console.log('✅ Default user created: demo / demo123');
    }
}
ensureDefaultUser();

// ============================================================
// AUTHENTICATION ROUTES
// ============================================================

// Login with Username/Password
app.post('/api/auth/login', (req, res) => {
    try {
        const { username, password } = req.body;
        const users = getUsers();
        const user = users.find(u => u.username === username || u.email === username);
        
        if (!user) {
            return res.status(401).json({ success: false, message: 'User not found' });
        }
        
        const hashed = hashPassword(password);
        if (user.password_hash !== hashed) {
            return res.status(401).json({ success: false, message: 'Invalid password' });
        }
        
        const token = jwt.sign({ username: user.username }, JWT_SECRET, { expiresIn: '24h' });
        saveSecurityLog(user.username, 'login', 'Successful login', req.ip);
        
        res.json({
            success: true,
            data: {
                token: token,
                user: {
                    username: user.username,
                    full_name: user.full_name,
                    email: user.email,
                    phone: user.phone,
                    balance: user.balance,
                    account_number: user.account_number,
                    kyc_status: user.kyc_status
                }
            }
        });
    } catch (err) {
        res.status(400).json({ success: false, message: 'Invalid request' });
    }
});

// Login with Phone + PIN
app.post('/api/auth/login-pin', (req, res) => {
    try {
        let { phone, pin } = req.body;
        phone = phone.replace(/\s/g, '');
        if (!phone.startsWith('+')) {
            phone = '+260' + phone;
        }
        
        const users = getUsers();
        const user = users.find(u => u.phone === phone);
        
        if (!user) {
            return res.status(401).json({ success: false, message: 'Phone number not found' });
        }
        
        if (user.pin !== pin) {
            return res.status(401).json({ success: false, message: 'Invalid PIN' });
        }
        
        const token = jwt.sign({ username: user.username }, JWT_SECRET, { expiresIn: '24h' });
        saveSecurityLog(user.username, 'login', 'Successful PIN login', req.ip);
        
        res.json({
            success: true,
            data: {
                token: token,
                user: {
                    username: user.username,
                    full_name: user.full_name,
                    email: user.email,
                    phone: user.phone,
                    balance: user.balance,
                    account_number: user.account_number,
                    kyc_status: user.kyc_status
                }
            }
        });
    } catch (err) {
        res.status(400).json({ success: false, message: 'Invalid request' });
    }
});

// Register
app.post('/api/auth/register', (req, res) => {
    try {
        const { full_name, phone, email, pin } = req.body;
        
        if (!full_name || !phone || !pin) {
            return res.status(400).json({ success: false, message: 'All fields are required' });
        }
        
        let formattedPhone = phone.replace(/\s/g, '');
        if (!formattedPhone.startsWith('+')) {
            formattedPhone = '+260' + formattedPhone;
        }
        
        if (pin.length !== 4 || !/^\d{4}$/.test(pin)) {
            return res.status(400).json({ success: false, message: 'PIN must be 4 digits' });
        }
        
        const users = getUsers();
        if (users.some(u => u.phone === formattedPhone)) {
            return res.status(400).json({ success: false, message: 'Phone number already registered' });
        }
        
        const accountNumber = generateAccountNumber();
        const username = full_name.toLowerCase().replace(/\s/g, '.') + Math.floor(Math.random() * 100);
        
        const newUser = {
            username: username,
            email: email || '',
            password_hash: hashPassword('Password123!'),
            full_name: full_name,
            phone: formattedPhone,
            pin: pin,
            balance: '0.00',
            kyc_status: 'pending',
            '2fa_enabled': 'false',
            account_number: accountNumber
        };
        
        users.push(newUser);
        saveUsers(users);
        saveSecurityLog(username, 'register', 'New account registered', req.ip);
        
        res.json({ success: true, message: 'Registration successful' });
    } catch (err) {
        res.status(400).json({ success: false, message: 'Invalid request' });
    }
});

// Verify Token
app.get('/api/auth/verify', (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
        return res.status(401).json({ success: false, message: 'No token provided' });
    }
    try {
        jwt.verify(token, JWT_SECRET);
        res.json({ success: true });
    } catch (err) {
        res.status(401).json({ success: false, message: 'Invalid token' });
    }
});

// ============================================================
// USER ROUTES
// ============================================================

// Get User
app.get('/api/user', (req, res) => {
    const username = req.query.username || 'demo';
    const users = getUsers();
    const user = users.find(u => u.username === username);
    if (user) {
        res.json({
            success: true,
            data: {
                username: user.username,
                full_name: user.full_name,
                email: user.email,
                phone: user.phone,
                balance: user.balance,
                account_number: user.account_number,
                kyc_status: user.kyc_status,
                '2fa_enabled': user['2fa_enabled']
            }
        });
    } else {
        res.json({
            success: true,
            data: {
                username: 'demo',
                full_name: 'John Demo',
                email: 'demo@znbs.co.zm',
                phone: '+260971234567',
                balance: '1250.00',
                account_number: 'ZNBS-123456',
                kyc_status: 'verified',
                '2fa_enabled': 'false'
            }
        });
    }
});

// Update User
app.post('/api/user/update', (req, res) => {
    try {
        const { username, full_name, email, phone } = req.body;
        const users = getUsers();
        const user = users.find(u => u.username === username);
        if (user) {
            if (full_name) user.full_name = full_name;
            if (email) user.email = email;
            if (phone) user.phone = phone;
            saveUsers(users);
            saveSecurityLog(username, 'profile_update', 'Profile updated', req.ip);
            res.json({ success: true, message: 'Profile updated successfully' });
        } else {
            res.status(404).json({ success: false, message: 'User not found' });
        }
    } catch (err) {
        res.status(400).json({ success: false, message: 'Invalid request' });
    }
});

// Change Password
app.post('/api/user/change-password', (req, res) => {
    try {
        const { username, current_password, new_password } = req.body;
        const users = getUsers();
        const user = users.find(u => u.username === username);
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        
        const hashed = hashPassword(current_password);
        if (user.password_hash !== hashed) {
            return res.status(401).json({ success: false, message: 'Current password is incorrect' });
        }
        
        user.password_hash = hashPassword(new_password);
        saveUsers(users);
        saveSecurityLog(username, 'password_change', 'Password changed', req.ip);
        res.json({ success: true, message: 'Password changed successfully' });
    } catch (err) {
        res.status(400).json({ success: false, message: 'Invalid request' });
    }
});

// Request Password Reset
app.post('/api/user/reset-password', (req, res) => {
    try {
        const { email } = req.body;
        const users = getUsers();
        const user = users.find(u => u.email === email);
        if (!user) {
            return res.status(404).json({ success: false, message: 'Email not found' });
        }
        saveSecurityLog(user.username, 'password_reset_request', 'Password reset requested', req.ip);
        res.json({ success: true, message: 'Password reset link sent to your email' });
    } catch (err) {
        res.status(400).json({ success: false, message: 'Invalid request' });
    }
});

// Toggle 2FA
app.post('/api/user/toggle-2fa', (req, res) => {
    try {
        const { username, enabled } = req.body;
        const users = getUsers();
        const user = users.find(u => u.username === username);
        if (user) {
            user['2fa_enabled'] = enabled ? 'true' : 'false';
            saveUsers(users);
            saveSecurityLog(username, '2fa_toggle', enabled ? '2FA enabled' : '2FA disabled', req.ip);
            res.json({ success: true, message: '2FA settings updated' });
        } else {
            res.status(404).json({ success: false, message: 'User not found' });
        }
    } catch (err) {
        res.status(400).json({ success: false, message: 'Invalid request' });
    }
});

// ============================================================
// TRANSACTION ROUTES
// ============================================================

// Get Transactions
app.get('/api/transactions', (req, res) => {
    const username = req.query.username || '';
    const transactions = getTransactions().filter(t => t.username === username);
    res.json({ success: true, data: transactions });
});

// Deposit
app.post('/api/deposit', (req, res) => {
    try {
        const { username, amount, method } = req.body;
        if (isNaN(amount) || amount <= 0) {
            return res.status(400).json({ success: false, message: 'Invalid amount' });
        }
        
        if (updateBalance(username, amount)) {
            const users = getUsers();
            const user = users.find(u => u.username === username);
            saveTransaction(username, 'credit', amount, 'Deposit via ' + (method || 'Bank Transfer'), user.balance);
            saveSecurityLog(username, 'deposit', 'Deposit of K' + amount + ' via ' + (method || 'Bank Transfer'), req.ip);
            res.json({ success: true, balance: parseFloat(user.balance) });
        } else {
            res.status(404).json({ success: false, message: 'User not found' });
        }
    } catch (err) {
        res.status(400).json({ success: false, message: 'Invalid request' });
    }
});

// Withdraw (pending)
app.post('/api/withdraw', (req, res) => {
    try {
        const { username, amount, method } = req.body;
        if (isNaN(amount) || amount <= 0) {
            return res.status(400).json({ success: false, message: 'Invalid amount' });
        }
        
        const users = getUsers();
        const user = users.find(u => u.username === username);
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        
        const currentBalance = parseFloat(user.balance) || 0;
        if (amount > currentBalance) {
            return res.status(400).json({ success: false, message: 'Insufficient balance' });
        }
        
        saveWithdrawal(username, amount, method || 'Bank Transfer', 'pending', 'Withdrawal request');
        saveSecurityLog(username, 'withdrawal_request', 'Withdrawal of K' + amount + ' requested', req.ip);
        
        res.json({ success: true, message: 'Withdrawal request submitted for approval', balance: currentBalance });
    } catch (err) {
        res.status(400).json({ success: false, message: 'Invalid request' });
    }
});

// Transfer (pending)
app.post('/api/transfer', (req, res) => {
    try {
        const { username, amount, toAccount } = req.body;
        if (isNaN(amount) || amount <= 0) {
            return res.status(400).json({ success: false, message: 'Invalid amount' });
        }
        
        const users = getUsers();
        const user = users.find(u => u.username === username);
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        
        const currentBalance = parseFloat(user.balance) || 0;
        if (amount > currentBalance) {
            return res.status(400).json({ success: false, message: 'Insufficient balance' });
        }
        
        saveTransfer(username, amount, toAccount || 'Other Account', 'pending', 'Transfer request');
        saveSecurityLog(username, 'transfer_request', 'Transfer of K' + amount + ' to ' + (toAccount || 'Other Account') + ' requested', req.ip);
        
        res.json({ success: true, message: 'Transfer request submitted for approval', balance: currentBalance });
    } catch (err) {
        res.status(400).json({ success: false, message: 'Invalid request' });
    }
});

// Bill Payment
app.post('/api/bill-payment', (req, res) => {
    try {
        const { username, amount, billType, accountNumber } = req.body;
        if (isNaN(amount) || amount <= 0) {
            return res.status(400).json({ success: false, message: 'Invalid amount' });
        }
        
        const users = getUsers();
        const user = users.find(u => u.username === username);
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        
        const currentBalance = parseFloat(user.balance) || 0;
        if (amount > currentBalance) {
            return res.status(400).json({ success: false, message: 'Insufficient balance' });
        }
        
        if (updateBalance(username, -amount)) {
            const updatedUsers = getUsers();
            const updatedUser = updatedUsers.find(u => u.username === username);
            saveTransaction(username, 'debit', amount, 'Bill Payment - ' + (billType || 'ZESCO') + ' (Account: ' + (accountNumber || '') + ')', updatedUser.balance);
            saveSecurityLog(username, 'bill_payment', 'Bill payment of K' + amount + ' to ' + (billType || 'ZESCO'), req.ip);
            res.json({ success: true, balance: parseFloat(updatedUser.balance) });
        }
    } catch (err) {
        res.status(400).json({ success: false, message: 'Invalid request' });
    }
});

// Airtime
app.post('/api/airtime', (req, res) => {
    try {
        const { username, amount, network, phone } = req.body;
        if (isNaN(amount) || amount <= 0) {
            return res.status(400).json({ success: false, message: 'Invalid amount' });
        }
        
        const users = getUsers();
        const user = users.find(u => u.username === username);
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        
        const currentBalance = parseFloat(user.balance) || 0;
        if (amount > currentBalance) {
            return res.status(400).json({ success: false, message: 'Insufficient balance' });
        }
        
        if (updateBalance(username, -amount)) {
            const updatedUsers = getUsers();
            const updatedUser = updatedUsers.find(u => u.username === username);
            saveTransaction(username, 'debit', amount, 'Airtime - ' + (network || 'MTN') + ' to ' + (phone || ''), updatedUser.balance);
            saveSecurityLog(username, 'airtime', 'Airtime purchase of K' + amount + ' on ' + (network || 'MTN'), req.ip);
            res.json({ success: true, balance: parseFloat(updatedUser.balance) });
        }
    } catch (err) {
        res.status(400).json({ success: false, message: 'Invalid request' });
    }
});

// ============================================================
// LOAN ROUTES
// ============================================================

// Get Loans
app.get('/api/loans', (req, res) => {
    const username = req.query.username || '';
    const loans = getLoans().filter(l => l.username === username);
    res.json({ success: true, data: loans });
});

// Apply Loan
app.post('/api/apply-loan', upload.array('documents', 5), (req, res) => {
    try {
        const { username, type, amount, term, purpose } = req.body;
        const files = req.files || [];
        const documentNames = files.map(f => f.filename).join(',');
        
        if (!username || !type || isNaN(amount) || amount <= 0 || isNaN(term) || term <= 0) {
            return res.status(400).json({ success: false, message: 'Invalid loan application data' });
        }
        
        let interestRate = 12.5;
        if (type === 'Personal Loan') interestRate = 18.0;
        else if (type === 'Auto Loan') interestRate = 14.0;
        else if (type === 'Education Loan') interestRate = 10.0;
        else if (type === 'Business Loan') interestRate = 15.0;
        
        saveLoan(username, type, amount, amount, interestRate, term, 'pending', documentNames);
        saveSecurityLog(username, 'loan_application', 'Loan application for ' + type + ' of K' + amount, req.ip);
        
        res.json({ success: true, message: 'Loan application submitted successfully' });
    } catch (err) {
        res.status(400).json({ success: false, message: 'Invalid request' });
    }
});

// ============================================================
// CARD ROUTES
// ============================================================

// Get Cards
app.get('/api/cards', (req, res) => {
    const username = req.query.username || '';
    const cards = getCards().filter(c => c.username === username);
    res.json({ success: true, data: cards });
});

// Request Card
app.post('/api/cards/request', (req, res) => {
    try {
        const { username, type, name, color, daily_limit } = req.body;
        if (!username || !type || !name) {
            return res.status(400).json({ success: false, message: 'All fields are required' });
        }
        
        const cardNumber = generateCardNumber();
        const expiry = generateExpiry();
        const cvv = generateCVV();
        
        saveCard(username, type, cardNumber, name, expiry, cvv, 'active', color || '#36454f', daily_limit || '10000');
        saveSecurityLog(username, 'card_request', 'Card requested: ' + type, req.ip);
        
        res.json({ success: true, message: 'Card requested successfully', data: { number: cardNumber, expiry: expiry } });
    } catch (err) {
        res.status(400).json({ success: false, message: 'Invalid request' });
    }
});

// Update Card Status
app.post('/api/cards/update-status', (req, res) => {
    try {
        const { username, card_number, status } = req.body;
        if (!username || !card_number || !status) {
            return res.status(400).json({ success: false, message: 'All fields are required' });
        }
        
        if (updateCardStatus(username, card_number, status)) {
            saveSecurityLog(username, 'card_status_update', 'Card status changed to: ' + status, req.ip);
            res.json({ success: true, message: 'Card status updated successfully' });
        } else {
            res.status(404).json({ success: false, message: 'Card not found' });
        }
    } catch (err) {
        res.status(400).json({ success: false, message: 'Invalid request' });
    }
});

// ============================================================
// ADMIN ROUTES
// ============================================================

// Get Pending Withdrawals
app.get('/api/admin/pending-withdrawals', (req, res) => {
    const withdrawals = getWithdrawals().filter(w => w.status === 'pending');
    res.json({ success: true, data: withdrawals });
});

// Approve Withdrawal
app.post('/api/admin/approve-withdrawal', (req, res) => {
    try {
        const { index } = req.body;
        const withdrawals = getWithdrawals();
        if (index >= withdrawals.length) {
            return res.status(400).json({ success: false, message: 'Invalid index' });
        }
        
        const w = withdrawals[index];
        if (w.status !== 'pending') {
            return res.status(400).json({ success: false, message: 'Already processed' });
        }
        
        if (updateBalance(w.username, -parseFloat(w.amount))) {
            w.status = 'approved';
            const allWithdrawals = getWithdrawals();
            allWithdrawals[index] = w;
            const headers = ['username', 'amount', 'method', 'status', 'date', 'description'];
            let csv = headers.join(',') + '\n';
            allWithdrawals.forEach(w2 => {
                csv += headers.map(h => w2[h] || '').join(',') + '\n';
            });
            fs.writeFileSync(WITHDRAWALS_FILE, csv);
            
            const user = getUsers().find(u => u.username === w.username);
            saveTransaction(w.username, 'debit', w.amount, 'Withdrawal via ' + w.method, user?.balance || '0.00');
            saveSecurityLog(w.username, 'withdrawal_approved', 'Withdrawal of K' + w.amount + ' approved', req.ip);
            
            res.json({ success: true, message: 'Withdrawal approved' });
        } else {
            res.status(400).json({ success: false, message: 'Failed to update balance' });
        }
    } catch (err) {
        res.status(400).json({ success: false, message: 'Invalid request' });
    }
});

// Reject Withdrawal
app.post('/api/admin/reject-withdrawal', (req, res) => {
    try {
        const { index } = req.body;
        const withdrawals = getWithdrawals();
        if (index >= withdrawals.length) {
            return res.status(400).json({ success: false, message: 'Invalid index' });
        }
        
        const w = withdrawals[index];
        w.status = 'rejected';
        const allWithdrawals = getWithdrawals();
        allWithdrawals[index] = w;
        const headers = ['username', 'amount', 'method', 'status', 'date', 'description'];
        let csv = headers.join(',') + '\n';
        allWithdrawals.forEach(w2 => {
            csv += headers.map(h => w2[h] || '').join(',') + '\n';
        });
        fs.writeFileSync(WITHDRAWALS_FILE, csv);
        
        saveSecurityLog(w.username, 'withdrawal_rejected', 'Withdrawal of K' + w.amount + ' rejected', req.ip);
        
        res.json({ success: true, message: 'Withdrawal rejected' });
    } catch (err) {
        res.status(400).json({ success: false, message: 'Invalid request' });
    }
});

// Get Pending Transfers
app.get('/api/admin/pending-transfers', (req, res) => {
    const transfers = getTransfers().filter(t => t.status === 'pending');
    res.json({ success: true, data: transfers });
});

// Approve Transfer
app.post('/api/admin/approve-transfer', (req, res) => {
    try {
        const { index } = req.body;
        const transfers = getTransfers();
        if (index >= transfers.length) {
            return res.status(400).json({ success: false, message: 'Invalid index' });
        }
        
        const t = transfers[index];
        if (t.status !== 'pending') {
            return res.status(400).json({ success: false, message: 'Already processed' });
        }
        
        if (updateBalance(t.username, -parseFloat(t.amount))) {
            t.status = 'approved';
            const allTransfers = getTransfers();
            allTransfers[index] = t;
            const headers = ['username', 'amount', 'to_account', 'status', 'date', 'description'];
            let csv = headers.join(',') + '\n';
            allTransfers.forEach(t2 => {
                csv += headers.map(h => t2[h] || '').join(',') + '\n';
            });
            fs.writeFileSync(TRANSFERS_FILE, csv);
            
            const user = getUsers().find(u => u.username === t.username);
            saveTransaction(t.username, 'debit', t.amount, 'Transfer to ' + t.to_account, user?.balance || '0.00');
            saveSecurityLog(t.username, 'transfer_approved', 'Transfer of K' + t.amount + ' approved', req.ip);
            
            res.json({ success: true, message: 'Transfer approved' });
        } else {
            res.status(400).json({ success: false, message: 'Failed to update balance' });
        }
    } catch (err) {
        res.status(400).json({ success: false, message: 'Invalid request' });
    }
});

// Reject Transfer
app.post('/api/admin/reject-transfer', (req, res) => {
    try {
        const { index } = req.body;
        const transfers = getTransfers();
        if (index >= transfers.length) {
            return res.status(400).json({ success: false, message: 'Invalid index' });
        }
        
        const t = transfers[index];
        t.status = 'rejected';
        const allTransfers = getTransfers();
        allTransfers[index] = t;
        const headers = ['username', 'amount', 'to_account', 'status', 'date', 'description'];
        let csv = headers.join(',') + '\n';
        allTransfers.forEach(t2 => {
            csv += headers.map(h => t2[h] || '').join(',') + '\n';
        });
        fs.writeFileSync(TRANSFERS_FILE, csv);
        
        saveSecurityLog(t.username, 'transfer_rejected', 'Transfer of K' + t.amount + ' rejected', req.ip);
        
        res.json({ success: true, message: 'Transfer rejected' });
    } catch (err) {
        res.status(400).json({ success: false, message: 'Invalid request' });
    }
});

// Approve Loan
app.post('/api/admin/approve-loan', (req, res) => {
    try {
        const { index } = req.body;
        const loans = getLoans();
        if (index >= loans.length) {
            return res.status(400).json({ success: false, message: 'Invalid index' });
        }
        
        const loan = loans[index];
        if (loan.status !== 'pending') {
            return res.status(400).json({ success: false, message: 'Already processed' });
        }
        
        loan.status = 'approved';
        const allLoans = getLoans();
        allLoans[index] = loan;
        const headers = ['username', 'type', 'amount', 'balance', 'interest_rate', 'term_months', 'status', 'application_date', 'documents'];
        let csv = headers.join(',') + '\n';
        allLoans.forEach(l => {
            csv += headers.map(h => l[h] || '').join(',') + '\n';
        });
        fs.writeFileSync(LOANS_FILE, csv);
        
        saveSecurityLog(loan.username, 'loan_approved', 'Loan approved for ' + loan.type, req.ip);
        
        res.json({ success: true, message: 'Loan approved' });
    } catch (err) {
        res.status(400).json({ success: false, message: 'Invalid request' });
    }
});

// Reject Loan
app.post('/api/admin/reject-loan', (req, res) => {
    try {
        const { index } = req.body;
        const loans = getLoans();
        if (index >= loans.length) {
            return res.status(400).json({ success: false, message: 'Invalid index' });
        }
        
        const loan = loans[index];
        loan.status = 'rejected';
        const allLoans = getLoans();
        allLoans[index] = loan;
        const headers = ['username', 'type', 'amount', 'balance', 'interest_rate', 'term_months', 'status', 'application_date', 'documents'];
        let csv = headers.join(',') + '\n';
        allLoans.forEach(l => {
            csv += headers.map(h => l[h] || '').join(',') + '\n';
        });
        fs.writeFileSync(LOANS_FILE, csv);
        
        saveSecurityLog(loan.username, 'loan_rejected', 'Loan rejected for ' + loan.type, req.ip);
        
        res.json({ success: true, message: 'Loan rejected' });
    } catch (err) {
        res.status(400).json({ success: false, message: 'Invalid request' });
    }
});

// Admin Stats
app.get('/api/admin/stats', (req, res) => {
    const pendingWithdrawals = getWithdrawals().filter(w => w.status === 'pending').length;
    const pendingTransfers = getTransfers().filter(t => t.status === 'pending').length;
    const pendingLoans = getLoans().filter(l => l.status === 'pending').length;
    const totalUsers = getUsers().length;
    
    res.json({
        success: true,
        data: {
            pendingWithdrawals: pendingWithdrawals,
            pendingTransfers: pendingTransfers,
            pendingLoans: pendingLoans,
            totalUsers: totalUsers
        }
    });
});

// ============================================================
// SERVE HTML FILES
// ============================================================

// Serve index.html at root
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Serve all HTML files
const htmlFiles = [
    'znbs-login.html', 'login.html', 'dashboard.html',
    'aboutus.html', 'boardteam.html', 'management.html',
    'loans.html', 'admin.html', 'card-management.html',
    'security.html', 'settings.html', 'account-management.html',
    'kyc.html', 'faq.html', 'branchlocator.html',
    'mortgageloans.html', 'bankingloans.html'
];

htmlFiles.forEach(file => {
    app.get(`/${file}`, (req, res) => {
        res.sendFile(path.join(__dirname, file));
    });
});

// ============================================================
// START SERVER
// ============================================================

app.listen(PORT, '0.0.0.0', () => {
    console.log('='.repeat(70));
    console.log('🏦 ZNBS BANK SYSTEM - DEPLOYED');
    console.log('='.repeat(70));
    console.log('✅ Server running on port: ' + PORT);
    console.log('📋 Test Credentials:');
    console.log('   Username: demo');
    console.log('   Password: demo123');
    console.log('   Phone: +260971234567');
    console.log('   PIN: 1234');
    console.log('='.repeat(70));
});