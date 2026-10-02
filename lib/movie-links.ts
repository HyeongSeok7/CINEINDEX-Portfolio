export function kobisCodeFromId(id:string):string|null {
  return /^kobis-(\d{8})$/.exec(id)?.[1]??null;
}

export function movieHref(id:string):string {
  const code=kobisCodeFromId(id);
  return code?`/box-office/movie/${code}`:`/movie/${encodeURIComponent(id)}`;
}
