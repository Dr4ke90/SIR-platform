import { audit } from "@/features/audit/server/audit";
import "server-only";
import bcrypt from "bcrypt";
import * as repo from "../repositories/usersRepo";
import type {
  User,
  UserProfile,
  CredentialsInput,
} from "../../types/user.type";
import { validatePasswordPolicy } from "../../../auth/utils/passwordPolicy";
import { USER_ROLES } from "../../constants/usersConstants";
import {
  accountBlocks,
  unlockAccount,
} from "@/features/auth/server/services/loginAttempt.service";
import { readEmployeeById } from "@/features/employees/server/services/employeeService";

export class AccountError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

function profile(value: unknown): UserProfile {
  if (
    !value ||
    typeof value !== "object" ||
    !("name" in value) ||
    typeof value.name !== "string" ||
    !value.name.trim() ||
    !("username" in value) ||
    typeof value.username !== "string" ||
    !value.username.trim() ||
    !("role" in value) ||
    typeof value.role !== "string" ||
    !USER_ROLES.includes(value.role)
  ) {
    throw new AccountError("Verifică numele, utilizatorul și rolul.");
  }
  // Validăm identificatorul angajatului dacă a fost transmis.
  const employeeId = "employeeId" in value ? value.employeeId : undefined;

  if (
    employeeId !== undefined &&
    employeeId !== null &&
    typeof employeeId !== "string"
  ) {
    throw new AccountError("Identificatorul angajatului este invalid.");
  }

  return {
    name: value.name.trim(),
    username: value.username.trim(),
    role: value.role,
    ...(employeeId !== undefined && {
      employeeId: employeeId?.trim() || null,
    }),
  };
}

// Verificăm existența, starea și unicitatea angajatului asociat.
async function validateEmployeeAssociation(
  employeeId?: string | null,
  exceptId?: string,
): Promise<void> {
  if (!employeeId) return;

  if (employeeId === "E0000") {
    throw new AccountError("Rezerva nu poate fi asociată unui cont.");
  }

  const employee = await readEmployeeById(employeeId);

  if (!employee) {
    throw new AccountError("Angajatul selectat nu există.", 404);
  }

  if (employee.status?.trim().toLowerCase() !== "activ") {
    throw new AccountError("Angajatul selectat este inactiv.", 409);
  }

  if (await repo.employeeTaken(employeeId, exceptId)) {
    throw new AccountError("Angajatul este deja asociat unui alt cont.", 409);
  }
}

function credentials(value: unknown): CredentialsInput {
  if (
    !value ||
    typeof value !== "object" ||
    !("password" in value) ||
    typeof value.password !== "string"
  ) {
    throw new AccountError("Parola este obligatorie.");
  }
  const problem = validatePasswordPolicy(value.password);
  if (problem) throw new AccountError(problem);
  return {
    password: value.password,
    mustChangePassword:
      "mustChangePassword" in value && value.mustChangePassword === true,
  };
}

// Construim răspunsurile câmp cu câmp, fără a serializa documente Mongoose.
type Account = Awaited<ReturnType<typeof repo.getAllUsers>>[number];
function publicAccount(account: Account, blockedUntil = 0): User {
  const { id, name, username, role, createdBy, active, lastLoginAt } = account;
  return {
    id,
    name,
    username,
    employeeId: account.employeeId ?? null,
    role,
    createdBy,
    active: active !== false,
    lastLoginAt: lastLoginAt?.toISOString() ?? null,
    blockedUntil,
  };
}

export async function readAllUsers(admin: boolean) {
  const accounts = await repo.getAllUsers(admin);
  if (!admin) return accounts.map(({ id, name }) => ({ id, name }));
  const blocks = await accountBlocks(accounts.map((item) => item.username));
  return accounts.map((item) => publicAccount(item, blocks.get(item.username)));
}

export async function readUserById(id: string) {
  const account = await repo.getUserById(id);
  if (!account) throw new AccountError("Cont inexistent.", 404);
  const blocks = await accountBlocks([account.username]);
  return publicAccount(account, blocks.get(account.username));
}

