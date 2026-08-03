import { betterAuth } from "better-auth";
import { prismaAdapter } from "@better-auth/prisma-adapter";

import { prisma } from "@/lib/prisma/client";

export const auth = betterAuth({
  database: prismaAdapter(prisma),

  emailAndPassword: {
    enabled: true,
  },
});
