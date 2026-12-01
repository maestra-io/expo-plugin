import type { MaestraPluginProps } from "../maestraTypes";
import { LEGACY_ENTITLEMENT_GROUP_PREFIX } from "./legacyNames";

export function legacyAppGroupIds(bundleId: string | undefined, props: MaestraPluginProps): string[] {
    if (props.iosAppGroupId || !bundleId || props.iosLegacyAppGroup === false) {
        return [];
    }
    return [`${LEGACY_ENTITLEMENT_GROUP_PREFIX}.${bundleId}`];
}
