export function pageMeta(title: string) {
  return {
    meta: [
      { title: `${title} | ACTES Social Media` },
      { name: "description", content: "مساحة أكتس لإدارة المحتوى والحسابات الاجتماعية." },
      { property: "og:title", content: `${title} | ACTES Social Media` },
      { property: "og:description", content: "محتوى واحد. حضور أقوى." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  };
}
