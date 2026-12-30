import { redirect } from "next/navigation";
import ConsoleLab from "../ConsoleLab";
import UsersLab from "./UsersLab";

export default function UsersPage() {
  if (process.env.NODE_ENV === "production") redirect("/dev/users");
  return <ConsoleLab users={<UsersLab />} />;
}
