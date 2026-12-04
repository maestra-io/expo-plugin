export const IOS_TARGET_NSE_NAME: string = "MaestraNotificationServiceExtension";
export const IOS_TARGET_NCE_NAME: string = "MaestraNotificationContentExtension";
export const IOS_NSE_FILENAME_DEFAULT: string = "NotificationService.swift";
export const IOS_NCE_FILENAME_DEFAULT: string = "NotificationViewController.swift";
export const IOS_NSE_INFO_PLIST_FILENAME: string = "Info.plist";
export const IOS_NCE_INFO_PLIST_FILENAME: string = "Info.plist";
export const IOS_NSE_ENTITLEMENTS_FILENAME: string = "MaestraNotificationServiceExtension.entitlements";
export const IOS_NCE_ENTITLEMENTS_FILENAME: string = "MaestraNotificationContentExtension.entitlements";
export const IOS_MIN_DEPLOYMENT_TARGET_DEFAULT: string = "15.1";
export const APS_ENV_ENTITLEMENT_KEY: string = "aps-environment";
export const ENTITLEMENT_APP_GROUPS_KEY: string = "com.apple.security.application-groups";
export const ENTITLEMENT_GROUP_PREFIX: string = "group.io.maestra";
export const ENTITLEMENT_GROUP_DEFAULT: string = `${ENTITLEMENT_GROUP_PREFIX}`;
export const INFO_PLIST_KEY_UI_BACKGROUND_MODES: string = "UIBackgroundModes";
export const INFO_PLIST_KEY_BG_TASKS: string = "BGTaskSchedulerPermittedIdentifiers";
export const UI_BACKGROUND_MODE_REMOTE: string = "remote-notification";
export const UI_BACKGROUND_MODE_PROCESSING: string = "processing";
export const UI_BACKGROUND_MODE_FETCH: string = "fetch";
export const BG_TASK_PREFIX: string = "io.maestra.";
export const BG_TASK_GD_APP_REFRESH_SUFFIX: string = ".GDAppRefresh";
export const BG_TASK_GD_APP_PROCESSING_SUFFIX: string = ".GDAppProcessing";
export const BG_TASK_DB_CLEAN_APP_PROCESSING_SUFFIX: string = ".DBCleanAppProcessing";
export const IOS_IMPORT_RN_SDK: string = "import MaestraSdk";
export const IOS_IMPORT_MAESTRA: string = "import Maestra";
export const IOS_IMPORT_EX_NOTIFICATIONS: string = `#if canImport(ExpoNotifications)
internal import ExpoNotifications
#else
import EXNotifications
#endif`;
export const IOS_LINE_SET_UN_CENTER_DELEGATE: string = `
    UNUserNotificationCenter.current().delegate = self
`;
export const IOS_LINE_SET_EXPO_CENTER_DELEGATE: string = `
    UNUserNotificationCenter.current().delegate = NotificationCenterManager.shared
`;
export const IOS_LINE_ADD_EXPO_NOTIFICATION_DELEGATE: string = `
    NotificationCenterManager.shared.addDelegate(self)
`;
export const IOS_LINE_CONFIGURE_MAESTRA_APP: string = `
    MaestraApp.configure()
`;
export const IOS_LINE_CONFIGURE_MAESTRA_APP_WITH_OPTIONS: string = `
    MaestraApp.configure(launchOptions: launchOptions)
`;
export const IOS_LINE_CALL_REQUEST_PERMISSIONS: string = `
    onRequestPushNotifications()
`;
export const IOS_METHOD_REQUEST_PERMISSIONS_SIGNATURE: string = "func onRequestPushNotifications(";
export const IOS_METHOD_REQUEST_PERMISSIONS: string = `
  public func onRequestPushNotifications() {
    UNUserNotificationCenter.current().requestAuthorization(
        options: [.alert, .sound, .badge]
    ) { granted, error in
        Maestra.shared.notificationsRequestAuthorization(granted: granted)
    }
  }
`;
export const iosLineTrackUniversalLink = (userActivity: string): string => `
    Maestra.shared.track(.universalLink(${userActivity}))
`;
export const IOS_METHOD_CONTINUE_USER_ACTIVITY: string = `
  public override func application(
    _ application: UIApplication,
    continue userActivity: NSUserActivity,
    restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void
  ) -> Bool {${iosLineTrackUniversalLink("userActivity")}    return super.application(application, continue: userActivity, restorationHandler: restorationHandler)
  }
`;
export const IOS_UN_USER_NOTIFICATION_CENTER_DELEGATE: string = "UNUserNotificationCenterDelegate";
export const IOS_EXTENSION_NOTIFICATION_DELEGATE_SIGNATURE: string = "extension AppDelegate: NotificationDelegate";
export const IOS_EXTENSION_NOTIFICATION_DELEGATE: string = `
extension AppDelegate: NotificationDelegate {

  public func didReceive(
    _ response: UNNotificationResponse,
    completionHandler: @escaping () -> Void
  ) -> Bool {
  
    let isMaestra = Maestra.shared.isMaestraPush(
      userInfo: response.notification.request.content.userInfo
    )

    completionHandler()
    return isMaestra
  }
}
`;
export const INFO_PLIST_KEY_LEGACY_APP_GROUP: string = "MaestraLegacyAppGroup";

// The iOS SDK ships through Swift Package Manager only. Same URL as the spm_dependency in maestra-sdk's
// podspec, so Xcode sees one package identity across the app project and Pods.xcodeproj.
export const IOS_SDK_PACKAGE_URL: string = "https://github.com/maestra-io/ios-sdk.git";
export const IOS_SDK_PACKAGE_MIN_VERSION: string = "4.0.0";
export const IOS_SDK_PRODUCT_NOTIFICATIONS_SERVICE: string = "MaestraNotificationsService";
export const IOS_SDK_PRODUCT_NOTIFICATIONS_CONTENT: string = "MaestraNotificationsContent";

export const IOS_NSE_PRODUCT_BUNDLE_ID_SUFFIX: string = ".MaestraNotificationServiceExtension";
export const IOS_NSE_PRODUCT_NAME: string = "MaestraNotificationServiceExtension";
export const IOS_NCE_PRODUCT_BUNDLE_ID_SUFFIX: string = ".MaestraNotificationContentExtension";
export const IOS_NCE_PRODUCT_NAME: string = "MaestraNotificationContentExtension";
export const IOS_SWIFT_VERSION_DEFAULT: string = "5.0";

export const IOS_NCE_ENTITLEMENTS_PLIST_TEMPLATE: string = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>com.apple.security.application-groups</key>
  <array>
    <string>__APP_GROUP_ID__</string>
  </array>
  <key>com.apple.security.app-sandbox</key>
  <true/>
</dict>
</plist>`;

export const IOS_NSE_ENTITLEMENTS_PLIST_TEMPLATE: string = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>com.apple.security.application-groups</key>
  <array>
    <string>__APP_GROUP_ID__</string>
  </array>
</dict>
</plist>`;


