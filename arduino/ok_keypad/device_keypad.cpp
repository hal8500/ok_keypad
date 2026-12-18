#include "board_config.h"

#ifdef DEVICE_KEYPAD_12

#include <Keypad.h>
#include "device_driver.h"
#include "keyboard_jp.h"
#include "slot_executor.h"

namespace {

const char KEYS[NUM_KEYS] = {
  '1', '2', '3',
  '4', '5', '6',
  '7', '8', '9',
  '#', '0', CANCEL_KEY
};

byte rowPins[ROWS] = { PIN_KEY_D, PIN_KEY_C, PIN_KEY_B, PIN_KEY_A };
byte colPins[COLS] = { PIN_KEY_X, PIN_KEY_Y, PIN_KEY_Z };

Keypad keypad = Keypad(makeKeymap(KEYS), rowPins, colPins, ROWS, COLS);
SlotList *g_slotList = nullptr;

size_t getKeyIndex(KeypadEvent key) {
  for (size_t i = 0; i < NUM_KEYS; i++) {
    if (key == KEYS[i]) {
      return i;
    }
  }
  Serial.println("error key index.");
  return 0;
}

void onKeypadEvent(KeypadEvent key) {
  if (g_slotList == nullptr) {
    return;
  }

  size_t index = getKeyIndex(key);
  KeyState state = keypad.getState();

  if (state == PRESSED) {
    if (key == CANCEL_KEY) {
      g_slotList->cancel();
    } else {
      g_slotList->onPress(index);
    }
  }

  if (state == RELEASED) {
    g_slotList->onRelease(index);
  }

  if (key == '#' && state == PRESSED) {
    Keyboard.println();
  }

  if (key == '0' && state == PRESSED) {
    Keyboard.println("https://hal8500.github.io/ok_keypad/");
  }
}

void setActLed(bool on) {
  digitalWrite(PIN_ACT_LED, on ? HIGH : LOW);
}

} // namespace

void deviceSetup(SlotList &slotList) {
  g_slotList = &slotList;

  pinMode(PIN_POWER_LED, OUTPUT);
  digitalWrite(PIN_POWER_LED, HIGH);

  pinMode(PIN_ACT_LED, OUTPUT);
  digitalWrite(PIN_ACT_LED, LOW);

  pinMode(PIN_DRAIN_LED, OUTPUT);
  digitalWrite(PIN_DRAIN_LED, LOW);

  keypad.addEventListener(onKeypadEvent);
}

void deviceLoop(SlotList &slotList) {
  (void)slotList;
  char key = keypad.getKey();
  if (key) {
    Serial.println(key);
  }
}

void deviceLedSetRunningDefault() {
  setActLed(true);
}

void deviceLedSetRgb(uint8_t r, uint8_t g, uint8_t b) {
  setActLed(r > 0 || g > 0 || b > 0);
}

void deviceLedOff() {
  setActLed(false);
}

#endif // DEVICE_KEYPAD_12
