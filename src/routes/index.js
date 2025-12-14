const express = require('express');
const router = express.Router();
const db = require('../config/db');

router.get('/', (req, res) => {
    res.render('login');
});

router.get('/signup', (req, res) => {
    res.render('signup');
});

router.post('/login', (req, res) => {
    const { user_id, password } = req.body; 
    
    const query = 'SELECT * FROM user WHERE user_id = ? AND password = ?'; 
    db.query(query, [user_id, password], (err, results) => {
        if (err) throw err;

        if (results.length > 0) {
            const user = results[0];
            req.session.user = user; 

            res.redirect('/user'); 
        } else {
            res.render('login', { error: '아이디 또는 비밀번호가 잘못되었습니다.' }); 
        }
    });
});

router.post('/signup', (req, res) => {
    // HTML의 name 속성값인 user_id, password, name, email, call을 그대로 가져옵니다.
    const { user_id, password, name, email, call } = req.body; 
    
    // DB 컬럼 순서에 주의하세요 (user_id, name, password, email, call)
    const query = 'INSERT INTO user (user_id, name, password, email, `call`) VALUES (?, ?, ?, ?, ?)';
    
    db.query(query, [user_id, name, password, email, call], (err, results) => {
        if (err) {
            console.error(err);
            if (err.code === 'ER_DUP_ENTRY') {
                return res.render('signup', { error: '이미 존재하는 아이디입니다.' });
            }
            return res.render('signup', { error: '회원가입 중 오류가 발생했습니다.' });
        }
        res.redirect('/');
    });
});

router.get('/logout', (req, res) => {
    req.session.destroy(err => {
        if (err) {
            return res.redirect('/project');
        }
        res.clearCookie('connect.sid');
        res.redirect('/');
    });
});

module.exports = router;