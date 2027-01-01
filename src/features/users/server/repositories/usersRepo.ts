import "server-only";
import UserModel from "../models/user.model";
import type {
  User,
  UserProfile,
  CredentialsInput,
} from "../../types/user.type";
import { docsIdGenerator } from "@/shared/utils/docsIdGenerator";
import { USER_PREFIX } from "../../constants/usersConstants";

type Account = UserProfile &
  Pick<User, "id" | "createdBy"> & {
    active?: boolean;
    lastLoginAt?: Date;
    sessionVersion?: string;
    accessRole?: string;
    accessAllow?: import("@/features/permissions/policy").Permission[];
    accessDeny?: import("@/features/permissions/policy").Permission[];
  };

// Proprietățile standard utilizate în listele de utilizatori.
const visible = "id name username role createdBy active lastLoginAt -_id";

// Includem asocierea cu angajatul pentru administrarea conturilor.
const adminVisible = `${visible} employeeId`;

// Încărcăm utilizatorii folosind proiecția corespunzătoare.
export function getAllUsers(includeEmployeeId = false): Promise<Account[]> {
  return UserModel.find({})
    .select(includeEmployeeId ? adminVisible : visible)
    .lean();
}

// Încărcăm profilul individual pentru administrarea contului.
export function getUserById(id: string): Promise<Account | null> {
  return UserModel.findOne({ id }).select(adminVisible).lean();
}

// Returnează identificatorii și numele utilizatorilor solicitați.
// Includem și conturile inactive pentru păstrarea istoricului.
export async function getUserNamesByIds(
  ids: string[],
): Promise<Pick<Account, "id" | "name">[]> {
  // Evităm interogarea dacă lista este goală.
  if (ids.length === 0) return [];

  return UserModel.find({
    id: { $in: ids },
  })
    .select("id name -_id")
    .lean<Pick<Account, "id" | "name">[]>();
}

// Citim credențialele necesare verificării autentificării.
export function getUserByUsername(username: string) {
  return UserModel.findOne({ username }).select(
    "+password +sessionVersion +mustChangePassword",
  );
}

export function getSessionAccounts(ids: string[]): Promise<Account[]> {
  return UserModel.find({ id: { $in: ids }, active: { $ne: false } })
    .select(
      "id name username employeeId role createdBy active sessionVersion accessRole accessAllow accessDeny",
    )
    .lean();
}

// Verificarea oferă un mesaj rapid, iar indexul unic tratează scrierile simultane.
export async function usernameTaken(username: string, exceptId?: string) {
  return !!(await UserModel.exists({
    username,
    ...(exceptId ? { id: { $ne: exceptId } } : {}),
  }));
}

// Verificăm dacă angajatul este deja asociat unui alt cont.
// Includem și conturile inactive pentru a preveni asocierile multiple.
export async function employeeTaken(
  employeeId: string,
  exceptId?: string,
): Promise<boolean> {
  return !!(await UserModel.exists({
    employeeId,
    ...(exceptId ? { id: { $ne: exceptId } } : {}),
  }));
}

export async function createUser(
  profile: UserProfile,
  credentials: CredentialsInput,
  createdBy: string,
) {
  const ids = (await UserModel.find().select("id -_id").lean()) as {
    id: string;
  }[];
  const id = docsIdGenerator(USER_PREFIX, ids);
  return UserModel.create({
    ...profile,
    ...credentials,
    id,
    createdBy,
    accessRole: "none",
  });
}

export async function editAccount(
  id: string,
  changes: Partial<UserProfile & CredentialsInput> & { active?: boolean },
) {
  const account = await UserModel.findOne({
    id,
    active: changes.active === true ? false : { $ne: false },
  });
  if (!account) return null;
  // Dacă între citiri contul a fost promovat, reluăm operația prin fluxul protejat.
  if (
    account.role === "admin" &&
    (changes.active === false || changes.role === "user")
  )
    return null;
  if (changes.role === "admin" && account.role !== "admin") {
    account.set({ accessRole: "none", accessAllow: [], accessDeny: [] });
  }
  account.set(changes);
  await account.save();
  return account;
}

// La retragerea drepturilor scriem și pe contul administratorului care cere operația.
// Două demiteri reciproce simultane nu pot lăsa aplicația fără administrator activ.
export async function restrictAccount(
  actorId: string,
  id: string,
  changes: UserProfile | { active: false },
) {
  return UserModel.db.transaction(async (session) => {
    const actor = await UserModel.updateOne(
      { id: actorId, role: "admin", active: { $ne: false } },
      { $inc: { __v: 1 } },
      { session },
    );
    if (!actor.matchedCount || actorId === id) return null;
    const target = await UserModel.findOne({
      id,
      active: { $ne: false },
    }).session(session);
    if (!target) return null;
    if ("role" in changes && changes.role === "user") {
      target.set({ accessRole: "none", accessAllow: [], accessDeny: [] });
    }
    target.set(changes);
    await target.save({ session });
    return target;
  });
}

export async function recordLogin(id: string, version?: string) {
  const result = await UserModel.updateOne(
    { id, active: { $ne: false }, sessionVersion: version ?? null },
    { $currentDate: { lastLoginAt: true } },
  );
  return result.matchedCount === 1;
}

// Obținem credențialele contului activ pentru schimbarea parolei.
// Documentul este utilizat exclusiv pe server.
export function getUserCredentialsById(id: string) {
  const user = UserModel.findOne({
    id,
    active: { $ne: false },
  }).select("+password +sessionVersion +mustChangePassword");

  return user;
}
