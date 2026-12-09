/*
  keyboard_jp.cpp

  Based on KeyboardPicoJP by HisashiKato and Keyboard/HID_Keyboard from arduino-pico
  by Earle F. Philhower, III <earlephilhower@yahoo.com>.
  Adapted for arduino-pico 6.x (<USB.h>).

  Main Arduino Library Copyright (c) 2015, Arduino LLC
  Original code (pre-library): Copyright (c) 2011, Peter Barrett

  This library is free software; you can redistribute it and/or
  modify it under the terms of the GNU Lesser General Public
  License as published by the Free Software Foundation; either
  version 2.1 of the License, or (at your option) any later version.

  This library is distributed in the hope that it will be useful,
  but WITHOUT ANY WARRANTY; without even the implied warranty of
  MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the GNU
  Lesser General Public License for more details.

  You should have received a copy of the GNU Lesser General Public
  License along with this library; if not, write to the Free Software
  Foundation, Inc., 51 Franklin St, Fifth Floor, Boston, MA  02110-1301  USA
*/

#include "keyboard_jp.h"

#include <USB.h>
#include <cstring>
#include <tusb.h>
#include <tusb-hid.h>
#include "class/hid/hid_device.h"

#define JP_SHIFT 0x0200

const uint16_t KeyboardLayout_ja_JP[128] PROGMEM = {
  0x00,             // NUL
  0x00,             // SOH
  0x00,             // STX
  0x00,             // ETX
  0x00,             // EOT
  0x00,             // ENQ
  0x00,             // ACK
  0x00,             // BEL
  0x2a,             // BS  Backspace
  0x2b,             // TAB Tab
  0x28,             // LF  Enter
  0x00,             // VT
  0x00,             // FF
  0x00,             // CR
  0x00,             // SO
  0x00,             // SI
  0x00,             // DEL
  0x00,             // DC1
  0x00,             // DC2
  0x00,             // DC3
  0x00,             // DC4
  0x00,             // NAK
  0x00,             // SYN
  0x00,             // ETB
  0x00,             // CAN
  0x00,             // EM
  0x00,             // SUB
  0x00,             // ESC
  0x00,             // FS
  0x00,             // GS
  0x00,             // RS
  0x00,             // US

  0x2c,             // ' '
  0x1e | JP_SHIFT,  // !
  0x1f | JP_SHIFT,  // "
  0x20 | JP_SHIFT,  // #
  0x21 | JP_SHIFT,  // $
  0x22 | JP_SHIFT,  // %
  0x23 | JP_SHIFT,  // &
  0x24 | JP_SHIFT,  // '
  0x25 | JP_SHIFT,  // (
  0x26 | JP_SHIFT,  // )
  0x34 | JP_SHIFT,  // *
  0x33 | JP_SHIFT,  // +
  0x36,             // ,
  0x2d,             // -
  0x37,             // .
  0x38,             // /
  0x27,             // 0
  0x1e,             // 1
  0x1f,             // 2
  0x20,             // 3
  0x21,             // 4
  0x22,             // 5
  0x23,             // 6
  0x24,             // 7
  0x25,             // 8
  0x26,             // 9
  0x34,             // :
  0x33,             // ;
  0x36 | JP_SHIFT,  // <
  0x2d | JP_SHIFT,  // =
  0x37 | JP_SHIFT,  // >
  0x38 | JP_SHIFT,  // ?
  0x2f,             // @
  0x04 | JP_SHIFT,  // A
  0x05 | JP_SHIFT,  // B
  0x06 | JP_SHIFT,  // C
  0x07 | JP_SHIFT,  // D
  0x08 | JP_SHIFT,  // E
  0x09 | JP_SHIFT,  // F
  0x0a | JP_SHIFT,  // G
  0x0b | JP_SHIFT,  // H
  0x0c | JP_SHIFT,  // I
  0x0d | JP_SHIFT,  // J
  0x0e | JP_SHIFT,  // K
  0x0f | JP_SHIFT,  // L
  0x10 | JP_SHIFT,  // M
  0x11 | JP_SHIFT,  // N
  0x12 | JP_SHIFT,  // O
  0x13 | JP_SHIFT,  // P
  0x14 | JP_SHIFT,  // Q
  0x15 | JP_SHIFT,  // R
  0x16 | JP_SHIFT,  // S
  0x17 | JP_SHIFT,  // T
  0x18 | JP_SHIFT,  // U
  0x19 | JP_SHIFT,  // V
  0x1a | JP_SHIFT,  // W
  0x1b | JP_SHIFT,  // X
  0x1c | JP_SHIFT,  // Y
  0x1d | JP_SHIFT,  // Z
  0x30,             // [
  0x87,             // bslash
  0x31,             // ]
  0x2e,             // ^
  0x87 | JP_SHIFT,  // _
  0x2f | JP_SHIFT,  // `
  0x04,             // a
  0x05,             // b
  0x06,             // c
  0x07,             // d
  0x08,             // e
  0x09,             // f
  0x0a,             // g
  0x0b,             // h
  0x0c,             // i
  0x0d,             // j
  0x0e,             // k
  0x0f,             // l
  0x10,             // m
  0x11,             // n
  0x12,             // o
  0x13,             // p
  0x14,             // q
  0x15,             // r
  0x16,             // s
  0x17,             // t
  0x18,             // u
  0x19,             // v
  0x1a,             // w
  0x1b,             // x
  0x1c,             // y
  0x1d,             // z
  0x30 | JP_SHIFT,  // {
  0x89 | JP_SHIFT,  // |
  0x31 | JP_SHIFT,  // }
  0x2e | JP_SHIFT,  // ~
  0x00              // DEL
};

