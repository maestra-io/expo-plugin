const VERSIONS = {
    GOOGLE_SERVICES: "4.4.0",
    // AGP 9 needs a versioned line on the app compile classpath; 24.1.0 is what Firebase BoM 33.7.0 in maestra-firebase resolves at runtime.
    FIREBASE_MESSAGING: "24.1.0",
} as const;


export const ANDROID_CONSTANTS = {
    IMPLEMENTATION: "implementation",
    GOOGLE_SERVICES_CLASSPATH_STRING: "com.google.gms:google-services",
    GOOGLE_SERVICES_CLASSPATH: `    classpath "com.google.gms:google-services:${VERSIONS.GOOGLE_SERVICES}"`,
    GOOGLE_SERVICES_PLUGIN_STRING: "com.google.gms.google-services",
    GOOGLE_SERVICES_PLUGIN: "apply plugin: 'com.google.gms.google-services'",
    FIREBASE_MESSAGING_DEPENDENCY: `com.google.firebase:firebase-messaging:${VERSIONS.FIREBASE_MESSAGING}`,
    LEGACY_DATABASE_NAME_META_DATA: "io.maestra.sdk.LEGACY_DATABASE_NAME",
} as const;


export const REGEX_CAPTURE_GROUPS = {
    FIRST: 1,
} as const;