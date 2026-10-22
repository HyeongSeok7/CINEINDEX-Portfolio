import { rankingGenres } from "./ranking-genres";

export type Movie = {
  id: string;
  title: string;
  originalTitle: string;
  year: number;
  country: string;
  genres: string[];
  kind: "극영화" | "애니메이션";
  age: string | null;
  overview: string;
  image: string | null;
  source: "demo" | "tmdb" | "kobis";
  externalRating?: number | null;
  externalVotes?: number | null;
  externalPopularity?: number | null;
  runtimeMinutes?: number | null;
};

export const demoMovies: Movie[] = [
  { id:"parasite-2019",title:"기생충",originalTitle:"Parasite",year:2019,country:"한국",genres:["드라마","스릴러"],kind:"극영화",age:null,overview:"한 가족이 부유한 가정과 얽히며 예기치 못한 사건을 마주하는 이야기.",image:null,source:"demo" },
  { id:"perfect-days-2023",title:"퍼펙트 데이즈",originalTitle:"Perfect Days",year:2023,country:"일본",genres:["드라마"],kind:"극영화",age:null,overview:"도쿄에서 반복되는 일상을 살아가는 한 남자의 조용한 순간들.",image:null,source:"demo" },
  { id:"past-lives-2023",title:"패스트 라이브즈",originalTitle:"Past Lives",year:2023,country:"미국",genres:["드라마","로맨스"],kind:"극영화",age:null,overview:"오랜 시간이 지난 뒤 다시 만난 두 사람이 삶의 선택을 돌아본다.",image:null,source:"demo" },
  { id:"dune-part-two-2024",title:"듄: 파트 2",originalTitle:"Dune: Part Two",year:2024,country:"미국",genres:["SF","모험"],kind:"극영화",age:null,overview:"폴 아트레이데스가 아라키스의 프레멘과 함께 자신의 운명에 다가간다.",image:null,source:"demo" },
  { id:"decision-to-leave-2022",title:"헤어질 결심",originalTitle:"Decision to Leave",year:2022,country:"한국",genres:["로맨스","스릴러"],kind:"극영화",age:null,overview:"사망 사건을 수사하는 형사가 용의자와 가까워지면서 벌어지는 이야기.",image:null,source:"demo" },
  { id:"oppenheimer-2023",title:"오펜하이머",originalTitle:"Oppenheimer",year:2023,country:"미국",genres:["드라마","역사"],kind:"극영화",age:null,overview:"핵무기 개발을 이끈 과학자 J. 로버트 오펜하이머의 삶을 그린 작품.",image:null,source:"demo" },
  { id:"drive-my-car-2021",title:"드라이브 마이 카",originalTitle:"Drive My Car",year:2021,country:"일본",genres:["드라마"],kind:"극영화",age:null,overview:"연극 연출가와 운전사가 차 안에서 서로의 상실과 마주한다.",image:null,source:"demo" },
  { id:"boy-and-heron-2023",title:"그대들은 어떻게 살 것인가",originalTitle:"The Boy and the Heron",year:2023,country:"일본",genres:["애니메이션","판타지"],kind:"애니메이션",age:null,overview:"소년이 신비로운 세계를 여행하며 상실과 삶의 의미를 만난다.",image:null,source:"demo" },
  { id:"anatomy-of-a-fall-2023",title:"추락의 해부",originalTitle:"Anatomy of a Fall",year:2023,country:"프랑스",genres:["드라마","스릴러"],kind:"극영화",age:null,overview:"남편의 죽음을 둘러싼 재판에서 가족의 관계가 해부된다.",image:null,source:"demo" },
  { id:"everything-everywhere-2022",title:"에브리씽 에브리웨어 올 앳 원스",originalTitle:"Everything Everywhere All at Once",year:2022,country:"미국",genres:["SF","코미디"],kind:"극영화",age:null,overview:"한 여성이 여러 가능성의 세계를 오가며 가족과 자신을 다시 본다.",image:null,source:"demo" },
  { id:"the-handmaiden-2016",title:"아가씨",originalTitle:"The Handmaiden",year:2016,country:"한국",genres:["드라마","스릴러"],kind:"극영화",age:null,overview:"1930년대 조선, 서로 다른 의도를 품은 인물들의 관계가 뒤집힌다.",image:null,source:"demo" },
  { id:"little-forest-2018",title:"리틀 포레스트",originalTitle:"Little Forest",year:2018,country:"한국",genres:["드라마"],kind:"극영화",age:null,overview:"도시를 떠나 고향으로 돌아온 여성이 사계절을 보내며 자신을 돌아본다.",image:null,source:"demo" },
];

// Search and ranking use the same supported TMDB movie-genre vocabulary.
export const genres: string[] = rankingGenres.map(genre=>genre.name);
export const countries = ["한국","미국","일본","프랑스","영국","캐나다","독일","중국","인도"];
export const ages = ["전체 관람가","12세 이상","15세 이상","19세 이상"];

export function demoMovie(id:string){ return demoMovies.find(movie=>movie.id===id) ?? null; }
export function filterMovies(movies:Movie[], filters:{q?:string;genre?:string;country?:string;kind?:string;age?:string}){
  const q=(filters.q??"").trim().toLocaleLowerCase("ko");
  return movies.filter(m=>(!q || (m.title+" "+m.originalTitle).toLocaleLowerCase("ko").includes(q))
    && (!filters.genre || m.genres.includes(filters.genre))
    && (!filters.country || m.country===filters.country)
    && (!filters.kind || m.kind===filters.kind)
    && (!filters.age || m.age===filters.age));
}
