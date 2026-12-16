import assert from "node:assert/strict";
import test from "node:test";
import { UserRole } from "@/generated/prisma/enums";
import { dashboardByRole, getDashboardPathForRole } from "@/lib/role-dashboard";

test("every UserRole maps to a dedicated portal dashboard path", () => {
  for (const role of Object.values(UserRole)) {
    assert.ok(dashboardByRole[role], `missing dashboard path for role ${role}`);
    assert.equal(getDashboardPathForRole(role), dashboardByRole[role]);
  }
  assert.equal(getDashboardPathForRole(UserRole.REFEREE), "/referee");
});

test("unknown or empty roles return null instead of a dashboard path", () => {
  assert.equal(getDashboardPathForRole(null), null);
  assert.equal(getDashboardPathForRole(undefined), null);
  assert.equal(getDashboardPathForRole(""), null);
  assert.equal(getDashboardPathForRole("SUPERADMIN"), null);
  assert.equal(getDashboardPathForRole("toString"), null);
});
