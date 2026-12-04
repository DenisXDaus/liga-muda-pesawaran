
import "dotenv/config";

import { hash } from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { UserRole } from "../src/generated/prisma/enums";

async function main() {
  const connectionString = process.env.DATABASE_URL;
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const fullName = process.env.ADMIN_NAME?.trim();
  const password = process.env.ADMIN_PASSWORD;

  if (!connectionString || !email || !fullName || !password) {
    throw new Error("Konfigurasi database atau data Admin belum lengkap.");
  }

  if (Buffer.byteLength(password, "utf8") > 72) {
    throw new Error("Password melebihi batas 72 byte.");
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    const existingUser = await prisma.users.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      throw new Error("Email sudah terdaftar. Tidak ada data yang diubah.");
    }

    const passwordHash = await hash(password, 12);

    const admin = await prisma.users.create({
      data: {
        fullName,
        email,
        passwordHash,
        role: UserRole.ADMIN,
        isActive: true,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        isActive: true,
      },
    });

    console.log("Admin berhasil dibuat:");
    console.log(admin);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("Gagal membuat Admin:");

  if (error instanceof Error) {
    console.error(error.message);
  } else {
    console.error(error);
  }

  process.exitCode = 1;
});
