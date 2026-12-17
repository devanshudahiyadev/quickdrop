import Foundation
import UIKit

// Battery level and Low Power Mode for JS. Same shape on both platforms:
// { level: 0-100 or -1 when unknown, isLowPowerMode: Bool }.
@objc(BatteryModule)
class BatteryModule: RCTEventEmitter {
  // Only touched on the main queue
  private var observing = false
  // True when this module switched battery monitoring on, so it is the one to switch it off again
  private var enabledMonitoring = false

  // UIDevice is read on the main queue, so the module is created there too
  override static func requiresMainQueueSetup() -> Bool { true }
  override func supportedEvents() -> [String]! { ["BatteryStatusChanged"] }

  // Call on the main queue with monitoring already on: batteryLevel is -1 while it is off
  private func status() -> [String: Any] {
    let raw = UIDevice.current.batteryLevel // -1.0 when unknown (simulator)
    let level = raw < 0 ? -1 : Int((raw * 100).rounded())
    return ["level": level, "isLowPowerMode": ProcessInfo.processInfo.isLowPowerModeEnabled]
  }

  @objc(getStatus:rejecter:)
  func getStatus(_ resolve: @escaping RCTPromiseResolveBlock,
                 rejecter reject: @escaping RCTPromiseRejectBlock) {
    DispatchQueue.main.async {
      let device = UIDevice.current
      // Monitoring may already be on because observers are active: then leave it on afterwards
      let wasOn = device.isBatteryMonitoringEnabled
      device.isBatteryMonitoringEnabled = true
      let result = self.status()
      if !wasOn {
        device.isBatteryMonitoringEnabled = false
      }
      resolve(result)
    }
  }

  // Called by RCTEventEmitter when the first JS listener is added. Start and stop both go through the
  // main queue, so they run in the order they were called and a quick stop cannot be undone by a late start.
  override func startObserving() {
    DispatchQueue.main.async {
      guard !self.observing else { return }
      self.observing = true
      let device = UIDevice.current
      if !device.isBatteryMonitoringEnabled {
        device.isBatteryMonitoringEnabled = true
        self.enabledMonitoring = true
      }
      let center = NotificationCenter.default
      center.addObserver(self, selector: #selector(self.changed),
                         name: UIDevice.batteryLevelDidChangeNotification, object: nil)
      center.addObserver(self, selector: #selector(self.changed),
                         name: Notification.Name.NSProcessInfoPowerStateDidChange, object: nil)
    }
  }

  // Called when the last JS listener is removed (and when the module is torn down)
  override func stopObserving() {
    DispatchQueue.main.async {
      guard self.observing else { return }
      self.observing = false
      NotificationCenter.default.removeObserver(self)
      if self.enabledMonitoring {
        UIDevice.current.isBatteryMonitoringEnabled = false
        self.enabledMonitoring = false
      }
    }
  }

  // The power-state notification can arrive on any thread, so hop to the main queue before reading UIDevice
  @objc private func changed() {
    DispatchQueue.main.async {
      guard self.observing else { return }
      self.sendEvent(withName: "BatteryStatusChanged", body: self.status())
    }
  }
}
