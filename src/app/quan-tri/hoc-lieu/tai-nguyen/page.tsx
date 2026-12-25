import { z } from "zod";
import { Frame } from "@/features/account/frame";
import { requireAccount } from "@/features/account/session";
import { roles } from "@/features/account/model";
import { AdminSubnav } from "@/features/content/admin-subnav";
import { ContentSubnav } from "@/features/content/content-subnav";
import { BatchAssetManager } from "@/features/content/assets/batch-asset-manager";
import { cmsAssetSchema } from "@/features/content/cms-types";

export const metadata = { title: "Tài nguyên media" };

export default async function BatchAssetsPage() {
  const { role, db } = await requireAccount("staff");
  const assetsRes = await db.rpc("list_cms_assets");
  const assets = z.array(cmsAssetSchema).safeParse(assetsRes.data);

  return (
    <Frame role={role}>
      <AdminSubnav />
      <p className="kicker">{roles[role]}</p>
      <h1>Tài nguyên media</h1>
      <p className="my-3 text-sm leading-6 text-muted">
        Tải lên hàng loạt tệp âm thanh và hình ảnh lên Supabase Storage (không ghi đè tệp cũ), đối chiếu
        tự động theo tên mã và xác nhận trước khi gắn vào học liệu bản nháp.
      </p>
      <ContentSubnav />
      <BatchAssetManager initialAssets={assets.success ? assets.data : []} />
    </Frame>
  );
}