const uint16_t KeyboardJpLayout_en_US[128] PROGMEM = {
  0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
  0x2a, 0x2b, 0x28, 0x00, 0x00, 0x00, 0x00, 0x00,
  0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
  0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
  0x2c, 0x1e | JP_SHIFT, 0x34 | JP_SHIFT, 0x20 | JP_SHIFT,
  0x21 | JP_SHIFT, 0x22 | JP_SHIFT, 0x24 | JP_SHIFT, 0x34,
  0x26 | JP_SHIFT, 0x27 | JP_SHIFT, 0x25 | JP_SHIFT, 0x2e | JP_SHIFT,
  0x36, 0x2d, 0x37, 0x38,
  0x27, 0x1e, 0x1f, 0x20, 0x21, 0x22, 0x23, 0x24, 0x25, 0x26,
  0x33 | JP_SHIFT, 0x33, 0x36 | JP_SHIFT, 0x2e, 0x37 | JP_SHIFT, 0x38 | JP_SHIFT,
  0x1f | JP_SHIFT,
  0x04 | JP_SHIFT, 0x05 | JP_SHIFT, 0x06 | JP_SHIFT, 0x07 | JP_SHIFT,
  0x08 | JP_SHIFT, 0x09 | JP_SHIFT, 0x0a | JP_SHIFT, 0x0b | JP_SHIFT,
  0x0c | JP_SHIFT, 0x0d | JP_SHIFT, 0x0e | JP_SHIFT, 0x0f | JP_SHIFT,
  0x10 | JP_SHIFT, 0x11 | JP_SHIFT, 0x12 | JP_SHIFT, 0x13 | JP_SHIFT,
  0x14 | JP_SHIFT, 0x15 | JP_SHIFT, 0x16 | JP_SHIFT, 0x17 | JP_SHIFT,
  0x18 | JP_SHIFT, 0x19 | JP_SHIFT, 0x1a | JP_SHIFT, 0x1b | JP_SHIFT,
  0x1c | JP_SHIFT, 0x1d | JP_SHIFT,
  0x2f, 0x31, 0x30, 0x23 | JP_SHIFT, 0x2d | JP_SHIFT, 0x35,
  0x04, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0a, 0x0b,
  0x0c, 0x0d, 0x0e, 0x0f, 0x10, 0x11, 0x12, 0x13,
  0x14, 0x15, 0x16, 0x17, 0x18, 0x19, 0x1a, 0x1b,
  0x1c, 0x1d,
  0x2f | JP_SHIFT, 0x31 | JP_SHIFT, 0x30 | JP_SHIFT, 0x35 | JP_SHIFT, 0x00
};

