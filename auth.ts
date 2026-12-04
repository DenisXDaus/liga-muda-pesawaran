import { compare } from "bcryptjs";
import { UserRole as UserRoleValues } from "./src/generated/prisma/enums";
import type { UserRole } from "./src/generated/prisma/enums";
import { prisma } from "./src/lib/prisma";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";

function isUserRole(role: unknown): role is UserRole {
  return Object.values(UserRoleValues).some((value) => value === role);
}

const credentialsSchema = z.object({
  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((email) => email.toLowerCase()),
  password: z.string().min(1).max(128),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) return null;

        if (Buffer.byteLength(parsed.data.password, "utf8") > 72) {
          return null;
        }
        const user = await prisma.users.findUnique({
          where: { email: parsed.data.email },
          select: {
            id: true,
            email: true,
            fullName: true,
            passwordHash: true,
            role: true,
            isActive: true,
          },
        });

        if (!user?.isActive) return null;

        let passwordMatches = false;
        try {
          passwordMatches = await compare(
            parsed.data.password,
            user.passwordHash,
          );
        } catch {
          // Invalid or unsupported stored hashes must fail closed.
          return null;
        }

        if (!passwordMatches) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.fullName,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.role = user.role;
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user && token.sub && isUserRole(token.role)) {
        session.user.id = token.sub;
        session.user.role = token.role;
      }

      return session;
    },
  },
});
