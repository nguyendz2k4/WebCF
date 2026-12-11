import Link from 'next/link';

export default function BreadcrumbTrail({ current }: { current: string }) {
  return <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2 text-sm text-[var(--espresso-mid)]">
    <Link href="/" className="underline underline-offset-4">Trang Chủ</Link>
    <span aria-hidden="true">/</span><span aria-current="page">{current}</span>
  </nav>;
}
