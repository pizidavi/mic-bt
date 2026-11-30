package expo.modules.loopbackaudio

import android.content.Context
import android.media.AudioManager
import androidx.core.os.bundleOf
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class LoopbackAudioModule : Module() {
  private var engine: AudioLoopbackEngine? = null

  override fun definition() = ModuleDefinition {
    Name("LoopbackAudio")

    Events("onStateChanged", "onLevel")

    OnCreate {
      val context = appContext.reactContext ?: return@OnCreate
      val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return@OnCreate
      val created = AudioLoopbackEngine(audioManager) { state ->
        sendEvent("onStateChanged", mapOf("state" to state))
      }
      created.onLevel = { levelDb ->
        sendEvent("onLevel", bundleOf("levelDb" to levelDb))
      }
      engine = created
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

    OnDestroy {
      engine?.stop()
      engine = null
    }
  }
}
