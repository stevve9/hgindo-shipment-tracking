import { PublicTrackingView } from "@/components/PublicTrackingView";
import { getCurrentAgent } from "@/lib/auth";
import { lookupPublicTrackingByToken } from "@/lib/public-tracking";

export const dynamic = "force-dynamic";

export default async function PublicTrackingTokenPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const [{ token }, session] = await Promise.all([params, getCurrentAgent()]);
  const isInternalAgent = Boolean(session);

  if (token === "tautan-tidak-valid") {
    return (
      <PublicTrackingView
        data={null}
        searchedValue="176-4820391"
        isInvalid
        isInternalAgent={isInternalAgent}
      />
    );
  }

  const data = await lookupPublicTrackingByToken(token);

  return (
    <PublicTrackingView
      data={data}
      searchedValue={data ? undefined : token}
      isInvalid={!data}
      isInternalAgent={isInternalAgent}
    />
  );
}
