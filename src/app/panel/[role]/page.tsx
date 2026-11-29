import { redirect } from "next/navigation";
import { getCurrentUser, rolePath } from "@/lib/auth";

export default async function PanelPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  redirect(rolePath(user.role));
}
