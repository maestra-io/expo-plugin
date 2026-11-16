import io.maestra.maestra_firebase.MaestraFirebase
import io.maestra.maestra_sdk_starter_core.MaestraCoreStarter
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import expo.modules.notifications.service.interfaces.FirebaseMessagingDelegate
import expo.modules.notifications.service.ExpoFirebaseMessagingService


class MaestraExpoFirebaseService : ExpoFirebaseMessagingService() {

    override fun onMessageReceived(remoteMessage: RemoteMessage) {
        if (MaestraFirebase.isMaestraPush(remoteMessage)) {
            MaestraCoreStarter.onMessageReceived(application, remoteMessage)
            return
        }
        super.onMessageReceived(remoteMessage)
    }

    override fun onNewToken(token: String) {
        MaestraCoreStarter.onNewToken(applicationContext, token, MaestraFirebase)
        super.onNewToken(token)
    }
}