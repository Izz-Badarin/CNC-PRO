import type { DrawerSpec, Settings } from "../types";
import { profileSignature, resolveDrawerProfile } from "./defaults";

/** Assign a live hardware profile and retain a recovery copy in case it is removed. */
export function assignDrawerProfile(id: string, settings: Settings): Pick<DrawerSpec, "profileId" | "profileSnapshot" | "pinnedProfileId" | "pinnedProfileSig"> {
  if (!id) return { profileId: undefined, profileSnapshot: undefined, pinnedProfileId: undefined, pinnedProfileSig: undefined };
  const profile = resolveDrawerProfile(id, settings);
  const snapshot = JSON.parse(JSON.stringify(profile));
  snapshot.boxBackDeduct = profile.boxBackDeduct ?? settings.drawerBoxBackDeduct;
  snapshot.boxDepthFix = profile.boxDepthFix ?? settings.drawerBoxDepthFix;
  return { profileId: profile.id, profileSnapshot: snapshot, pinnedProfileId: profile.id, pinnedProfileSig: profileSignature(profile) };
}