static const uint8_t desc_hid_report_keyboard[] = { TUD_HID_REPORT_DESC_KEYBOARD(HID_REPORT_ID(1)) };
static const uint8_t desc_hid_report_consumer[] = { TUD_HID_REPORT_DESC_CONSUMER(HID_REPORT_ID(1)) };

KeyboardJp::KeyboardJp() {
  std::memset(&_keyReport, 0, sizeof(_keyReport));
  _asciimap = KeyboardLayout_ja_JP;
  _ledCB = nullptr;
  _ledCBdata = nullptr;
}

void KeyboardJp::begin(const uint16_t *layout) {
  if (_running) {
    return;
  }
  _asciimap = layout;
  USB.disconnect();
  _id = USB.registerHIDDevice(desc_hid_report_keyboard, sizeof(desc_hid_report_keyboard), 10, 0x0001);
  _idConsumer = USB.registerHIDDevice(desc_hid_report_consumer, sizeof(desc_hid_report_consumer), 11, 0x0000);
  USB.connect();
  _running = true;
}

void KeyboardJp::end() {
  if (_running) {
    USB.disconnect();
    USB.unregisterHIDDevice(_id);
    USB.unregisterHIDDevice(_idConsumer);
    USB.connect();
  }
  _running = false;
}

void KeyboardJp::sendReport(JpKeyReport *keys) {
  if (!_running) {
    return;
  }
  CoreMutex m(&USB.mutex);
  if (!m) {
    return;
  }
  tud_task();
  if (USB.HIDReady()) {
    tud_hid_keyboard_report(USB.findHIDReportID(_id), keys->modifiers, keys->keys);
  }
  tud_task();
}

void KeyboardJp::sendConsumerReport(uint16_t key) {
  if (!_running) {
    return;
  }
  CoreMutex m(&USB.mutex);
  if (!m) {
    return;
  }
  tud_task();
  if (USB.HIDReady()) {
    tud_hid_report(USB.findHIDReportID(_idConsumer), &key, sizeof(key));
  }
  tud_task();
}

size_t KeyboardJp::addKeyToReport(uint8_t usage) {
  if (_keyReport.keys[0] != usage && _keyReport.keys[1] != usage &&
      _keyReport.keys[2] != usage && _keyReport.keys[3] != usage &&
      _keyReport.keys[4] != usage && _keyReport.keys[5] != usage) {
    uint8_t i;
    for (i = 0; i < 6; i++) {
      if (_keyReport.keys[i] == 0x00) {
        _keyReport.keys[i] = usage;
        break;
      }
    }
    if (i == 6) {
      setWriteError();
      return 0;
    }
  }
  sendReport(&_keyReport);
  return 1;
}

size_t KeyboardJp::removeKeyFromReport(uint8_t usage) {
  for (uint8_t i = 0; i < 6; i++) {
    if (usage != 0 && _keyReport.keys[i] == usage) {
      _keyReport.keys[i] = 0x00;
    }
  }
  sendReport(&_keyReport);
  return 1;
}

size_t KeyboardJp::press(uint8_t k) {
  if (!_running) {
    return 0;
  }
  uint16_t key;

  if (k > 0xE7) {
    setWriteError();
    return 0;
  } else if (k >= 0xE0) {
    _keyReport.modifiers |= (1 << (k - 0xE0));
    key = 0;
  } else if (k >= 128) {
    setWriteError();
    return 0;
  } else {
    key = pgm_read_word(_asciimap + k);
    if (!key) {
      setWriteError();
      return 0;
    }
    if ((key & JP_SHIFT) == JP_SHIFT) {
      _keyReport.modifiers |= 0x02;
      key &= 0x00FF;
    }
  }

  return addKeyToReport(static_cast<uint8_t>(key));
}

