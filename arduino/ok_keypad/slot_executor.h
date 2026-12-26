#ifndef OK_SLOT_EXECUTOR_H
#define OK_SLOT_EXECUTOR_H

#include <Arduino_JSON.h>
#include <Mouse.h>
#include "keyboard_jp.h"
#include "device_driver.h"
#include <memory>

JSONVar loadDefaultItemsJson();

// #define SLOT_EXECUTOR_DEBUG

uint8_t parseKeyLabel(const String &value);
const char *getKeyLabel(int key);
const char *getMouseButtonLabel(uint8_t button);

class Executable {
public:
  // アクションを実行する
  // 完了した場合はtrueを返し、継続する内容がある場合はfalseを返す。
  // falseの場合は次のloop関数内で再実行される。
  // exec内で制御のブロックを行ってはならない。
  virtual bool exec() {
    return true;
  };

  // 現在実行中のアクションを中止する。
  virtual void cancel(){};

  // このオブジェクトの概要をコンソールに表示する
  virtual void printDescription() {
    Serial.print("none");
  };

  // 派生クラスのリソースが正しく開放されるために必要
  virtual ~Executable() {
#ifdef SLOT_EXECUTOR_DEBUG
    Serial.print("x");
#endif
  }
};

class Bindable : public Executable {
public:
  virtual void onPress(){};
  virtual void onRelease(){};
  virtual bool isActive() {
    return false;
  };
  virtual bool isHoldButton() const {
    return false;
  };
};

class TypeAction : public Executable {
private:
  String msg_;

public:
  TypeAction(String &&msg)
    : msg_{ msg } {}

  bool exec() override {
    Keyboard.print(msg_);
    return true;
  }

  void printDescription() override {
    Serial.print("type: ");
    Serial.print(msg_);
  }
};

class TapAction : public Executable {
private:
  uint8_t key_ = 0;

public:
  TapAction(uint8_t key)
    : key_{ key } {
  }

  bool exec() override {
    Keyboard.write(key_);
    return true;
  }

  void printDescription() override {
    Serial.print("tap: ");
    Serial.print((char)key_);
  }
};

class TapIdAction : public Executable {
private:
  uint8_t key_ = 0;

public:
  TapIdAction(uint8_t key)
    : key_{ key } {
  }

  bool exec() override {
    Keyboard.writeID(key_);
    return true;
  }

  void printDescription() override {
    Serial.print("tap id: ");
    Serial.print(getKeyLabel(key_));
  }
};

class PressAction : public Executable {
private:
  uint8_t key_ = 0;

public:
  PressAction(uint8_t key)
    : key_{ key } {
  }

  bool exec() override {
    Keyboard.press(key_);
    return true;
  }

  
  void cancel() override {
    Keyboard.release(key_);
  }

  void printDescription() override {
    Serial.print("press: ");
    Serial.print((char)key_);
  }
};

class PressIdAction : public Executable {
private:
  uint8_t key_ = 0;

public:
  PressIdAction(uint8_t key)
    : key_{ key } {
  }

  bool exec() override {
    Keyboard.pressID(key_);
    return true;
  }

  void cancel() override {
    Keyboard.releaseID(key_);
  }

  void printDescription() override {
    Serial.print("press id: ");
    Serial.print(getKeyLabel(key_));
  }
};

class ReleaseAction : public Executable {
private:
  uint8_t key_ = 0;

public:
  ReleaseAction(uint8_t key)
    : key_{ key } {
  }

  bool exec() override {
    Keyboard.release(key_);
    return true;
  }

  void printDescription() override {
    Serial.print("release: ");
    Serial.print((char)key_);
  }
};

class ReleaseIdAction : public Executable {
private:
  uint8_t key_ = 0;

public:
  ReleaseIdAction(uint8_t key)
    : key_{ key } {
  }

  bool exec() override {
    Keyboard.releaseID(key_);
    return true;
  }

  void printDescription() override {
    Serial.print("release id: ");
    Serial.print(getKeyLabel(key_));
  }
};

class ReleaseAllAction : public Executable {
public:
  ReleaseAllAction() {
  }

  bool exec() override {
    Keyboard.releaseAll();
    return true;
  }

  void printDescription() override {
    Serial.print("release all");
  }
};

class MouseMoveAction : public Executable {
private:
  int x_;
  int y_;

public:
  MouseMoveAction(int x, int y)
    : x_{ x }, y_{ y } {
  }

  bool exec() override {
    Mouse.move(x_, y_);
    return true;
  }

  void printDescription() override {
    Serial.printf("move: %d %d", x_, y_);
  }
};

