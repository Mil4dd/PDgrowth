import { readPortalImage, savePortalImage } from "@/lib/portal-image";

export function GET(request: Request) {
  return readPortalImage(request, "login-image");
}

export function PUT(request: Request) {
  return savePortalImage(request, "login-image");
}
