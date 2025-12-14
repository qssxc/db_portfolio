const express = require('express');
const router = express.Router();
const db = require('../config/db'); // 기존 DB 설정 사용

// 로그인 확인 미들웨어 (기존 코드 활용)
const requireAuth = (req, res, next) => {
    if (!req.session.user) {
        return res.redirect('/');
    }
    next();
};

// 1. 프로젝트 목록 조회 (GET /project)
router.get('/', async (req, res, next) => {
    try {
        // 프로젝트 정보와 사용된 기술들을 같이 가져오는 쿼리 (GROUP_CONCAT 사용)
        const query = `
            SELECT p.*, u.name AS author_name, 
            GROUP_CONCAT(t.tech_name SEPARATOR ', ') AS tech_stack
            FROM project p
            JOIN user u ON p.user_id = u.user_id
            LEFT JOIN project_has_tech pt ON p.project_id = pt.project_id
            LEFT JOIN tech t ON pt.tech_id = t.tech_id
            GROUP BY p.project_id
            ORDER BY p.start_date DESC  
        `;
        const [projects] = await db.promise().query(query);

        res.render('project/list', { // 뷰 파일 경로는 상황에 맞게 수정
            title: '내 포트폴리오',
            user: req.session.user,
            projects: projects
        });
    } catch (err) {
        console.error(err);
        next(err);
    }
});

// 2. 프로젝트 작성 페이지 (GET /project/write)
router.get('/write', requireAuth, async (req, res) => {
    // 작성 폼에 체크박스로 뿌려줄 기술 목록(Tech)을 가져옴
    const [techs] = await db.promise().query('SELECT * FROM tech');
    
    res.render('project/write', {
        title: '새 프로젝트 등록',
        user: req.session.user,
        techs: techs, // 뷰로 전달
        project: null
    });
});

// 3. 프로젝트 등록 처리 (POST /project) -> 가장 중요!
router.post('/', requireAuth, async (req, res, next) => {
    const userId = req.session.user.user_id; // 세션에 저장된 ID 키값 확인 필요
    const { project_name, description, url, start_date, end_date, tech_ids } = req.body;

    // tech_ids는 체크박스에서 배열로 넘어옵니다 (예: ['1', '3'])
    
    try {
        // (1) 프로젝트 테이블에 먼저 insert
        const insertProjectQuery = `
            INSERT INTO project (project_name, project_description, project_url, start_date, end_date, user_id)
            VALUES (?, ?, ?, ?, ?, ?)
        `;
        const [result] = await db.promise().query(insertProjectQuery, 
            [project_name, description, url, start_date, end_date, userId]);
        
        const newProjectId = result.insertId; // 생성된 프로젝트 ID 확보

        // (2) 선택한 기술이 있다면 연결 테이블(project_has_tech)에 insert
        if (tech_ids) {
            // tech_ids가 하나만 선택되면 문자열일 수 있어 배열로 변환
            const techs = Array.isArray(tech_ids) ? tech_ids : [tech_ids];
            
            const insertTechQuery = 'INSERT INTO project_has_tech (project_id, tech_id) VALUES ?';
            const values = techs.map(techId => [newProjectId, techId]); // [[1, 1], [1, 3]] 형태
            
            await db.promise().query(insertTechQuery, [values]);
        }
        // [수정] 등록 완료 후 내 프로필 상세 페이지로 이동
        res.redirect(`/user/${userId}`);
    } catch (err) {
        console.error(err);
        next(err);
    }
});
router.get('/edit/:id', requireAuth, async (req, res, next) => {
    try {
        const projectId = req.params.id;
        
        // 프로젝트 정보 가져오기
        const [projects] = await db.promise().query('SELECT * FROM project WHERE project_id = ?', [projectId]);
        if (projects.length === 0) return res.redirect('/user'); // 없으면 목록으로

        const project = projects[0];

        // HTML date input을 위해 날짜 포맷 변환 (YYYY-MM-DD)
        if (project.start_date) project.start_date_str = new Date(project.start_date).toISOString().split('T')[0];
        if (project.end_date) project.end_date_str = new Date(project.end_date).toISOString().split('T')[0];

        // 전체 기술 목록 (체크박스용)
        const [techs] = await db.promise().query('SELECT * FROM tech');

        // 이미 체크된 기술 확인
        const [selectedTechs] = await db.promise().query('SELECT tech_id FROM project_has_tech WHERE project_id = ?', [projectId]);
        const selectedTechIds = selectedTechs.map(t => t.tech_id); // 예: [1, 3]

        res.render('project/edit', {
            title: '프로젝트 수정',
            user: req.session.user,
            project: project,
            techs: techs,
            selectedTechIds: selectedTechIds
        });
    } catch (err) {
        console.error(err);
        next(err);
    }
});

// 2. 프로젝트 수정 처리 (POST)
router.post('/update/:id', requireAuth, async (req, res, next) => {
    try {
        const projectId = req.params.id;
        const userId = req.session.user.user_id;
        const { project_name, description, url, start_date, end_date, tech_ids } = req.body;

        // (1) 프로젝트 기본 정보 업데이트
        const updateQuery = `
            UPDATE project 
            SET project_name=?, project_description=?, project_url=?, start_date=?, end_date=? 
            WHERE project_id=? AND user_id=?
        `;
        await db.promise().query(updateQuery, [project_name, description, url, start_date, end_date, projectId, userId]);

        // (2) 기술 스택 업데이트 (기존 것 삭제 후 다시 등록)
        await db.promise().query('DELETE FROM project_has_tech WHERE project_id = ?', [projectId]);

        if (tech_ids) {
            const techs = Array.isArray(tech_ids) ? tech_ids : [tech_ids];
            const values = techs.map(tId => [projectId, tId]);
            await db.promise().query('INSERT INTO project_has_tech (project_id, tech_id) VALUES ?', [values]);
        }

        res.redirect(`/user/${userId}`); // 수정 후 내 프로필로 이동

    } catch (err) {
        console.error(err);
        next(err);
    }
});

// 3. 프로젝트 삭제 처리 (POST)
router.post('/delete/:id', requireAuth, async (req, res, next) => {
    try {
        const projectId = req.params.id;
        const userId = req.session.user.user_id;

        // 본인 프로젝트인지 확인하고 삭제 (CASCADE 설정 덕분에 연결된 기술 정보도 자동 삭제됨)
        await db.promise().query('DELETE FROM project WHERE project_id = ? AND user_id = ?', [projectId, userId]);

        res.redirect(`/user/${userId}`);
    } catch (err) {
        console.error(err);
        next(err);
    }
});
module.exports = router;