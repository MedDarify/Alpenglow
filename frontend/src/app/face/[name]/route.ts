import { createAvatar } from "@dicebear/core";
import * as micah from "@dicebear/micah";
import { seedOf } from "@/lib/face";

/** A drawn face for a name, so nobody needs a photo. The same name always gets the same face. */
export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const svg = createAvatar(micah, {
    seed: seedOf((await params).name),
    mouth: ["smile", "laughing", "smirk"],
    hair: ["fonze", "full", "pixie", "dannyPhantom"],
    baseColor: ["f9c9b6", "e0a88a", "ac6651", "77311d"],
    hairColor: ["000000", "77311d", "ac6651", "f4d150"],
    shirtColor: ["0e4b45", "f0715a", "4e8fb0", "ffffff", "f6dfb4"],
    facialHairProbability: 0,
    glassesProbability: 22,
    earringsProbability: 18,
  }).toString();
  return new Response(svg, { headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=604800" } });
}
