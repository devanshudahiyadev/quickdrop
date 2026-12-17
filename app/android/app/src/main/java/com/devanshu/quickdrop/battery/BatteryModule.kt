package com.devanshu.quickdrop.battery

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.BatteryManager
import android.os.PowerManager
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule

// Battery level and Battery Saver for JS. Same shape as iOS: { level: 0-100 or -1, isLowPowerMode }.
class BatteryModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  // Guarded by `this`: addListener / removeListeners and invalidate() can run on different threads
  private var receiver: BroadcastReceiver? = null
  private var listenerCount = 0

  override fun getName(): String = NAME

  // The sticky ACTION_BATTERY_CHANGED intent holds the current charge; passing a null receiver reads it
  // without registering anything. It is the same source the live events use, so the first read and the
  // updates always agree (BATTERY_PROPERTY_CAPACITY reads the hardware layer directly, which a test
  // tool such as `adb shell dumpsys battery set level` does not change). The property is the fallback.
  private fun level(): Int {
    val sticky = context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
    val raw = sticky?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
    val scale = sticky?.getIntExtra(BatteryManager.EXTRA_SCALE, -1) ?: -1
    if (raw >= 0 && scale > 0) {
      return raw * 100 / scale
    }
    val manager = context.getSystemService(Context.BATTERY_SERVICE) as BatteryManager
    val capacity = manager.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)
    return if (capacity in 0..100) capacity else -1
  }

  private fun status(): WritableMap {
    val power = context.getSystemService(Context.POWER_SERVICE) as PowerManager
    return Arguments.createMap().apply {
      putInt("level", level())
      putBoolean("isLowPowerMode", power.isPowerSaveMode)
    }
  }

  @ReactMethod
  fun getStatus(promise: Promise) {
    try {
      promise.resolve(status())
    } catch (e: Exception) {
      promise.reject("E_BATTERY", e)
    }
  }

  // JS NativeEventEmitter calls these: the first listener starts the receiver, the last one stops it
  @ReactMethod
  @Synchronized
  fun addListener(eventName: String) {
    listenerCount += 1
    if (listenerCount == 1) {
      start()
    }
  }

  @ReactMethod
  @Synchronized
  fun removeListeners(count: Double) {
    listenerCount = maxOf(0, listenerCount - count.toInt())
    if (listenerCount == 0) {
      stop()
    }
  }

  private fun start() {
    if (receiver != null) {
      return
    }
    val created = object : BroadcastReceiver() {
      override fun onReceive(c: Context?, intent: Intent?) {
        // The module can outlive the React instance during a reload
        if (!context.hasActiveReactInstance()) {
          return
        }
        context
          .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
          .emit(EVENT, status())
      }
    }
    val filter = IntentFilter().apply {
      addAction(Intent.ACTION_BATTERY_CHANGED)
      addAction(PowerManager.ACTION_POWER_SAVE_MODE_CHANGED)
    }
    // ContextCompat: the exported flag is required from API 34 and missing below API 33
    ContextCompat.registerReceiver(context, created, filter, ContextCompat.RECEIVER_NOT_EXPORTED)
    receiver = created
  }

  private fun stop() {
    receiver?.let { runCatching { context.unregisterReceiver(it) } }
    receiver = null
  }

  @Synchronized
  override fun invalidate() {
    listenerCount = 0
    stop()
    super.invalidate()
  }

  companion object {
    const val NAME = "BatteryModule"
    const val EVENT = "BatteryStatusChanged"
  }
}
