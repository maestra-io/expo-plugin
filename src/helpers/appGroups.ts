import type { MaestraPluginProps } from "../maestraTypes";

// The App Group the app used before group.io.maestra.<bundleId>; listed next to it only when the app opts in.
export function legacyAppGroupIds(props: MaestraPluginProps): string[] {
    return props.iosLegacyAppGroup ? [props.iosLegacyAppGroup] : [];
}
