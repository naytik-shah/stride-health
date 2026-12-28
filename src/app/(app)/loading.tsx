export default function Loading() {
  return (
    <div role="status" className="space-y-2">
      <div className="flex min-h-16 items-center bg-mat px-edge text-title font-bold text-iron-soft">Loading</div>
      <div className="h-44 animate-pulse bg-mat" />
      <div className="h-28 animate-pulse bg-mat" />
      <div className="h-28 animate-pulse bg-mat" />
    </div>
  );
}
