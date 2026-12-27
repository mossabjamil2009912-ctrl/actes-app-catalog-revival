import { useState } from "react";
import { CompactPager } from "./CompactPager";

export function PagedText({ text }: { text: string }) {
  const [page, setPage] = useState(0);
  const count = Math.max(1, Math.ceil(text.length / 120));
  const current = Math.min(page, count - 1);
  return (
    <div className="paged-text">
      <p>{text.slice(current * 120, (current + 1) * 120)}</p>
      {count > 1 && <CompactPager page={current} count={count} onChange={setPage} />}
    </div>
  );
}