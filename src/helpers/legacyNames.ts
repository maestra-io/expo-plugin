// Every name that still carries the old brand on purpose lives in this file.

// App Group the SDK kept its on-device data in before the rename. Entitlements list it next to
// the new group so the iOS SDK can move the data over on the first launch after an in-place upgrade.
export const LEGACY_ENTITLEMENT_GROUP_PREFIX: string = "group.cloud.Mindbox";

// The old brand itself; the tests scan generated native projects for it.
export const LEGACY_BRAND: string = "Mindbox";
