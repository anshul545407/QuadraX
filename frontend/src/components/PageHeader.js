import React from "react";

export default function PageHeader({ eyebrow, title, children, testId }) {
  return (
    <div className="mb-10 max-w-3xl animate-rise" data-testid={testId}>
      <div className="eyebrow">{eyebrow}</div>
      <h1 className="h-display mt-3 text-3xl sm:text-4xl lg:text-5xl">{title}</h1>
      {children && <p className="mt-4 text-base leading-relaxed text-slate-400">{children}</p>}
    </div>
  );
}
