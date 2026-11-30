import UserNotifications
import MaestraNotifications

class NotificationService: UNNotificationServiceExtension {

    lazy var maestraService = MaestraNotificationService()

    override func didReceive(_ request: UNNotificationRequest, withContentHandler contentHandler: @escaping (UNNotificationContent) -> Void) {
        maestraService.didReceive(request, withContentHandler: contentHandler)
    }

    override func serviceExtensionTimeWillExpire() {
        maestraService.serviceExtensionTimeWillExpire()
    }
}


