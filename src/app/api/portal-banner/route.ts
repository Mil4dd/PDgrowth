import { readPortalImage, savePortalImage } from "@/lib/portal-image";

export function GET(request: Request) {
  return readPortalImage(request, "shared-banner");
}

export function PUT(request: Request) {
  return savePortalImage(request, "shared-banner");
}
