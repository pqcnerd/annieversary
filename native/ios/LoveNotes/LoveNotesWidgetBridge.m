// ios/LoveNotes/LoveNotesWidgetBridge.m
// Objective-C bridge macro to expose Swift module to React Native

#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(LoveNotesWidgetBridge, NSObject)

RCT_EXTERN_METHOD(updateWidget:(NSString *)imageUrl
                  fromName:(NSString *)fromName
                  timestamp:(double)timestamp
                  backgroundColor:(NSString *)backgroundColor)

@end
