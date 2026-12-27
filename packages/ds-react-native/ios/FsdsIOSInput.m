#import <React/RCTView.h>
#import <React/RCTViewManager.h>
#import <UIKit/UIKit.h>

// UIKit may notify editingChanged from inside a marked-text transaction.
// Inspect the range after the outermost edit, including unmark without a change.
@interface FSDSField : UITextField
@property (nonatomic) NSUInteger editDepth;
@property (nonatomic, copy) void (^settle)(void);
@property (nonatomic, copy) void (^key)(NSString *);
@end

@implementation FSDSField
- (void)setMarkedText:(NSString *)text selectedRange:(NSRange)range {
  self.editDepth++;
  [super setMarkedText:text selectedRange:range];
  self.editDepth--;
  if (self.settle) self.settle();
}
- (void)unmarkText {
  self.editDepth++;
  [super unmarkText];
  self.editDepth--;
  if (self.settle) self.settle();
}
- (void)insertText:(NSString *)text {
  self.editDepth++;
  [super insertText:text];
  self.editDepth--;
  if (self.settle) self.settle();
}
- (void)deleteBackward {
  BOOL composing = self.markedTextRange != nil;
  self.editDepth++;
  [super deleteBackward];
  self.editDepth--;
  if (!composing && self.key) self.key(@"Backspace");
  if (self.settle) self.settle();
}
@end

@interface FSDSInputView : RCTView
@property (nonatomic, strong) FSDSField *field;
@property (nonatomic, copy) NSDictionary *owner;
@property (nonatomic, copy) NSString *lastText;
@property (nonatomic) NSInteger eventCount;
@property (nonatomic) NSInteger focusRequest;
@property (nonatomic) BOOL selectOnFocus;
@property (nonatomic, copy) RCTDirectEventBlock onFieldFocus;
@property (nonatomic, copy) RCTDirectEventBlock onFieldBlur;
@property (nonatomic, copy) RCTDirectEventBlock onFieldKey;
@property (nonatomic, copy) RCTDirectEventBlock onSettledText;
@end

@implementation FSDSInputView
- (instancetype)initWithFrame:(CGRect)frame {
  if ((self = [super initWithFrame:frame])) {
    _field = [FSDSField new];
    _field.textAlignment = NSTextAlignmentCenter;
    _field.font = [UIFont preferredFontForTextStyle:UIFontTextStyleBody];
    _field.adjustsFontForContentSizeCategory = YES;
    _field.autocorrectionType = UITextAutocorrectionTypeNo;
    _field.autocapitalizationType = UITextAutocapitalizationTypeNone;
    _lastText = @"";
    __weak FSDSInputView *weakSelf = self;
    _field.settle = ^{ [weakSelf settle]; };
    _field.key = ^(NSString *key) { [weakSelf sendKey:key]; };
    [_field addTarget:self action:@selector(settle) forControlEvents:UIControlEventEditingChanged];
    [_field addTarget:self action:@selector(began) forControlEvents:UIControlEventEditingDidBegin];
    [_field addTarget:self action:@selector(ended) forControlEvents:UIControlEventEditingDidEnd];
    [self addSubview:_field];
  }
  return self;
}
- (void)layoutSubviews {
  [super layoutSubviews];
  self.field.frame = self.bounds;
}
- (void)setOwner:(NSDictionary *)owner {
  if ([owner[@"eventCount"] integerValue] != self.eventCount) return;
  NSString *text = owner[@"text"] ?: @"";
  BOOL reset = _owner && ![text isEqualToString:_owner[@"text"]];
  _owner = [owner copy];
  if (self.field.markedTextRange) {
    if (!reset) return;
    self.field.editDepth++;
    [self.field unmarkText];
    self.field.editDepth--;
  }
  self.lastText = text;
  if (![self.field.text isEqualToString:text]) self.field.text = text;
}
- (void)setFocusRequest:(NSInteger)request {
  if (_focusRequest == request) return;
  _focusRequest = request;
  if (request && self.field.enabled) [self.field becomeFirstResponder];
}
- (void)began {
  if (self.selectOnFocus) [self.field selectAll:nil];
  if (self.onFieldFocus) self.onFieldFocus(@{@"text":self.field.text ?: @""});
}
- (void)ended {
  // UIKit can end editing with a final change that had no editingChanged
  // notification. Deliver it while the outgoing field still owns the JS cursor.
  [self settle];
  if (self.onFieldBlur) self.onFieldBlur(@{@"text":self.field.text ?: @""});
}
- (void)sendKey:(NSString *)key {
  if (self.onFieldKey) self.onFieldKey(@{@"key":key});
}
- (void)settle {
  if (self.field.editDepth || self.field.markedTextRange || !self.field.enabled) return;
  NSString *text = self.field.text ?: @"";
  if ([self.lastText isEqualToString:text]) return;
  NSString *previous = self.lastText;
  self.lastText = text;
  if (!self.onSettledText) return;
  if (text.length == 1 || (text.length == previous.length + 1 && [text hasPrefix:previous])) {
    [self sendKey:[text substringFromIndex:text.length - 1]];
  }
  self.eventCount++;
  self.onSettledText(@{@"text":text, @"eventCount":@(self.eventCount)});
}
@end

@interface FsdsIOSInputManager : RCTViewManager
@end
@implementation FsdsIOSInputManager
RCT_EXPORT_MODULE(FsdsIOSInput)
- (UIView *)view { return [[FSDSInputView alloc] initWithFrame:CGRectZero]; }
RCT_EXPORT_VIEW_PROPERTY(owner, NSDictionary)
RCT_EXPORT_VIEW_PROPERTY(focusRequest, NSInteger)
RCT_EXPORT_VIEW_PROPERTY(selectOnFocus, BOOL)
RCT_EXPORT_VIEW_PROPERTY(onFieldFocus, RCTDirectEventBlock)
RCT_EXPORT_VIEW_PROPERTY(onFieldBlur, RCTDirectEventBlock)
RCT_EXPORT_VIEW_PROPERTY(onFieldKey, RCTDirectEventBlock)
RCT_EXPORT_VIEW_PROPERTY(onSettledText, RCTDirectEventBlock)
RCT_REMAP_VIEW_PROPERTY(fieldLabel, field.accessibilityLabel, NSString)
RCT_REMAP_VIEW_PROPERTY(editable, field.enabled, BOOL)
RCT_CUSTOM_VIEW_PROPERTY(numeric, BOOL, FSDSInputView) {
  view.field.keyboardType = [json boolValue] ? UIKeyboardTypeNumberPad : UIKeyboardTypeDefault;
}
RCT_CUSTOM_VIEW_PROPERTY(oneTimeCode, BOOL, FSDSInputView) {
  view.field.textContentType = [json boolValue] ? UITextContentTypeOneTimeCode : nil;
}
@end
