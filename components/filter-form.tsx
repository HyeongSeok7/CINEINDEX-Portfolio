"use client";

import Link from "next/link";
import { Search, SlidersHorizontal } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ages, countries, genres } from "@/lib/catalog";
import styles from "@/app/search/search.module.css";

type FilterValues = { q?: string; genre?: string; country?: string; kind?: string; age?: string };
type FilterOption = string | { value: string; label: string };

function FilterSelect({
  name,
  label,
  value,
  items,
  disabled = false,
}: {
  name: string;
  label: string;
  value?: string;
  items: FilterOption[];
  disabled?: boolean;
}) {
  const id = `search-filter-${name}`;

  return (
    <div className="filter-field">
      <label htmlFor={id}>{label}</label>
      <Select key={`${name}:${value ?? "all"}`} name={name} defaultValue={value || "all"} disabled={disabled}>
        <SelectTrigger id={id} aria-label={label} className="filter-select">
          <SelectValue placeholder={`전체 ${label}`} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">전체 {label}</SelectItem>
          {items.map((item) => {
            const option = typeof item === "string" ? { value: item, label: item } : item;
            return <SelectItem value={option.value} key={option.value}>{option.label}</SelectItem>;
          })}
        </SelectContent>
      </Select>
    </div>
  );
}

export function FilterForm({ values, demoMode }: { values: FilterValues; demoMode: boolean }) {
  const hasFilters = Boolean(values.q || values.genre || values.country || values.kind || values.age);
  const hasAdvancedFilters = Boolean(values.genre || values.country || values.kind || values.age);

  return (
    <form action="/search" className={`filter-form ${styles.form}`} role="search" aria-label="영화 검색">
      <label htmlFor="movie-title-search" className={styles.searchLabel}>영화 제목</label>
      <div className={styles.searchRow}>
        <div className={`filter-search ${styles.searchInput}`}>
          <Search size={19} aria-hidden="true" />
          <Input
            key={values.q ?? ""}
            id="movie-title-search"
            name="q"
            type="search"
            defaultValue={values.q}
            placeholder="제목이나 원제를 입력하세요"
            maxLength={100}
          />
        </div>
        <button type="submit" className="solid-button">영화 찾기</button>
      </div>

      <details className={styles.advanced} open={hasAdvancedFilters || undefined}>
        <summary><SlidersHorizontal size={17} aria-hidden="true" /> 세부 조건 <span>장르 · 국가 · 종류 · 관람등급</span></summary>
        <div className={`filter-fields ${styles.advancedFields}`}>
          <FilterSelect name="genre" label="장르" value={values.genre} items={genres} />
          <FilterSelect name="country" label="제작 국가" value={values.country} items={countries} />
          <FilterSelect name="kind" label="애니메이션 여부" value={values.kind} items={[
            { value: "극영화", label: "애니메이션 제외" },
            { value: "애니메이션", label: "애니메이션만" },
          ]} />
          <FilterSelect name="age" label="관람등급" value={values.age} items={ages} disabled={demoMode} />
        </div>
        {demoMode ? <p className={styles.filterNote}>시연 목록에는 관람등급 정보가 없어 등급 선택을 사용할 수 없습니다.</p> : null}
      </details>

      {hasFilters ? <Link href="/search" className={styles.clearLink}>모든 검색 조건 지우기</Link> : null}
    </form>
  );
}