size_t KeyboardJp::release(uint8_t k) {
  if (!_running) {
    return 0;
  }
  uint16_t key;

  if (k > 0xE7) {
    setWriteError();
    return 0;
  } else if (k >= 0xE0) {
    _keyReport.modifiers &= ~(1 << (k - 0xE0));
    key = 0;
  } else if (k >= 128) {
    return 0;
  } else {
    key = pgm_read_word(_asciimap + k);
    if (!key) {
      return 0;
    }
    if ((key & JP_SHIFT) == JP_SHIFT) {
      _keyReport.modifiers &= ~(0x02);
      key &= 0x00FF;
    }
  }

  return removeKeyFromReport(static_cast<uint8_t>(key));
}

size_t KeyboardJp::pressID(uint8_t k) {
  if (!_running) {
    return 0;
  }

  if (k > 0xE7) {
    setWriteError();
    return 0;
  } else if (k >= 0xE0) {
    _keyReport.modifiers |= (1 << (k - 0xE0));
    k = 0;
  }

  return addKeyToReport(k);
}

size_t KeyboardJp::releaseID(uint8_t k) {
  if (!_running) {
    return 0;
  }

  if (k > 0xE7) {
    setWriteError();
    return 0;
  } else if (k >= 0xE0) {
    _keyReport.modifiers &= ~(1 << (k - 0xE0));
    k = 0;
  }

  return removeKeyFromReport(k);
}

size_t KeyboardJp::consumerPress(uint16_t k) {
  if (!_running) {
    return 0;
  }
  sendConsumerReport(k);
  return 1;
}

size_t KeyboardJp::consumerRelease() {
  if (!_running) {
    return 0;
  }
  sendConsumerReport(0);
  return 1;
}

void KeyboardJp::releaseAll() {
  if (!_running) {
    return;
  }
  std::memset(_keyReport.keys, 0, sizeof(_keyReport.keys));
  _keyReport.modifiers = 0;
  sendReport(&_keyReport);
}

size_t KeyboardJp::write(uint8_t c) {
  if (!_running) {
    return 0;
  }
  uint8_t p = press(c);
  delay(10);
  release(c);
  delay(10);
  return p;
}

size_t KeyboardJp::write(const uint8_t *buffer, size_t size) {
  if (!_running) {
    return 0;
  }
  size_t n = 0;
  while (size--) {
    if (*buffer != '\r') {
      if (write(*buffer)) {
        n++;
      } else {
        break;
      }
    }
    buffer++;
  }
  return n;
}

size_t KeyboardJp::writeID(uint8_t k) {
  if (!_running) {
    return 0;
  }
  uint8_t p = pressID(k);
  delay(10);
  releaseID(k);
  delay(10);
  return p;
}

void KeyboardJp::onLED(LedCallbackFcn fcn, void *cbData) {
  if (!_running) {
    return;
  }
  _ledCB = fcn;
  _ledCBdata = cbData;
}

extern "C" void tud_hid_set_report_cb(uint8_t instance, uint8_t report_id, hid_report_type_t report_type, uint8_t const *buffer, uint16_t bufsize) {
  (void) report_id;
  (void) instance;

  if ((report_type == HID_REPORT_TYPE_OUTPUT) && (bufsize > 0) && (Keyboard._ledCB)) {
    uint8_t const kbd_leds = buffer[0];
    Keyboard._ledCB(
      kbd_leds & KEYBOARD_LED_NUMLOCK,
      kbd_leds & KEYBOARD_LED_CAPSLOCK,
      kbd_leds & KEYBOARD_LED_SCROLLLOCK,
      kbd_leds & KEYBOARD_LED_COMPOSE,
      kbd_leds & KEYBOARD_LED_KANA,
      Keyboard._ledCBdata
    );
  }
}

KeyboardJp Keyboard;
