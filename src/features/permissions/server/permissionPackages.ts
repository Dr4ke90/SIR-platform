import { audit } from "@/features/audit/server/audit";
import "server-only";
import type { PermissionPackageRecord } from "./models/permissionPackage.model";
import * as repo from "./repositories/permissionPackage.repository";
import {
  defaultPermissionPackages,
  getEffectivePermissions,
  permissions,
  validRights,
  type PermissionAssignment,
  type PermissionPackage,
} from "../policy";

interface UserPermissionFields {
  accessRole?: string;
  accessAllow?: PermissionAssignment["allow"];
  accessDeny?: PermissionAssignment["deny"];
}

// Transformăm câmpurile persistente în structura utilizată de sistemul de permisiuni.
function getUserPermissionAssignment(
  user: UserPermissionFields,
): PermissionAssignment {
  const { accessRole: permissionPackageId, accessAllow, accessDeny } = user;

  return {
    packageId: permissionPackageId ?? "standard",
    // Excludem permisiunile care nu mai există în catalog.
    allow: (accessAllow ?? []).filter((right) => permissions.includes(right)),

    deny: (accessDeny ?? []).filter((right) => permissions.includes(right)),
  };
}

// Excludem drepturile istorice eliminate din catalogul aplicației.
function mapPermissionPackage(row: PermissionPackageRecord): PermissionPackage {
  return {
    id: row._id,
    name: row.name,
    rights: row.rights.filter((right) => permissions.includes(right)),
  };
}

async function findPermissionPackage(id: string) {
  const base = defaultPermissionPackages.find((item) => item.id === id);
  if (base) return base;
  const row = await repo.getPermissionPackageById(id);
  return row ? mapPermissionPackage(row) : undefined;
}

export async function getUserEffectivePermissions(
  user: UserPermissionFields & { role: string },
) {
  if (user.role !== "user") return [];
  const access = getUserPermissionAssignment(user);
  return getEffectivePermissions(
    await findPermissionPackage(access.packageId),
    access,
  );
}

export async function getPermissionCatalog() {
  const [packages, accounts] = await Promise.all([
    repo.getAllPermissionPackages(),
    repo.getPermissionAssignments() as Promise<
      (UserPermissionFields & { id: string })[]
    >,
  ]);
  return {
    packages: [
      ...defaultPermissionPackages,
      ...packages.map(mapPermissionPackage),
    ],
    accounts: Object.fromEntries(
      accounts.map((a) => [a.id, getUserPermissionAssignment(a)]),
    ),
  };
}

export class PolicyError extends Error {}

// Rolurile administrative sunt separate de permisiunile de inventar.
export async function updatePermissionPolicy(body: unknown, actorId: string) {
  if (!body || typeof body !== "object" || !("action" in body))
    throw new PolicyError();
  if (body.action === "assign") {
    if (
      !("userId" in body) ||
      typeof body.userId !== "string" ||
      !("packageId" in body) ||
      typeof body.packageId !== "string" ||
      !("allow" in body) ||
      !validRights(body.allow) ||
      !("deny" in body) ||
      !validRights(body.deny)
    )
      throw new PolicyError();
    const denied = new Set(body.deny);
    if (
      body.allow.some((right) => denied.has(right)) ||
      !(await findPermissionPackage(body.packageId))
    )
      throw new PolicyError();
    const result = await repo.assignPermissionPackage(body.userId, {
      packageId: body.packageId,
      allow: body.allow,
      deny: body.deny,
    });
    if (!result.matchedCount)
      throw new PolicyError(
        "Contul nu poate primi acest pachet de permisiuni.",
      );
    await audit("assign", actorId, {
      user: body.userId,
      packageId: body.packageId,
      changes: [
        "Acordate: " + (body.allow.join(", ") || "—"),
        "Refuzate: " + (body.deny.join(", ") || "—"),
      ],
    });
    return;
  }
  if (
    !("id" in body) ||
    typeof body.id !== "string" ||
    defaultPermissionPackages.some((r) => r.id === body.id)
  ) {
    throw new PolicyError("Pachetele implicite nu pot fi modificate.");
  }
  if (body.action === "delete") {
    if (await repo.isPermissionPackageAssigned(body.id))
      throw new PolicyError(
        "Atribuie mai întâi un alt pachet utilizatorilor care folosesc acest pachet.",
      );
    if (!(await repo.deletePermissionPackage(body.id)).deletedCount)
      throw new PolicyError();
    await audit("roleDeleted", actorId, { packageId: body.id });
    return;
  }
  if (
    body.action !== "save" ||
    !("name" in body) ||
    typeof body.name !== "string" ||
    !("rights" in body) ||
    !validRights(body.rights)
  )
    throw new PolicyError();
  const name = body.name.trim();
  const key = name.toLocaleLowerCase("ro");
  if (
    !name ||
    name.length > 64 ||
    [
      "admin",
      "user",
      "administrator",
      ...defaultPermissionPackages.map((r) => r.name.toLocaleLowerCase("ro")),
    ].includes(key)
  ) {
    throw new PolicyError(
      "Alege o denumire distinctă de maximum 64 de caractere.",
    );
  }
  const fields = { name, key, rights: body.rights };
  const packageId = await repo.savePermissionPackage(body.id, fields);
  if (!packageId) throw new PolicyError();
  await audit(body.id ? "roleEdited" : "roleCreated", actorId, {
    packageId: packageId,
    changes: ["Drepturi: " + (fields.rights.join(", ") || "—")],
  });
}
