// express module 불러오기
const express = require('express');
// 라우터 생성
const router = express.Router();
// 라우팅 설정
router.route('/write')
.get((req,res) =>{
    // 로그인 여부 확인
    if (!req.session.userid) {
        return res.redirect('/users/login');
    }

    res.render('write', { userid: req.session.userid });
})
.post(async(req,res) =>{

    // 로그인 여부 확인
    if (!req.session.userid) {
        return res.redirect('/users/login');
    }

    // 세션에서 로그인한 아이디 가져오기
    const userid = req.session.userid;
    const { title, content } = req.body;

    if (!title || !content){
        return res.status(400).send('필수값이 입력되지 않았습니다.');
    }

    // mysql 연결 불러오기
    let dbConn = require('../db/dbConnect');

    // 글 등록
    try{
        let sql = `insert into board values(NULL, ?, ?, ?, 0, now(), '')`;
        let [results] = await dbConn.query(sql, [userid, title, content]);

        console.log('글 등록 성공', results);
      return res.redirect('/board/list?success=write');
    } catch(err) {
        console.error('쿼리 실행 오류:', err);
        return res.status(400).send('쿼리 실행 오류');
    }
});
//글 목록
router.route('/list{/*page}')
.get(async (req,res)=>{

    if (!req.session.userid) {
        return res.redirect('/users/login');
    }
    let page = Number(req.params.page || 0); // 페이지 받기
let q = req.query.q || ''; // 검색어 가져오기
let sort = req.query.sort || 'latest'; // 정렬 기준 가져오기

// 변수 설정
let totalCount = 0;
let pageCount = 5;
let totalPage = 0;
let offset = 0;
    // db 연결
    let dbConn = require('../db/dbConnect');
    try{
      // 전체 글의 수 조회
let sql = 'select count(*) as cnt from board where title like ?';
let [results] = await dbConn.query(sql, [`%${q}%`]);

totalCount = results[0].cnt;
totalPage = Math.ceil(totalCount / pageCount);

if (page < 0) page = 0;
if (page >= totalPage && totalPage > 0) page = totalPage - 1;

offset = page * pageCount;
    } catch(err) {
        console.error('전체 글 수 조회 오류:', err);
        return res.status(400).send('전체 글 수 조회 오류');
    }
    //페이지 글 목록 조회
    try{
// 정렬 기준 설정
let orderBy = 'idx desc';

if (sort === 'hit') {
    orderBy = 'hit desc';
} else if (sort === 'oldest') {
    orderBy = 'idx asc';
}

// 검색 결과 조회
let sql = `select idx, userid, reg_date, title, hit
           from board
           where title like ?
           order by ${orderBy}
           limit ${offset}, ${pageCount}`;

let [rows] = await dbConn.query(sql, [`%${q}%`]);
  return res.render('list', {
    rows: rows,
    page: page,
    totalPage: totalPage,
    success: req.query.success,
    sort: sort,
    q: q
});
    } catch(err) {
        console.error(`${page} 페이지 글 목록 조회 오류:`, err);
        return res.status(400).send('게시판 목록 조회 오류');
    }
    });
   

