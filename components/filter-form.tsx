"use client";

import Link from "next/link";
import { Search, SlidersHorizontal } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ages, countries, genres } from "@/lib/catalog";
import type { WatchService } from "@/lib/tonight";
import { accessOptions, hasViewingFilters, releasePeriods, runtimeOptions, type ViewingFilters } from "@/lib/viewing-filters";
import styles from "@/app/search/search.module.css";

type FilterValues = { q?: string; genre?: string; country?: string; kind?: string; age?: string } & ViewingFilters;
type FilterOption = string | { value: string; label: string };

function FilterSelect({
  name,
  label,
  value,
  items,
  disabled = false,
  allLabel,
}: {
  name: string;
  label: string;
  value?: string;
  items: FilterOption[];
  disabled?: boolean;
  allLabel?: string;
}) {
  const id = `search-filter-${name}`;

  return (
    <div className="filter-field">
      <label htmlFor={id}>{label}</label>
      <Select key={`${name}:${value ?? "all"}`} name={name} defaultValue={value || "all"} disabled={disabled}>
        <SelectTrigger id={id} aria-label={label} className="filter-select">
          <SelectValue placeholder={allLabel ?? `전체 ${label}`} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{allLabel ?? `전체 ${label}`}</SelectItem>
          {items.map((item) => {
            const option = typeof item === "string" ? { value: item, label: item } : item;
            return <SelectItem value={option.value} key={option.value}>{option.label}</SelectItem>;
          })}
        </SelectContent>
      </Select>
    </div>
  );
}

export function FilterForm({ values, demoMode, services, providersUnavailable, expanded = false }: {
  values: FilterValues; demoMode: boolean; services: WatchService[]; providersUnavailable: boolean; expanded?: boolean;
}) {
  const hasAdvancedFilters = Boolean(values.genre || values.country || values.kind || values.age || hasViewingFilters(values));
  const hasFilters = Boolean(values.q || hasAdvancedFilters);
  const providerItems = services.map(service => ({ value: service.id, label: service.name }));
  if (values.provider && !providerItems.some(item => item.value === values.provider)) {
    providerItems.push({ value: values.provider, label: "선택한 시청처 (확인 필요)" });
  }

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

      <details key={`${expanded}:${hasAdvancedFilters}`} className={styles.advanced} open={expanded || hasAdvancedFilters || undefined}>
        <summary><SlidersHorizontal size={18} aria-hidden="true" /> 세부 조건 <span>시청처 · 상영시간 · 장르 · 개봉 시기 등</span></summary>
        <p className={styles.advancedIntro}>제목 없이 조건만 골라도 좋아요. 원하는 항목만 선택해 주세요.</p>
        <div className={styles.groupLabel}>어디서, 어떻게 볼까요?</div>
        <div className={`filter-fields ${styles.advancedFields}`}>
          {providersUnavailable && values.provider ? <input type="hidden" name="provider" value={values.provider} /> : null}
          <FilterSelect name="provider" label="시청처" value={values.provider} items={providerItems} disabled={providersUnavailable} />
          <FilterSelect name="access" label="이용 방식" value={values.access} items={accessOptions} />
          <FilterSelect name="maxRuntime" label="상영시간" value={values.maxRuntime} items={runtimeOptions} allLabel="시간 제한 없음" />
          <FilterSelect name="period" label="개봉 시기" value={values.period} items={releasePeriods} allLabel="전체 연도" />
        </div>
        {providersUnavailable ? <p className={styles.filterNote} role="status">시청처 목록을 잠시 불러올 수 없습니다. 다른 조건으로 검색하거나 잠시 후 다시 시도해 주세요.</p> : null}
        <div className={styles.groupLabel}>어떤 영화를 찾으세요?</div>
        <div className={`filter-fields ${styles.advancedFields}`}>
          <FilterSelect name="genre" label="장르" value={values.genre} items={genres} />
          <FilterSelect name="country" label="제작 국가" value={values.country} items={countries} allLabel="전체 국가" />
          <FilterSelect name="kind" label="애니메이션 여부" value={values.kind} items={[
            { value: "극영화", label: "애니메이션 제외" },
            { value: "애니메이션", label: "애니메이션만" },
          ]} allLabel="전체 영화" />
          <FilterSelect name="age" label="관람등급" value={values.age} items={ages} disabled={demoMode} />
        </div>
        {demoMode ? <p className={styles.filterNote}>시연 목록에는 관람등급 정보가 없어 등급 선택을 사용할 수 없습니다.</p> : null}
        <div className={styles.advancedActions}>
          <p className={styles.filterNote}>시청처는 한국 기준입니다. 구독에 포함된 영화를 찾으려면 이용 방식에서 ‘구독’도 선택해 주세요.</p>
          <button type="submit" className="solid-button">조건 적용하기</button>
        </div>
      </details>

      {hasFilters ? <Link href="/search" className={styles.clearLink}>모든 검색 조건 지우기</Link> : null}
    </form>
  );
}
