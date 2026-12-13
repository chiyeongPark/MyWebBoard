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
        return res.render('write_res', { error: false});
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
     let page = req.params.page || 0; // 페이지 받기
     // 변수 설정
     let totalCount = 0; //전체 글의 수
     let pageCount = 5; //페이지 당 글의 수
     let totalPage = 0; // 전체 페이지 수
     let offset = 0;   //페이지의 시작 글 위치
    // db 연결
    let dbConn = require('../db/dbConnect');
    try{
        //전체 글의 수 조회
        let sql = 'select count(*) as cnt from board';
        let [results] = await dbConn.query(sql);
        totalCount = results[0].cnt;
        totalPage = Math.ceil(totalCount/pageCount)
        if( page < 0 ) page = 0;
        if( page >= totalPage ) page = totalPage-1;
        offset = page * pageCount;
    } catch(err) {
        console.error('전체 글 수 조회 오류:', err);
        return res.status(400).send('전체 글 수 조회 오류');
    }
    //페이지 글 목록 조회
    try{
        let sql = `select idx, userid, reg_date, title, hit from board order by idx desc limit ${offset}, ${pageCount}`;
        let [rows] = await dbConn.query(sql);
        return res.render('list', {rows: rows, page: page, totalPage: totalPage});
    }
    catch(err) {
        console.error(`${page} 페이지 글 목록 조회 오류:`, err);
        return res.status(400).send('게시판 목록 조회 오류');
    }
    });
   
//글 보기 페이지
router.route('/view/:idx')
.get(async (req, res) =>{

    if (!req.session.userid) {
        return res.redirect('/users/login');
    }
    let idx = req.params.idx;

    //db 연결
    let dbConn = require('../db/dbConnect');

    function nl2br(str){
        if( typeof str !== 'string' ) return str;
        return str.replace(/\n/g, '<br>');
    }
    
    try{
        //조회수 증가
        let updateSql = `update board set hit = hit + 1 where idx = ?`;
        await dbConn.query(updateSql, [idx]);

        //게시글 조회
        let sql = `select * from board where idx = ?`;
        let [rows] = await dbConn.query(sql, [idx]);

        if(rows.length == 0) {
            return res.status(400).send('글이 존재하지 않습니다.');
        }

        //줄바꿈 처리
        rows[0].content = nl2br(rows[0].content);

        return res.render('view', { row: rows[0] });

    }catch(err) {
        console.error(`${idx} 글 번호 조회 오류:`, err);
        return res.status(400).send('글 조회 오류');
    }
});

    //글수정
    router.route('/edit/:idx')
    .get(async (req, res)=>{
     let idx = req.params.idx;
        //db 연결
        let dbConn = require('../db/dbConnect');
        
        try{
            let sql = `select * from board where idx = ${idx}`;
            let [rows] = await dbConn.query(sql);
            if(rows.length == 0) return res.status(400).send('글이 존재하지 않습니다.');
            return res.render('edit', { row: rows[0] });
        }catch(err) {
            console.error(`${idx} 글 번호 조회 오류:`, err);
            return res.status(400).send('글 수정 오류');
        }
    })
    .post(async (req, res)=>{
        let idx = req.params.idx;

        //글 번호 파라매터
    const { title, content} = req.body;
    if (!title || !content){
            return res.status(400).send('필수값이 입력되지 않았습니다.');
    }
    // mysql 연결 불러오기
    let dbConn = require('../db/dbConnect');
    // 글 수정
    try{
        let sql = `update board set title= '${title}', content= '${content}'where idx = ${idx}`;
        let [results] = await dbConn.query(sql);
        return res.render('edit_res', { error: false});
    } catch(err) {
        console.error('업데이트 쿼리 실행 오류:', err);
        return res.render('edit_res', { error: true});
    }

    });
    //글 삭제
    router.route('/del/:idx')
    .get(async (req, res)=>{
        let idx = req.params.idx;
        return res.render('del');
    })
    .post(async (req, res)=>{
          let idx = req.params.idx;
          
    // mysql 연결 불러오기
    let dbConn = require('../db/dbConnect');
    // 글 삭제
    try{
        let sql = `delete from board where idx = ${idx}`;
        let [results] = await dbConn.query(sql);
        return res.render('del_res', { error: false});
    } catch(err) {
        console.error('업데이트 쿼리 실행 오류:', err);
        return res.render('del_res', { error: true});
    }
    });

module.exports = router;