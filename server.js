const express = require('express');
const multer = require('multer');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 8000;
const UPLOAD_DIR = path.resolve('./public/file');
const DB_FILE = path.resolve('./data/db.json');

// ========================
// DATABASE (JSON) SETUP
// ========================
if (!fs.existsSync('./data')) fs.mkdirSync('./data');
if (!fs.existsSync(DB_FILE)) fs.writeFileSync(DB_FILE, JSON.stringify([]));

const getDB = () => JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
const saveDB = (data) => fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));

// ========================
// CONFIGURATION
// ========================
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

function generateShortCode(length = 6) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < length; i++) result += chars.charAt(Math.floor(Math.random() * chars.length));
    return result;
}

// 1. Upload File
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, UPLOAD_DIR),
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        cb(null, `${Date.now()}-${generateShortCode(4)}${ext}`);
    }
});
const upload = multer({ storage, limits: { fileSize: 50 * 1024 * 1024 } });

app.post('/upload', upload.single('file'), (req, res) => {
    if (!req.file) return res.status(400).json({ status: false, message: 'No file uploaded' });

    const shortCode = generateShortCode();
    const { filename, originalname, size, mimetype } = req.file;

    const db = getDB();
    db.push({
        shortCode,
        filename,
        originalName: originalname,
        uploadedAt: new Date().toISOString(),
        size,
        mimetype,
        accessCount: 0
    });
    saveDB(db);

    const host = req.get('host');
    res.status(201).json({
        status: true,
        data: {
            shortCode,
            url: `http://${host}/${shortCode}`
        }
    });
});

// 2. Redirect / Access
app.get('/:shortCode', (req, res) => {
    const { shortCode } = req.params;
    if (shortCode === 'favicon.ico') return res.status(404).end();

    const db = getDB();
    const fileData = db.find(item => item.shortCode === shortCode);

    if (!fileData) return res.status(404).send('File not found');

    // Update access count
    fileData.accessCount++;
    saveDB(db);

    const filePath = path.join(UPLOAD_DIR, fileData.filename);
    res.sendFile(filePath);
});

app.listen(PORT, () => {
    console.log(`🚀 Server ZAMAYUKA (Termux Edition) running on http://localhost:${PORT}`);
});
