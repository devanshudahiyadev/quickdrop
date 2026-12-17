#import <React/RCTBridgeModule.h>
#import <React/RCTEventEmitter.h>

// Exposes the Swift class BatteryModule to React Native under the same name
@interface RCT_EXTERN_MODULE(BatteryModule, RCTEventEmitter)
RCT_EXTERN_METHOD(getStatus:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
@end
