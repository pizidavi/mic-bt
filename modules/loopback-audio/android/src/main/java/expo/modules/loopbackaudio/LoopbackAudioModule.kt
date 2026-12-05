package expo.modules.loopbackaudio

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.AudioDeviceCallback
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Handler
import android.os.Looper
import androidx.core.content.ContextCompat
import androidx.core.os.bundleOf
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class LoopbackAudioModule : Module() {
  private var engine: AudioLoopbackEngine? = null
  private var reactContext: Context? = null
  private var audioManager: AudioManager? = null
  private var deviceCallback: AudioDeviceCallback? = null
  private var noisyReceiver: BroadcastReceiver? = null
  private val mainHandler = Handler(Looper.getMainLooper())

  override fun definition() = ModuleDefinition {
    Name("LoopbackAudio")

    Events("onStateChanged", "onLevel", "onAudioOutputChanged")

    OnCreate {
      val context = appContext.reactContext ?: return@OnCreate
      val manager = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return@OnCreate
      reactContext = context
      audioManager = manager
      val created = AudioLoopbackEngine(manager) { state ->
        sendEvent("onStateChanged", mapOf("state" to state))
      }
      created.onLevel = { levelDb ->
        sendEvent("onLevel", bundleOf("levelDb" to levelDb))
      }
      engine = created
      registerOutputMonitoring(created)
    }

    AsyncFunction("start") {
      engine?.start() ?: false
    }

    AsyncFunction("stop") {
      engine?.stop() ?: true
    }

    AsyncFunction("setGain") { value: Double ->
      engine?.setGain(value) ?: 0.0
    }

    AsyncFunction("setMuted") { value: Boolean ->
      engine?.setMuted(value) ?: false
    }

    AsyncFunction("getAudioOutputInfo") {
      audioOutputInfo()
    }

    OnDestroy {
      unregisterOutputMonitoring()
      engine?.stop()
      engine = null
    }
  }

  private fun registerOutputMonitoring(engine: AudioLoopbackEngine) {
    val context = reactContext ?: return
    val callback = object : AudioDeviceCallback() {
      override fun onAudioDevicesAdded(addedDevices: Array<out AudioDeviceInfo>) {
        sendEvent("onAudioOutputChanged", audioOutputInfo())
      }

      override fun onAudioDevicesRemoved(removedDevices: Array<out AudioDeviceInfo>) {
        onOutputChange(engine)
      }
    }
    audioManager?.registerAudioDeviceCallback(callback, mainHandler)
    deviceCallback = callback

    val receiver = object : BroadcastReceiver() {
      override fun onReceive(receiverContext: Context, intent: Intent) {
        if (intent.action != AudioManager.ACTION_AUDIO_BECOMING_NOISY) return
        sendEvent("onAudioOutputChanged", audioOutputInfo())
        if (engine.isRunning) engine.stopForReason(AudioLoopbackEngine.REASON_SPEAKER_DISCONNECTED)
      }
    }
    noisyReceiver = receiver
    ContextCompat.registerReceiver(
      context,
      receiver,
      IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY),
      ContextCompat.RECEIVER_NOT_EXPORTED
    )
  }

  private fun unregisterOutputMonitoring() {
    audioManager?.unregisterAudioDeviceCallback(deviceCallback)
    deviceCallback = null
    noisyReceiver?.let { reactContext?.unregisterReceiver(it) }
    noisyReceiver = null
  }

  // a removed device can lose the bluetooth speaker, an added one only reroutes the stream
  private fun onOutputChange(engine: AudioLoopbackEngine) {
    val info = audioOutputInfo()
    sendEvent("onAudioOutputChanged", info)
    if (engine.isRunning && info["btActive"] == false) {
      engine.stopForReason(AudioLoopbackEngine.REASON_SPEAKER_DISCONNECTED)
    }
  }

  private fun audioOutputInfo(): Map<String, Any?> {
    val device = audioManager
      ?.getDevices(AudioManager.GET_DEVICES_OUTPUTS)
      ?.firstOrNull { it.type == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP }
    return mapOf(
      "btActive" to (device != null),
      "speakerName" to device?.productName?.toString(),
    )
  }
}
