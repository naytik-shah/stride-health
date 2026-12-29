export default function Loading() {
  return (
    <div role="status">
      <p className="wide-title px-5 pt-4 pb-6 text-head text-iron-soft">Loading</p>
      <div className="mx-edge space-y-gap">
        <div className="h-76 rounded-corner-big bg-lift-wash" />
        <div className="grid grid-cols-2 gap-gap"><div className="h-26 rounded-corner-big bg-lift-wash" /><div className="h-26 rounded-corner-big bg-lift-wash" /></div>
        <div className="h-40 rounded-corner-big bg-lift-wash" />
      </div>
    </div>
  );
}
