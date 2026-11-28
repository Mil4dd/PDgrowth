import type { Prisma, User } from "../../generated/prisma/client";

export function conversationCase(caseId: string | undefined, user: Pick<User, "id" | "role" | "status">): Prisma.PatientCaseWhereInput {
  if (user.status !== "ACTIVE") return { OR: [] };
  const member = { id: user.id, role: user.role, status: "ACTIVE", deletedAt: null } as const;
  switch (user.role) {
    case "GUARDIAN":
      return { id: caseId, child: { guardians: { some: { guardian: { user: member } } } } };
    case "DOCTOR":
      return { id: caseId, doctors: { some: { doctor: member, status: "ACTIVE" } } };
    case "SUPPORT":
      return { id: caseId, supporters: { some: { support: member, status: "ACTIVE" } } };
    default:
      return { OR: [] };
  }
}