//글 보기 페이지
router.route('/view/:idx')
.get(async (req, res) => {

    if (!req.session.userid) {
        return res.redirect('/users/login');
    }

    // 글 번호 가져오기
    let idx = req.params.idx;

    // 페이지 번호 가져오기
    let page = req.query.page || 0;

    let dbConn = require('../db/dbConnect');

    function nl2br(str) {
        if (typeof str !== 'string') return str;
        return str.replace(/\n/g, '<br>');
    }

    try {
        // 게시글 조회
        let sql = `select * from board where idx = ?`;
        let [rows] = await dbConn.query(sql, [idx]);

        if (rows.length == 0) {
            return res.status(400).send('글이 존재하지 않습니다.');
        }

        // 작성자 본인이 아닌 경우에만 조회수 증가
        if (rows[0].userid !== req.session.userid) {
            let updateSql = `update board set hit = hit + 1 where idx = ?`;
            await dbConn.query(updateSql, [idx]);

            rows[0].hit += 1;
        }

        // 줄바꿈 처리
        rows[0].content = nl2br(rows[0].content);

        return res.render('view', { row: rows[0], page: page });

    } catch(err) {
        console.error(`${idx} 글 번호 조회 오류:`, err);
        return res.status(400).send('글 조회 오류');
    }
});

   
    //글수정
    router.route('/edit/:idx')
    .get(async (req, res) => {

        // 로그인 여부 확인
        if (!req.session.userid) {
            return res.redirect('/users/login');
        }

        let idx = req.params.idx;
        let dbConn = require('../db/dbConnect');

        try {
            let sql = `select * from board where idx = ?`;
            let [rows] = await dbConn.query(sql, [idx]);

            if (rows.length == 0) {
                return res.status(400).send('글이 존재하지 않습니다.');
            }

            // 작성자 확인
          if (rows[0].userid !== req.session.userid) {
         return res.status(403).send(`
            <script>
            alert('수정 권한이 없습니다.');
            location.href = '/board/view/${idx}';
            </script>
          `);
            }

            return res.render('edit', { row: rows[0] });

        } catch(err) {
            console.error(`${idx} 글 번호 조회 오류:`, err);
            return res.status(400).send('글 수정 오류');
        }
    })
    .post(async (req, res) => {

        // 로그인 여부 확인
        if (!req.session.userid) {
            return res.redirect('/users/login');
        }

        let idx = req.params.idx;
        const { title, content } = req.body;

        if (!title || !content) {
            return res.status(400).send('필수값이 입력되지 않았습니다.');
        }

        let dbConn = require('../db/dbConnect');

        try {
            // 작성자 본인의 게시글인지 확인
            let checkSql = `select * from board where idx = ?`;
            let [rows] = await dbConn.query(checkSql, [idx]);

            if (rows.length == 0) {
                return res.status(400).send('글이 존재하지 않습니다.');
            }
            if (rows[0].userid !== req.session.userid) {
             return res.status(403).send(`
        <script>
            alert('수정 권한이 없습니다.');
            location.href = '/board/view/${idx}';
        </script>
    `);
}

            // 글 수정
            let sql = `update board set title = ?, content = ? where idx = ?`;
            await dbConn.query(sql, [title, content, idx]);

           return res.redirect('/board/list?success=edit');

        } catch(err) {
            console.error('업데이트 쿼리 실행 오류:', err);
            return res.status(400).send('글 수정 오류');
        }
    });

   
    //글 삭제
    router.route('/del/:idx')
    .get(async (req, res) => {

        // 로그인 여부 확인
        if (!req.session.userid) {
            return res.redirect('/users/login');
        }

        let idx = req.params.idx;
        let dbConn = require('../db/dbConnect');

        try {
            // 게시글 조회
            let sql = `select * from board where idx = ?`;
            let [rows] = await dbConn.query(sql, [idx]);

            if (rows.length == 0) {
                return res.status(400).send('글이 존재하지 않습니다.');
            }

            // 작성자 확인
           if (rows[0].userid !== req.session.userid) {
             return res.status(403).send(`
            <script>
            alert('삭제 권한이 없습니다.');
           history.back();
            </script>
            `);
            }
            return res.render('del');

        } catch(err) {
            console.error('글 삭제 조회 오류:', err);
            return res.status(400).send('글 삭제 오류');
        }
    })
    .post(async (req, res) => {

        // 로그인 여부 확인
        if (!req.session.userid) {
            return res.redirect('/users/login');
        }

        let idx = req.params.idx;
        let dbConn = require('../db/dbConnect');

        try {
            // 작성자 확인
            let checkSql = `select * from board where idx = ?`;
            let [rows] = await dbConn.query(checkSql, [idx]);

            if (rows.length == 0) {
                return res.status(400).send('글이 존재하지 않습니다.');
            }

            if (rows[0].userid !== req.session.userid) {
            return res.status(403).send(`
            <script>
            alert('삭제 권한이 없습니다.');
            location.href = '/board/list';
            </script>
            `);
            }

            // 글 삭제
            let sql = `delete from board where idx = ?`;
            await dbConn.query(sql, [idx]);

           return res.redirect('/board/list?success=delete');

        } catch(err) {
            console.error('글 삭제 쿼리 실행 오류:', err);
            return res.status(400).send('글 삭제 오류');
        }
    });


module.exports = router;