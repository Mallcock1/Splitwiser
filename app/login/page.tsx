import { getUserNames } from "@/lib/db";
import LoginForm from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const names = await getUserNames();
  return <LoginForm names={names} />;
}