class MouseClickAction : public Executable {
private:
  uint8_t key_ = 0;

public:
  MouseClickAction(uint8_t key)
    : key_{ key } {
  }

  bool exec() override {
    Mouse.click(key_);
    return true;
  }

  void printDescription() override {
    Serial.print("click: ");
    Serial.print(key_);
  }
};


class DelayAction : public Executable {
private:
  unsigned long durationMs_;
  unsigned long endTimeMs_;

public:
  DelayAction(unsigned long ms)
    : durationMs_{ ms }, endTimeMs_{ 0 } {
  }

  bool exec() override;

  void cancel() override {
    endTimeMs_ = 0;
  }

  void printDescription() override {
    Serial.print("delay: ");
    Serial.print(durationMs_);
  }
};

enum class LedMode {
  OnDefault,
  Off,
  Rgb
};

class LedAction : public Executable {
private:
  LedMode mode_;
  uint8_t r_;
  uint8_t g_;
  uint8_t b_;

public:
  LedAction(LedMode mode, uint8_t r = 0, uint8_t g = 0, uint8_t b = 0)
    : mode_{ mode }, r_{ r }, g_{ g }, b_{ b } {
  }

  bool exec() override {
    switch (mode_) {
      case LedMode::OnDefault:
        deviceLedSetRunningDefault();
        break;
      case LedMode::Off:
        deviceLedOff();
        break;
      case LedMode::Rgb:
        deviceLedSetRgb(r_, g_, b_);
        break;
    }
    return true;
  }

  void printDescription() override {
    switch (mode_) {
      case LedMode::OnDefault:
        Serial.print("led: on");
        break;
      case LedMode::Off:
        Serial.print("led: off");
        break;
      case LedMode::Rgb:
        Serial.printf("led: rgb(%u, %u, %u)", r_, g_, b_);
        break;
    }
  }
};

class MacroCommand : public Bindable {
private:
  bool isActive_;
  size_t size_;
  size_t index_;
  String name_;
  String description_;

  // 動的配列に対して１つのUnique Pointerを用意し、それぞれの要素に対してもUnique Pointerを用意する。
  // 明示的にdeleteを呼ばなくてもMacroCommandの開放に合わせてactions_自体とその要素もすべて開放される。
  std::unique_ptr<std::unique_ptr<Executable>[]> actions_;

public:
  MacroCommand();

  MacroCommand(size_t size, String &&name, String &&description, std::unique_ptr<std::unique_ptr<Executable>[]> actions)
    : isActive_{ false }, index_{ 0 }, name_{ name }, description_{ description }, size_{ size }, actions_{ std::move(actions) } {
  }

  MacroCommand(String &&name, String &&description, std::unique_ptr<Executable> &&action)
    : isActive_{ false }, index_{ 0 }, name_{ name }, description_{ description }, size_{ 1 } {

    actions_ = std::make_unique<std::unique_ptr<Executable>[]>(1);
    actions_[0] = std::move(action);
  }

  void onPress() override {
    if (!isActive_) {
      isActive_ = true;
      index_ = 0;
    }
  }

  void onRelease() override {
  }

  bool isActive() override {
    return isActive_;
  }

  bool exec() override;

  void cancel() override;

  void printDescription() override;
};

enum class ButtonType {
  Char,
  Id,
  Mouse
};

class ButtonAssign : public Bindable {
private:
  bool isActive_;
  uint8_t key_;
  ButtonType type_;

public:
  ButtonAssign(const String &button);
  void onPress() override;
  void onRelease() override;
  bool isActive() override;
  bool isHoldButton() const override {
    return true;
  }
  bool exec() override;
  void cancel() override;
  void printDescription() override;
};

class SlotList {
private:
  size_t size_;
  std::unique_ptr<std::unique_ptr<Bindable>[]> slots_;
  std::unique_ptr<Bindable> tempSlot_;
  bool executing_ = false;

public:
  SlotList(size_t size)
    : size_{ size } {
    slots_ = std::make_unique<std::unique_ptr<Bindable>[]>(size);
  }

  void loadJson(JSONVar &json);

  bool update();
  void onPress(size_t slotIndex);
  void onRelease(size_t slotIndex);
  bool runSlot(size_t slotIndex);
  bool execTempJson(JSONVar &json);
  void cancel();

  void printDescription();
};

bool isMacroCommand(JSONVar json);
std::unique_ptr<MacroCommand> buildMacroCommand(JSONVar json);
std::unique_ptr<Bindable> buildSlotCommand(JSONVar json);

#endif