import Image from "next/image";
import { Submit } from "@/components/ui/action-form";
import { startGoogle } from "./actions";

export function GoogleSignIn() {
  return (
    <form action={startGoogle} className="google-sign-in grid">
      <Submit variant="outline">
        <Image src="/google-g.png" unoptimized width={20} height={20} alt="" />
        Tiếp tục với Google
      </Submit>
    </form>
  );
}
