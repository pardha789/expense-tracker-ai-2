"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div role="alert" className="card px-6 py-16 text-center">
      <h1 className="text-xl font-semibold">This page didn’t load</h1>
      <p className="mt-2 text-sm text-muted">Your saved expenses haven’t been changed.</p>
      <button type="button" className="btn-primary mt-6" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
