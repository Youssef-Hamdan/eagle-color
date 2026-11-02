import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[50vh] max-w-xl flex-col items-center justify-center px-4 text-center">
      <p className="text-sm tracking-wide text-cyan uppercase">404</p>
      <h1 className="mt-2 text-3xl font-semibold">Page introuvable</h1>
      <p className="mt-2 text-sm text-muted">Cette page n'existe pas.</p>
      <Link
        href="/fr"
        className="mt-6 inline-flex h-11 items-center rounded-full bg-cyan px-5 text-sm font-medium text-white"
      >
        Eagle Color
      </Link>
    </div>
  );
}
