import test from "node:test";
import assert from "node:assert/strict";
import { bayesianScore, rankExternalMovies, rankMovies } from "../lib/ranking.ts";

test("a single perfect rating does not outrank a well supported high rating",()=>{
  assert.ok(bayesianScore(5,1)<bayesianScore(4.5,20));
  assert.equal(bayesianScore(3.5,0),3.5);
  assert.throws(()=>bayesianScore(Number.NaN,2),/INVALID_RATING_INPUT/);
});

test("personal ranking reflects saved genres without changing public rating data",()=>{
  const base={originalTitle:"",year:2023,country:"한국",kind:"극영화",age:null,overview:"",image:null,source:"demo"};
  const liked={...base,id:"liked",title:"좋아한 영화",genres:["드라마"]};
  const similar={...base,id:"similar",title:"비슷한 영화",genres:["드라마"]};
  const other={...base,id:"other",title:"다른 영화",genres:["SF"]};
  const result=rankMovies([liked,similar,other],new Map(),["liked"]);
  assert.equal(result.find(item=>item.movie.id==="similar").reason,"드라마 선호 반영");
  assert.ok(result.find(item=>item.movie.id==="similar").personalScore>result.find(item=>item.movie.id==="other").personalScore);
  assert.equal(result.find(item=>item.movie.id==="similar").stats,null);
});

test("external ranking rewards reliable vote counts and excludes unrated movies",()=>{
  const base={originalTitle:"",year:2026,country:"국가 미확인",genres:["드라마"],kind:"극영화",age:null,overview:"",image:null,source:"tmdb"};
  const movies=[
    {...base,id:"one-vote",title:"한 표",externalRating:10,externalVotes:1},
    {...base,id:"many-votes",title:"많은 표",externalRating:8,externalVotes:2000},
    {...base,id:"not-rated",title:"미평가",externalRating:0,externalVotes:0},
  ];
  const ranked=rankExternalMovies(movies);
  assert.deepEqual(ranked.map(item=>item.movie.id),["many-votes"]);
  assert.ok(ranked[0].score>6.5&&ranked[0].score<8);
});

test("multi-year candidates compete by rating evidence without a release-year bonus",()=>{
  const base={originalTitle:"",country:"국가 미확인",genres:["드라마"],kind:"극영화",age:null,overview:"",image:null,source:"tmdb"};
  const older={...base,id:"tmdb-1",title:"오래된 영화",year:1972,externalRating:8.9,externalVotes:20000};
  const middle={...base,id:"tmdb-2",title:"중간 영화",year:2003,externalRating:8.6,externalVotes:20000};
  const recent={...base,id:"tmdb-3",title:"최근 영화",year:2026,externalRating:8.3,externalVotes:20000};
  const ranked=rankExternalMovies([older,middle,recent,{...older}],10);
  assert.deepEqual(ranked.map(item=>item.movie.id),["tmdb-1","tmdb-2","tmdb-3"]);
});

test("the expanded movie ranking returns 100 distinct places across release years",()=>{
  const base={originalTitle:"",country:"국가 미확인",genres:["드라마"],kind:"극영화",age:null,overview:"",image:null,source:"tmdb"};
  const candidates=Array.from({length:120},(_,index)=>({
    ...base,id:`tmdb-${index}`,title:`영화 ${index}`,year:index%2?1970:2025,
    externalRating:9.5-index*.01,externalVotes:10000,
  }));
  const ranked=rankExternalMovies([...candidates,candidates[0]],100);
  assert.equal(ranked.length,100);
  assert.equal(new Set(ranked.map(item=>item.movie.id)).size,100);
  assert.equal(ranked[0].movie.id,"tmdb-0");
  assert.equal(ranked[99].movie.id,"tmdb-99");
  assert.deepEqual(new Set(ranked.map(item=>item.movie.year)),new Set([1970,2025]));
  const preview=rankExternalMovies([...candidates,candidates[0]],10);
  assert.deepEqual(preview.map(item=>item.movie.id),ranked.slice(0,10).map(item=>item.movie.id));
});

test("personal ranking can use reliable TMDB ratings when community ratings are absent",()=>{
  const base={originalTitle:"",year:2026,country:"한국",genres:["드라마"],kind:"극영화",age:null,overview:"",image:null,source:"tmdb"};
  const movies=[
    {...base,id:"low",title:"낮은 점수",externalRating:5,externalVotes:1000},
    {...base,id:"high",title:"높은 점수",externalRating:9,externalVotes:1000},
  ];
  const ranked=rankMovies(movies,new Map(),[],[],true);
  assert.equal(ranked[0].movie.id,"high");
  assert.equal(ranked[0].reason,"TMDB 평점 반영");
});
