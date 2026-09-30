"use client";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select,SelectContent,SelectItem,SelectTrigger,SelectValue } from "@/components/ui/select";
import { genres,countries,ages } from "@/lib/catalog";

function FilterSelect({name,label,value,items}:{name:string;label:string;value?:string;items:string[]}){
  return <div className="filter-field"><label>{label}</label><Select name={name} defaultValue={value||"all"}><SelectTrigger aria-label={label} className="filter-select"><SelectValue placeholder={"전체 "+label}/></SelectTrigger><SelectContent><SelectItem value="all">전체</SelectItem>{items.map(item=><SelectItem value={item} key={item}>{item}</SelectItem>)}</SelectContent></Select></div>;
}
export function FilterForm({values}:{values:{q?:string;genre?:string;country?:string;kind?:string;age?:string}}){
  return <form action="/search" className="filter-form">
    <div className="filter-search"><Search size={19}/><Input name="q" defaultValue={values.q} placeholder="제목 또는 원제로 검색" aria-label="영화 제목 검색"/></div>
    <div className="filter-fields">
      <FilterSelect name="genre" label="장르" value={values.genre} items={genres}/>
      <FilterSelect name="country" label="국가" value={values.country} items={countries}/>
      <FilterSelect name="kind" label="종류" value={values.kind} items={["극영화","애니메이션"]}/>
      <FilterSelect name="age" label="관람등급" value={values.age} items={ages}/>
      <button type="submit" className="solid-button">결과 보기</button>
    </div>
  </form>;
}
