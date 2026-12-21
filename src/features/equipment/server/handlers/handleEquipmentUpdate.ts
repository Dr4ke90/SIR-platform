import { NextResponse } from "next/server";
import mongoose from "mongoose";

import {
  EquipmentUpdateError,
  updateEquipmentWithLogs,
  type EquipmentResource,
} from "@/features/equipment/server/services/equipmentUpdateService";

import type { SessionUser } from "@/features/auth/types/loginData.type";
import type { EquipmentType } from "@/features/equipment/types/equipment.type";

// Construim răspunsul folosind exclusiv proprietățile
// necesare interfeței după actualizarea echipamentului.
function serializeUpdatedEquipment(equipment: EquipmentType) {
  return {
    id: equipment.id,
    type: equipment.type,
    category: equipment.category,
    model: equipment.model,
    series: equipment.series,
    config: equipment.config,
    price: equipment.price,
    status: equipment.status,
    stockStatus: equipment.stockStatus,
    notes: equipment.notes,
    imei: equipment.imei,
    simNo: equipment.simNo,
    simSn: equipment.simSn,
    refInvoice: equipment.refInvoice,
    updatedAt: equipment.updatedAt,
    updatedBy: equipment.updatedBy,
  };
}

// Procesăm cererile de actualizare pentru toate
// categoriile de echipamente IT.
export async function handleEquipmentUpdate(
  request: Request,
  id: string,
  actor: SessionUser,
  expectedResource?: EquipmentResource,
) {
  // Validăm identificatorul echipamentului.
  if (!id?.trim() || id === "undefined" || id === "null") {
    return NextResponse.json(
      { error: "Identificator invalid." },
      { status: 400 },
    );
  }

  let body: unknown;

  // Verificăm dacă cererea conține un JSON valid.
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Conținut JSON invalid." },
      { status: 400 },
    );
  }

  // Acceptăm doar obiecte care conțin proprietăți.
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.keys(body).length === 0
  ) {
    return NextResponse.json(
      { error: "Datele pentru actualizare sunt invalide." },
      { status: 400 },
    );
  }

  try {
    // Actualizarea și înregistrarea istoricului
    // se realizează în aceeași tranzacție.
    const updatedEquipment = await updateEquipmentWithLogs(
      id,
      body as Record<string, unknown>,
      actor,
      expectedResource,
    );

    return NextResponse.json({
      success: true,
      data: serializeUpdatedEquipment(updatedEquipment),
    });
  } catch (error) {
    // Tratăm erorile controlate de serviciul de business.
    if (error instanceof EquipmentUpdateError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }

    // Tratăm erorile de validare ale modelului Mongoose.
    if (
      error instanceof mongoose.Error.ValidationError ||
      error instanceof mongoose.Error.CastError
    ) {
      return NextResponse.json(
        { error: "Datele echipamentului sunt invalide." },
        { status: 400 },
      );
    }

    // Evităm expunerea informațiilor interne ale serverului.
    return NextResponse.json(
      { error: "Actualizarea echipamentului a eșuat." },
      { status: 500 },
    );
  }
}
