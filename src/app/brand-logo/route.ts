import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

const logoPath = path.join(process.cwd(), "src", "Emerald logo with three-turn gold helix.png");

export async function GET() {
  const logo = await readFile(logoPath);
  return new NextResponse(logo, {
    headers: { "Cache-Control": "public, max-age=86400, immutable", "Content-Type": "image/png" },
  });
}
