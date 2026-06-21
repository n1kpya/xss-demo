const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;

if (!fs.existsSync('./data')) fs.mkdirSync('./data');

const db = new sqlite3.Database('./data/app.db');

function escapeHtml(str) {
    if (!str) return '';
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#x27;')
        .replace(/\//g, '&#x2F;');
}

db.serialize(() => {
    db.run(`
        CREATE TABLE IF NOT EXISTS comments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT,
            comment TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    db.get('SELECT COUNT(*) as count FROM comments', (err, row) => {
        if (row.count === 0) {
            const comments = [
                ['Алиса', 'Привет! Это тестовый комментарий.'],
                ['Боб', 'Отличный сайт!'],
                ['admin', 'Добро пожаловать!'],
                ['Алиса', 'А я думаю, что это круто!'],
            ];
            comments.forEach(([user, text]) => {
                db.run('INSERT INTO comments (username, comment) VALUES (?, ?)', [user, text]);
            });
        }
    });
});

app.set('view engine', 'ejs');
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

app.get('/', (req, res) => {
    db.all('SELECT * FROM comments ORDER BY id DESC', (err, comments) => {
        res.render('index', { 
            comments: comments,
            xss: req.query.xss || ''
        });
    });
});

app.post('/comment', (req, res) => {
    const { username, comment } = req.body;
    
    db.run(
        'INSERT INTO comments (username, comment) VALUES (?, ?)',
        [username, comment],
        (err) => {
            res.redirect('/');
        }
    );
});

app.get('/search', (req, res) => {
    const query = req.query.q || '';
    res.render('search', { query: query });
});

app.get('/safe', (req, res) => {
    db.all('SELECT * FROM comments ORDER BY id DESC', (err, comments) => {
        res.render('safe', { comments: comments });
    });
});

app.post('/safe-comment', (req, res) => {
    const { username, comment } = req.body;
    
    const safeUsername = escapeHtml(username);
    const safeComment = escapeHtml(comment);
    
    db.run(
        'INSERT INTO comments (username, comment) VALUES (?, ?)',
        [safeUsername, safeComment],
        (err) => {
            res.redirect('/safe');
        }
    );
});

app.get('/safe-search', (req, res) => {
    const query = req.query.q || '';
    const safeQuery = escapeHtml(query);
    res.render('search', { query: safeQuery });
});

app.post('/delete/:id', (req, res) => {
    const id = req.params.id;
    db.run('DELETE FROM comments WHERE id = ?', [id], (err) => {
        if (err) {
            console.error('Ошибка удаления:', err);
        }
        res.redirect('/');
    });
});

app.post('/clear-all', (req, res) => {
    db.run('DELETE FROM comments', [], (err) => {
        if (err) {
            console.error('Ошибка удаления:', err);
        }
        res.redirect('/');
    });
});

app.listen(PORT, () => {
    console.log('XSS Demo app running on http://localhost:' + PORT);
});