import { getI18n } from "@/i18n/server";
import Image from "next/image";
import { Submit } from "@/components/ui/action-form";
import { startGoogle } from "./actions";

export async function GoogleSignIn() {
  const tr = await getI18n();
  return (
    <form action={startGoogle} className="google-sign-in grid">
      <Submit variant="outline">
        <Image src="/google-g.png" unoptimized width={20} height={20} alt="" />
        {tr("Tiếp tục với Google")}
      </Submit>
    </form>
  );
}
