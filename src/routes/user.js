const express = require('express');
const router = express.Router();
const db = require('../config/db');

// 1. 전체 유저 리스트 조회 (GET /user)
router.get('/', async (req, res, next) => {
    try {
        const query = 'SELECT user_id, name, email FROM user';
        const [users] = await db.promise().query(query);

        res.render('user/list', {
            title: '유저 리스트',
            user: req.session.user, // 로그인한 사용자 정보 (네비게이션바용)
            users: users
        });
    } catch (err) {
        console.error(err);
        next(err);
    }
});

// 2. 특정 유저 상세 정보 + 포트폴리오 조회 (GET /user/:id)
router.get('/:id', async (req, res, next) => {
    const targetUserId = req.params.id;

    try {
        // (1) 유저 정보 가져오기
        const userQuery = 'SELECT user_id, name, email, `call` FROM user WHERE user_id = ?';
        const [userResult] = await db.promise().query(userQuery, [targetUserId]);

        if (userResult.length === 0) {
            return res.status(404).send('존재하지 않는 유저입니다.');
        }

        // (2) 해당 유저의 프로젝트 목록 가져오기 (기술 스택 포함)
        const projectQuery = `
            SELECT p.*, GROUP_CONCAT(t.tech_name SEPARATOR ', ') AS tech_stack
            FROM project p
            LEFT JOIN project_has_tech pt ON p.project_id = pt.project_id
            LEFT JOIN tech t ON pt.tech_id = t.tech_id
            WHERE p.user_id = ?
            GROUP BY p.project_id
            ORDER BY p.start_date DESC
        `;
        const [projects] = await db.promise().query(projectQuery, [targetUserId]);

        res.render('user/detail', {
            title: `${userResult[0].name}님의 포트폴리오`,
            user: req.session.user, // 로그인한 본인 정보
            targetUser: userResult[0], // 조회 대상 유저 정보
            projects: projects
        });

    } catch (err) {
        console.error(err);
        next(err);
    }
});

module.exports = router;