export async function addUser(body: unknown, actorId: string) {
  const fields = profile(body);
  const input = credentials(body);
  if (await repo.usernameTaken(fields.username))
    throw new AccountError("Username deja folosit.", 409);
  await validateEmployeeAssociation(fields.employeeId);
  const account = await repo.createUser(fields, input, actorId);
  await audit("create", actorId, {
    user: account.id,
    changes: ["Rol: " + account.role],
  });
  return publicAccount(account);
}

export async function updateUser(id: string, body: unknown, actorId: string) {
  if (!body || typeof body !== "object" || !("action" in body))
    throw new AccountError("Acțiune invalidă.");
  const account = await repo.getUserById(id);
  if (!account) throw new AccountError("Cont inexistent.", 404);

  if (account.active === false && body.action !== "activate") {
    throw new AccountError("Activează contul înainte de a-l modifica.", 409);
  }

  // Contul propriu nu poate fi dezactivat sau retrogradat.
  let saved;
  switch (body.action) {
    case "edit": {
      const fields = profile("profile" in body ? body.profile : null);
      if (actorId === id && fields.role !== "admin")
        throw new AccountError(
          "Nu îți poți retrage rolul de administrator.",
          403,
        );
      if (await repo.usernameTaken(fields.username, id))
        throw new AccountError("Username deja folosit.", 409);
      // Validăm asocierea doar dacă aceasta este modificată.
      if (
        fields.employeeId !== undefined &&
        fields.employeeId !== account.employeeId
      ) {
        await validateEmployeeAssociation(fields.employeeId, id);
      }
      saved =
        fields.role !== "admin" && account.role === "admin"
          ? await repo.restrictAccount(actorId, id, fields)
          : await repo.editAccount(id, fields);
      break;
    }
    case "reset":
      saved = await repo.editAccount(id, credentials(body));
      break;
    case "unlock":
      await unlockAccount(account.username);
      saved = account;
      break;
    case "deactivate":
      if (actorId === id)
        throw new AccountError("Nu îți poți dezactiva contul.", 403);
      saved =
        account.role === "admin"
          ? await repo.restrictAccount(actorId, id, { active: false })
          : await repo.editAccount(id, { active: false });
      break;
    case "activate":
      saved = await repo.editAccount(id, { active: true });
      break;
    default:
      throw new AccountError("Acțiune invalidă.");
  }
  if (!saved) throw new AccountError("Contul nu mai poate fi modificat.", 409);
  // Pentru date personale păstrăm numai denumirea câmpului modificat.
  const changes: string[] = [];
  if (account.name !== saved.name) changes.push("Nume");
  if ((account.employeeId ?? null) !== (saved.employeeId ?? null)) {
    changes.push("Angajat asociat");
  }
  if (account.username !== saved.username) changes.push("Nume de utilizator");
  if (account.role !== saved.role)
    changes.push("Rol: " + account.role + " → " + saved.role);
  await audit(body.action, actorId, { user: id, changes });
  return publicAccount(saved);
}

export async function loginUser(
  username: string,
  password: string,
  identified?: (id: string) => void,
) {
  const account = await repo.getUserByUsername(username);
  if (account) identified?.(account.id);
  if (
    !account ||
    account.active === false ||
    !(await bcrypt.compare(password, account.password))
  )
    return null;
  return account;
}

// Parola temporară nu permite emiterea unui JWT până la alegerea alteia.
export async function completeLogin(
  account: NonNullable<Awaited<ReturnType<typeof loginUser>>>,
  next: unknown,
) {
  if (account.mustChangePassword) {
    if (next === undefined) throw new AccountError("Alege o parolă nouă.", 428);
    const problem = validatePasswordPolicy(next);
    if (problem || typeof next !== "string")
      throw new AccountError(problem ?? "Parolă invalidă.");
    if (await bcrypt.compare(next, account.password))
      throw new AccountError("Alege o parolă diferită.");
    account.password = next;
    account.mustChangePassword = false;
    await account.save();
    await audit("passwordChanged", account.id, { user: account.id });
  }
  return repo.recordLogin(account.id, account.sessionVersion);
}
