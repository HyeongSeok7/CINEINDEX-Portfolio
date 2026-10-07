export function ReviewBody({
  body,
  spoiler,
}: {
  body: string;
  spoiler: boolean;
}) {
  if (!body) return <p className="muted-text">평점만 남겼습니다.</p>;
  return spoiler ? (
    <details className="spoiler-review">
      <summary>스포일러 포함 · 내용 보기</summary>
      <p>{body}</p>
    </details>
  ) : (
    <p>{body}</p>
  );
}
