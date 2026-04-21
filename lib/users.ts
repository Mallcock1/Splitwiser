// Pure constants + types with no runtime deps, safe to import from the Edge runtime (middleware).
export type UserId = "matt" | "becky";
export const USER_IDS: UserId[] = ["matt", "becky"];
export const otherUser = (u: UserId): UserId => (u === "matt" ? "becky" : "matt");
