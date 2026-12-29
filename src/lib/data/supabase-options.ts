// Supabase's package also has "live updates", which this app does not use. On Node 20 it stops the whole app
// because that part is missing there. This empty stand-in lets everything else work on Node 20 and newer.
class NoLiveUpdates {
  constructor() {
    throw new Error("Live updates are not used in this app");
  }
}
export const noLiveUpdates = { transport: NoLiveUpdates as unknown as typeof WebSocket };
