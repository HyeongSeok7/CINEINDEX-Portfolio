"use client";

import { useRef, useState } from "react";
import { CalendarDays } from "lucide-react";

type Props={selectedDate:string;latestDate:string};
const asInputDate=(date:string)=>`${date.slice(0,4)}-${date.slice(4,6)}-${date.slice(6,8)}`;

export function BoxOfficeDateFilter({selectedDate,latestDate}:Props){
  const inputRef=useRef<HTMLInputElement>(null);
  const [date,setDate]=useState(asInputDate(selectedDate));
  const [loading,setLoading]=useState(false);
  const maxDate=asInputDate(latestDate);

  function openCalendar(){
    const input=inputRef.current;
    if(!input)return;
    try{input.showPicker();}catch{input.focus();}
  }

  return <form action="/box-office" className="date-filter" onSubmit={()=>setLoading(true)}>
    <div className="date-filter-field">
      <label htmlFor="box-date">집계 날짜</label>
      <input ref={inputRef} id="box-date" type="date" name="date" value={date} onChange={event=>setDate(event.target.value)} max={maxDate} required/>
    </div>
    <button className="outline-button date-picker-button" type="button" onClick={openCalendar} aria-label="달력에서 날짜 선택"><CalendarDays size={17}/> 날짜 선택</button>
    <button className="solid-button" type="submit" disabled={loading}>{loading?"조회 중…":"조회"}</button>
    <p className="date-filter-hint">어제까지 조회할 수 있습니다.</p>
  </form>;
}
